import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { lookupAddressByPostcode } from "./_core/addressLookup";
import { submitFinanceCheck, getMonthlyQuotes, submitProposal, employmentStatusNumber, TYPICAL_APR, maxLoan, cardMonthly, getDecision, type Light } from "./_core/evolutionFunding";
import { TRPCError } from "@trpc/server";
import { dialFromOutcome, bandFromDial } from "./_core/evolutionFunding";
import { appSyncEnabled, appProfile, pushToApp, pushToAppNow, appLinkStatus, appLinkCode, appUnlink } from "./_core/appFinanceSync";
import { activeApplicationIds, applicationIdOf, canApplyForAnother, isRemoved, withdrawEmail, LIMIT_MESSAGE, MAX_CARS } from "./_core/financeLimits";
import { sendEmail } from "./_core/email";

/** Who we ask to withdraw an application the buyer removed from My Finance. */
const withdrawTo = () => process.env.FINANCE_WITHDRAW_EMAIL || "enquiries@mycarcredit.co.uk";

/** The buyer's own APR: from their newest record that has one (a check, or an application sent at their rate). */
function ownApr(apps: Array<{ responseData: unknown }>): number | null {
  for (const a of apps) {
    const r = a.responseData as any;
    const apr = Number(r?.apr) > 0 ? Number(r.apr) : Number(r?.proposal?.apr) > 0 ? Number(r.proposal.apr) : 0;
    if (apr > 0) return apr;
  }
  return null;
}

async function latestCheck(userId: number) {
  const apps = await db.getUserFinanceApplications(userId);
  return apps.find(a => {
    const r = a.responseData as any;
    return r?.success === true && r?.applicationReference && !r?.proposal && a.applicantData;
  }) ?? null;
}

/** "12 High St, Leeds, LS1 1AA" → parts, for checks saved before the parts were kept. */
function addressParts(ad: Record<string, any>) {
  if (ad.street || ad.houseNameNumber) return { no: String(ad.houseNameNumber ?? ""), street: String(ad.street ?? ""), town: String(ad.town ?? "") };
  const bits = String(ad.address ?? "").split(",").map(s => s.trim()).filter(Boolean).filter(b => b.replace(/\s/g, "").toUpperCase() !== String(ad.postcode ?? "").replace(/\s/g, "").toUpperCase());
  const first = bits[0] ?? "";
  const m = first.match(/^(\d+[a-z]?)\s+(.*)$/i);
  return { no: m ? m[1] : first, street: m ? m[2] : bits[1] ?? "", town: bits[bits.length - 1] ?? "" };
}

const checkedAt = (row: { createdAt: Date; responseData: unknown }) =>
  String((row.responseData as any)?.checkedAt ?? new Date(row.createdAt).toISOString());

/**
 * A Finance Check done in the EVEEVO app (on a linked account) becomes the website's saved
 * check when it's newer than the one here, so the buyer never does it twice.
 */
async function importFromApp(user: { id: number; email?: string | null; loginMethod?: string | null; emailVerified?: boolean | null }) {
  if (!appSyncEnabled()) return;
  const p = await appProfile(user);
  if (!p) return;
  const local = await latestCheck(user.id);
  const c = p.check;
  if (c && p.applicant && String((local?.responseData as any)?.applicationReference ?? "") !== String(c.quoteId)
      && (!local || c.checkedAt > checkedAt(local))) {
    const dial = c.creditScore ?? dialFromOutcome(c.outcome);
    await db.createFinanceApplication({
      userId: user.id,
      creditScore: dial,
      applicantData: p.applicant,
      externalApplicationId: String(c.quoteId),
      responseData: {
        success: true, outcome: c.outcome, creditScore: dial, band: c.band ?? bandFromDial(dial), apr: c.apr ?? undefined,
        applicationReference: String(c.quoteId), applicationUrl: c.applicationUrl ?? undefined,
        checkedAt: c.checkedAt, from: c.source === "app" ? "app" : "web", ...(p.budget ? { budget: p.budget } : {}),
      },
      status: "submitted",
    });
    return;
  }
  // Same check: take a budget set in the app if there's none here.
  if (local && p.budget && !(local.responseData as any)?.budget) {
    await db.updateFinanceApplication(local.id, { responseData: { ...(local.responseData as any), budget: p.budget } });
  }
}

const exported = new Map<number, number>();
/**
 * Brings the linked app up to date with this website: the Finance Check, the buyer's details,
 * the budget and every application sent from here. The website only sends each as it happens,
 * so anything done before the accounts were linked (or a send that failed) would otherwise
 * never reach the app. At most every five minutes per buyer unless forced.
 */
export async function exportToApp(user: { id: number; email?: string | null; loginMethod?: string | null; emailVerified?: boolean | null }, force = false) {
  if (!appSyncEnabled()) return;
  const last = exported.get(user.id);
  if (!force && last && Date.now() - last < 5 * 60e3) return;
  exported.set(user.id, Date.now());
  const p = await appProfile(user, true);
  if (!p) return; // not linked
  const rows = await db.getUserFinanceApplications(user.id);
  const local = await latestCheck(user.id);
  if (local) {
    const r = local.responseData as any;
    const a = local.applicantData as any;
    const quoteId = Number(r.applicationReference);
    const at = checkedAt(local);
    const patch: Record<string, unknown> = {};
    if (quoteId > 0 && (!p.check || (p.check.quoteId !== quoteId && p.check.checkedAt < at))) {
      patch.check = {
        quoteId, outcome: r.outcome, apr: Number(r.apr) > 0 ? Number(r.apr) : ownApr(rows), creditScore: r.creditScore,
        band: r.band, applicationUrl: r.applicationUrl, checkedAt: at,
      };
    }
    // The app's copy is missing or incomplete (no date of birth, address or employer): send ours.
    const ap = p.applicant as any;
    if (a && (!ap || !ap.dateOfBirth || !ap.postcode || !ap.employerName)) {
      const parts = addressParts(a);
      patch.applicant = { ...a, houseNameNumber: a.houseNameNumber || parts.no, street: a.street || parts.street, town: a.town || parts.town };
    }
    if (!p.budget && r.budget) patch.budget = r.budget;
    if (Object.keys(patch).length) await pushToAppNow(user, patch);
  }
  const appRemoved = new Set((p.removed ?? []).map(Number));
  const have = new Set([...p.applications.map(x => x.applicationId), ...Array.from(appRemoved)]);
  for (const row of rows) {
    const pr = (row.responseData as any)?.proposal;
    const id = Number(pr?.applicationId);
    // Removed here: make sure the app hides it too (a send that failed, or removed before linking).
    if (id > 0 && isRemoved(row)) {
      if (!appRemoved.has(id) && p.applications.some(x => x.applicationId === id)) await pushToAppNow(user, { remove: id });
      continue;
    }
    if (!(id > 0) || have.has(id)) continue;
    const car = row.carId ? await db.getCarById(row.carId) : null;
    await pushToAppNow(user, {
      application: {
        applicationId: id, car: car ? [car.year, car.make, car.model].filter(Boolean).join(" ") : "Car",
        carRef: row.carId ? `https://dealer.eveevo.co.uk/cars/${row.carId}` : "", product: String(pr.product || ""),
        monthly: Number(pr.monthly) || null, borrowed: Number(row.loanAmount) || null, apr: Number(pr.apr) || null,
        at: new Date(row.createdAt).toISOString(),
      },
    });
  }
}

type Budget = { monthly: number; deposit: number; term: 24 | 36 | 48 | 60 };
const DEFAULT_BUDGET: Budget = { monthly: 300, deposit: 0, term: 48 }; // the app's starting budget
function budgetOf(row: { responseData: unknown } | null): Budget & { set: boolean } {
  const b = (row?.responseData as any)?.budget;
  return b && Number(b.monthly) > 0
    ? { monthly: Number(b.monthly), deposit: Number(b.deposit) || 0, term: ([24, 36, 48, 60].includes(Number(b.term)) ? Number(b.term) : 48) as Budget["term"], set: true }
    : { ...DEFAULT_BUDGET, set: false };
}

export const financeRouter = router({
  // Address lookup by postcode
  lookupAddress: publicProcedure
    .input(z.object({
      postcode: z.string(),
    }))
    .query(async ({ input }) => {
      return await lookupAddressByPostcode(input.postcode);
    }),

  // Monthly PCP and HP prices for a car, from Evolution Funding, at the user's own APR when they've done a check
  monthlyQuote: publicProcedure
    .input(z.object({
      carId: z.number().int().positive(),
      deposit: z.number().min(0).optional(),
      term: z.union([z.literal(24), z.literal(36), z.literal(42), z.literal(48), z.literal(60)]).default(48),
      annualMiles: z.number().int().min(3000).max(30000).default(10000),
      /** Which agreement to price; both by default. */
      product: z.enum(["pcp", "hp", "both"]).default("both"),
      /** An APR picked from "My credit score is" on the calculator; otherwise the user's own, else typical. */
      apr: z.number().min(1).max(40).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const car = await db.getCarById(input.carId);
      const price = Number(car?.price);
      if (!car || !Number.isFinite(price) || price < 1000) return { ok: false as const, reason: "noprice" as const };

      // The user's own rate from their latest finance check (the app keeps csbp_apr the same way).
      let yourApr: number | null = null;
      if (ctx.user) {
        const apps = await db.getUserFinanceApplications(ctx.user.id);
        yourApr = ownApr(apps);
      }
      const apr = input.apr ?? yourApr ?? TYPICAL_APR;
      const aprIsYours = input.apr == null && yourApr != null;

      // Deposit between 10% and 90% of the price, as the app allows; default as the app: half, at most £7,000.
      const deposit = Math.round(Math.min(price * 0.9, Math.max(price * 0.1, input.deposit ?? Math.min(price / 2, 7000))));
      const { pcp, hp } = await getMonthlyQuotes({
        price, deposit, term: input.term, annualMiles: input.annualMiles,
        mileage: Number(car.mileage) || 0, year: car.year, vrm: car.registrationNumber, apr,
        only: input.product === "both" ? undefined : input.product,
      });
      if (!pcp && !hp) return { ok: false as const, reason: "unavailable" as const };
      return { ok: true as const, price, deposit, term: input.term, annualMiles: input.annualMiles, apr, aprIsYours, yourApr, pcp, hp };
    }),

  // The signed-in user's saved pre-approval (null if none), for the top bar, car pages and one-click applications
  myFinanceCheck: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    await importFromApp(ctx.user).catch(e => console.error("Import app finance check:", e));
    void exportToApp(ctx.user).catch(e => console.error("Export finance to app:", e));
    const row = await latestCheck(ctx.user.id);
    if (!row) return null;
    const r = row.responseData as any;
    const a = row.applicantData as any;
    const apps = await db.getUserFinanceApplications(ctx.user.id);
    // The check itself may not carry the rate (e.g. one brought over from the app): use the newest that does, as car pages do.
    const apr = Number(r.apr) > 0 ? Number(r.apr) : ownApr(apps);
    const budget = budgetOf(row);
    const profile = await appProfile(ctx.user).catch(() => null);
    const live = apps.filter(x => applicationIdOf(x) && !isRemoved(x));
    return {
      budget,
      /** The most they can spend on a car with this budget (cash price), as the app's budget search works it out. */
      maxPrice: Math.floor(budget.deposit + maxLoan(budget.monthly, budget.term, apr ?? TYPICAL_APR)),
      checkedAt: row.createdAt,
      from: (r.from as string | undefined) ?? "web",
      creditScore: r.creditScore ?? null,
      band: (r.band as string | undefined) ?? (Number.isFinite(Number(r.creditScore)) && r.creditScore != null ? bandFromDial(Number(r.creditScore)) : null),
      apr,
      name: [a.title, a.firstName, a.lastName].filter(Boolean).join(" "),
      email: a.email ?? "",
      mobile: a.mobileNumber ?? "",
      address: a.address ?? "",
      postcode: a.postcode ?? "",
      employment: [a.employmentStatus, a.employerName].filter(Boolean).join(", "),
      income: Number(a.annualGrossIncome) || null,
      // Applications still with Evolution (not removed), by car
      applied: live.map(x => ({ carId: x.carId, applicationId: applicationIdOf(x)!, at: x.createdAt })),
      /** Cars with Evolution now, here and in the app, of at most maxCars. */
      activeCount: activeApplicationIds(apps, profile?.applications, profile?.removed).length,
      maxCars: MAX_CARS,
    };
  }),

  // Save "what I want to pay a month" on the account, with the saved Finance Check
  setBudget: protectedProcedure
    .input(z.object({
      monthly: z.number().min(25).max(5000),
      deposit: z.number().min(0).max(200000),
      term: z.union([z.literal(24), z.literal(36), z.literal(48), z.literal(60)]),
    }))
    .mutation(async ({ ctx, input }) => {
      const row = await latestCheck(ctx.user.id);
      if (!row) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Please get pre-approved first." });
      const budget = { ...input, monthly: Math.round(input.monthly), deposit: Math.round(input.deposit) };
      await db.updateFinanceApplication(row.id, { responseData: { ...(row.responseData as any), budget } });
      pushToApp(ctx.user, { budget });
      return { ok: true };
    }),

  // A car card's monthly price: PCP from Evolution at the user's rate and budget (HP if PCP isn't offered)
  cardQuote: publicProcedure
    .input(z.object({ carId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const car = await db.getCarById(input.carId);
      const price = Number(car?.price);
      if (!car || !(price >= 1000)) return null;
      const row = ctx.user ? await latestCheck(ctx.user.id) : null;
      const mine = ctx.user ? ownApr(await db.getUserFinanceApplications(ctx.user.id)) : null;
      const apr = mine ?? TYPICAL_APR;
      const b = budgetOf(row);
      // Their budget deposit, but at least the 10% lenders ask for; their term; 10,000 miles a year.
      const deposit = Math.round(Math.min(price * 0.9, Math.max(price * 0.1, b.deposit)));
      const term = b.term === 24 ? 36 : b.term;
      try {
        const m = await cardMonthly({ carId: car.id, price, deposit, term, annualMiles: 10000, mileage: Number(car.mileage) || 0, year: car.year, vrm: car.registrationNumber, apr });
        if (m.pcp == null && m.hp == null) return null;
        const monthly = (m.pcp ?? m.hp)!;
        return {
          kind: m.pcp != null ? ("pcp" as const) : ("hp" as const),
          monthly, deposit, term, apr,
          aprIsYours: mine != null,
          inBudget: row && b.set ? monthly <= b.monthly : null,
        };
      } catch {
        return null;
      }
    }),

  // Cars applied for (here and in the linked app), with Evolution's current status: the finance dashboard
  myApplications: protectedProcedure.query(async ({ ctx }) => {
    void exportToApp(ctx.user).catch(e => console.error("Export finance to app:", e));
    const all = await db.getUserFinanceApplications(ctx.user.id);
    const rows = all.filter(x => applicationIdOf(x) && !isRemoved(x));
    // Removed here or in the app: hidden from the list.
    const removed = new Set(all.filter(x => applicationIdOf(x) && isRemoved(x)).map(x => applicationIdOf(x)!));
    const list: {
      applicationId: number; carId: number | null; car: string; image: string | null; product: string; monthly: number | null;
      apr: number | null; borrowed: number | null; deposit: number | null; term: number | null; at: string; source: "web" | "app";
    }[] = [];
    for (const r of rows) {
      const p = (r.responseData as any).proposal;
      const car = r.carId ? await db.getCarById(r.carId) : null;
      list.push({
        applicationId: Number(p.applicationId), carId: r.carId ?? null,
        car: car ? [car.year, car.make, car.model].filter(Boolean).join(" ") : "Car",
        image: (car?.images as string[] | null)?.[0] ?? null,
        product: String(p.product || ""), monthly: Number(p.monthly) || null, apr: Number(p.apr) || null,
        borrowed: Number(r.loanAmount) || null, deposit: Number(r.depositAmount) || null, term: Number(r.term) || null,
        at: new Date(r.createdAt).toISOString(), source: "web",
      });
    }
    const profile = await appProfile(ctx.user).catch(() => null);
    for (const id of profile?.removed ?? []) removed.add(Number(id));
    for (const a of profile?.applications ?? []) {
      if (removed.has(a.applicationId) || list.some(x => x.applicationId === a.applicationId)) continue;
      const m = /\/cars\/(\d+)/.exec(String((a as any).carRef || ""));
      list.push({
        applicationId: a.applicationId, carId: m ? Number(m[1]) : null, car: a.car || "Car", image: null,
        product: a.product || "", monthly: a.monthly, apr: (a as any).apr ?? null, borrowed: (a as any).borrowed ?? null, deposit: null, term: null, at: a.at, source: "app",
      });
    }
    list.sort((a, b) => b.at.localeCompare(a.at));
    const decisions = await Promise.all(list.map(a => getDecision(a.applicationId)));
    const applications = list.map((a, i) => {
      const d = decisions[i];
      return { ...a, decision: d?.decision ?? null, light: (d?.light ?? "amber") as Light, label: d?.label ?? "Sent", stage: d?.stage ?? 1, checkedAt: d?.checkedAt ?? null };
    });
    const rank = { green: 2, amber: 1, red: 0 } as const;
    const best = applications.reduce<Light | null>((b, a) => (b === null || rank[a.light] > rank[b] ? a.light : b), null);
    return { applications, light: best, maxCars: MAX_CARS };
  }),

  // Take a car off My Finance: hide it here and in the app, and ask My Car Credit to withdraw it
  removeApplication: protectedProcedure
    .input(z.object({ applicationId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const id = input.applicationId;
      const all = await db.getUserFinanceApplications(ctx.user.id);
      const row = all.find(x => applicationIdOf(x) === id) ?? null;
      let car = "Car";
      let already = false;
      if (row) {
        already = isRemoved(row);
        if (!isRemoved(row)) {
          await db.updateFinanceApplication(row.id, { responseData: { ...(row.responseData as any), removedAt: new Date().toISOString() } });
        }
        const c = row.carId ? await db.getCarById(row.carId) : null;
        if (c) car = [c.year, c.make, c.model].filter(Boolean).join(" ");
        // The app may hold a copy: hide it there too (quietly does nothing if not linked).
        pushToApp(ctx.user, { remove: id });
      } else {
        // An application made in the app: only the shared profile knows it.
        const profile = await appProfile(ctx.user, true).catch(() => null);
        const a = profile?.applications.find(x => x.applicationId === id);
        if (!a) throw new TRPCError({ code: "NOT_FOUND", message: "We couldn't find that application." });
        car = a.car || car;
        already = (profile?.removed ?? []).map(Number).includes(id);
        if (!already && !(await pushToAppNow(ctx.user, { remove: id }))) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "We couldn't remove it just now. Please try again." });
        }
      }

      // Ask My Car Credit to withdraw it (once per removal; a failed email doesn't undo the removal).
      if (already) return { ok: true as const, emailed: false };
      const check = await latestCheck(ctx.user.id);
      const ap = (check?.applicantData ?? row?.applicantData ?? {}) as any;
      const mail = withdrawEmail({
        applicationId: id, car,
        name: [ap.title, ap.firstName, ap.lastName].filter(Boolean).join(" "),
        email: String(ap.email ?? ctx.user.email ?? ""),
        quoteId: (row?.responseData as any)?.proposal?.quoteId != null ? String((row!.responseData as any).proposal.quoteId) : null,
      });
      const sent = await sendEmail({ to: withdrawTo(), subject: mail.subject, text: mail.text }).catch(() => ({ success: false }));
      if (!sent.success) console.error(`Finance withdraw email for application ${id} not sent`);
      return { ok: true as const, emailed: sent.success };
    }),

  // Full application to Evolution Funding for one car, using the saved free check: nothing to fill in again
  applyForCar: protectedProcedure
    .input(z.object({
      carId: z.number().int().positive(),
      product: z.enum(["pcp", "hp"]),
      deposit: z.number().min(0),
      term: z.union([z.literal(24), z.literal(36), z.literal(42), z.literal(48), z.literal(60)]),
      annualMiles: z.number().int().min(3000).max(30000),
      confirmDetails: z.literal(true),
      marketingEmail: z.boolean().default(false),
      marketingSms: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const check = await latestCheck(ctx.user.id);
      if (!check) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Please get pre-approved first." });
      const apps = await db.getUserFinanceApplications(ctx.user.id);
      const already = apps.find(x => x.carId === input.carId && applicationIdOf(x) && !isRemoved(x));
      if (already) return { ok: true as const, applicationId: applicationIdOf(already)!, alreadySent: true };

      // At most five cars with Evolution at once, here and in the app together.
      const profile = await appProfile(ctx.user).catch(() => null);
      if (!canApplyForAnother(activeApplicationIds(apps, profile?.applications, profile?.removed).length)) {
        return { ok: false as const, message: LIMIT_MESSAGE };
      }

      const car = await db.getCarById(input.carId);
      const price = Number(car?.price);
      if (!car || !(price >= 1000)) throw new TRPCError({ code: "NOT_FOUND", message: "This car isn't available for finance." });

      const r = check.responseData as any;
      const a = check.applicantData as any;
      const apr = (Number(r.apr) > 0 ? Number(r.apr) : ownApr(await db.getUserFinanceApplications(ctx.user.id))) ?? TYPICAL_APR;
      const deposit = Math.round(Math.min(price * 0.9, Math.max(price * 0.1, input.deposit)));
      // Price it again now, so the application carries Evolution's own figures.
      const q = await getMonthlyQuotes({
        price, deposit, term: input.term, annualMiles: input.annualMiles,
        mileage: Number(car.mileage) || 0, year: car.year, vrm: car.registrationNumber, apr, only: input.product,
      });
      const quote = q[input.product];
      if (!quote) return { ok: false as const, message: `${input.product === "pcp" ? "PCP" : "Hire purchase"} isn't available for this car with these settings. Try a different deposit or term.` };

      const addr = addressParts(a);
      const proposal = {
        QuoteID: Number(r.applicationReference),
        ...(car.dealerId ? { DealerId: car.dealerId } : {}),
        Asset: {
          AnnualMileage: input.annualMiles,
          CurrentMileage: Number(car.mileage) || 0,
          IsNew: (Number(car.mileage) || 0) < 100,
          Make: car.make ?? "",
          Model: car.model ?? "",
          NetPrice: price,
          RegistrationDate: car.year ? `${car.year}-01-01` : "",
          VehicleType: 1,
          VRM: car.registrationNumber ?? "",
        },
        MainApplicant: {
          Title: a.title ?? "",
          Forename: a.firstName ?? "",
          Surname: a.lastName ?? "",
          // The form takes DD/MM/YYYY; the proposal wants YYYY-MM-DD, as the app sends it.
          DOB: /^\d{2}\/\d{2}\/\d{4}$/.test(String(a.dateOfBirth ?? "")) ? String(a.dateOfBirth).split("/").reverse().join("-") : String(a.dateOfBirth ?? ""),
          EmailAddress: a.email ?? "",
          MobileNumber: a.mobileNumber ?? "",
          EmploymentStatus: String(employmentStatusNumber(String(a.employmentStatus ?? ""))),
          GrossAnnualIncome: Number(a.annualGrossIncome) || 0,
          Otherlicense: a.licenceType ?? "",
          AddressHistory: [{
            BuildingNumber: addr.no, StreetName: addr.street, Town: addr.town, County: addr.town,
            Postcode: a.postcode ?? "", Years: Number(a.timeAtPropertyYears) || 0, Months: Number(a.timeAtPropertyMonths) || 0,
          }],
          EmploymentHistory: [{
            EmployerName: a.employerName ?? "", JobTitle: a.areaOfEmployment ?? "",
            Years: Number(a.timeAtEmployerYears) || 0, Months: Number(a.timeAtEmployerMonths) || 0,
          }],
          ResidentialStatus: a.accommodationType ?? "",
          UKlicense: /uk/i.test(String(a.licenceType ?? "")),
        },
        Finance: {
          APR: quote.apr,
          CashDeposit: deposit,
          NoFees: false,
          PartExchange: "0.0",
          Term: input.term,
          Type: input.product === "pcp" ? "1" : "2",
          TypeID: 101,
          Settlement: "0.0",
        },
        MarketingEmail: input.marketingEmail,
        MarketingSMS: input.marketingSms,
      };

      const sent = await submitProposal(proposal);
      if (!sent.ok) return { ok: false as const, message: sent.message ?? "We couldn't send your application. Please try again shortly." };

      await db.createFinanceApplication({
        userId: ctx.user.id,
        carId: input.carId,
        loanAmount: quote.borrowed,
        depositAmount: deposit,
        term: input.term,
        creditScore: r.creditScore,
        applicantData: a,
        externalApplicationId: String(sent.applicationId),
        responseData: {
          success: true,
          proposal: { applicationId: sent.applicationId, status: sent.status, product: input.product, monthly: quote.monthly, apr: quote.apr, quoteId: r.applicationReference },
        },
        status: "submitted",
      });
      pushToApp(ctx.user, {
        application: {
          applicationId: sent.applicationId, car: [car.year, car.make, car.model].filter(Boolean).join(" "),
          carRef: `https://dealer.eveevo.co.uk/cars/${car.id}`, product: input.product, monthly: quote.monthly, borrowed: quote.borrowed, apr: quote.apr, at: new Date().toISOString(),
        },
      });
      return { ok: true as const, applicationId: sent.applicationId!, alreadySent: false };
    }),

  // Submit finance credit check
  submitCreditCheck: protectedProcedure
    .input(z.object({
      carId: z.number().optional(),
      vehiclePrice: z.number().optional(),
      deposit: z.number().optional(),
      term: z.number().optional(),
      
      // Personal details
      title: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      dateOfBirth: z.string(), // DD/MM/YYYY
      email: z.string().email(),
      mobileNumber: z.string(),
      
      // Address
      accommodationType: z.string(),
      timeAtPropertyYears: z.number(),
      timeAtPropertyMonths: z.number(),
      address: z.string(),
      houseNameNumber: z.string().optional(),
      street: z.string().optional(),
      town: z.string().optional(),
      postcode: z.string(),
      previousAddress: z.object({
        houseNameNumber: z.string(), street: z.string(), town: z.string(), postcode: z.string(),
        years: z.number(), months: z.number(),
      }).optional(),
      
      // Driving license
      licenceType: z.string(),
      
      // Personal info
      maritalStatus: z.string(),
      
      // Employment
      employmentStatus: z.string(),
      areaOfEmployment: z.string(),
      annualGrossIncome: z.number(),
      employerName: z.string(),
      employerTownCity: z.string(),
      timeAtEmployerYears: z.number(),
      timeAtEmployerMonths: z.number(),
      
      // Affordability
      affordabilityConfirmed: z.boolean(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Submit to Evolution Funding API
      const result = await submitFinanceCheck({
        title: input.title,
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth,
        email: input.email,
        mobileNumber: input.mobileNumber,
        accommodationType: input.accommodationType,
        timeAtProperty: {
          years: input.timeAtPropertyYears,
          months: input.timeAtPropertyMonths,
        },
        address: input.address,
        houseNameNumber: input.houseNameNumber,
        street: input.street,
        town: input.town,
        postcode: input.postcode,
        previousAddress: input.previousAddress,
        licenceType: input.licenceType,
        maritalStatus: input.maritalStatus,
        employmentStatus: input.employmentStatus,
        areaOfEmployment: input.areaOfEmployment,
        annualGrossIncome: input.annualGrossIncome,
        employerName: input.employerName,
        employerTownCity: input.employerTownCity,
        timeAtEmployer: {
          years: input.timeAtEmployerYears,
          months: input.timeAtEmployerMonths,
        },
        affordabilityConfirmed: input.affordabilityConfirmed,
        vehiclePrice: input.vehiclePrice,
        deposit: input.deposit,
        term: input.term,
      });

      const checkedAtIso = new Date().toISOString();
      if (result.success) Object.assign(result, { checkedAt: checkedAtIso });

      // Save to database
      const applicationId = await db.createFinanceApplication({
        userId: ctx.user.id,
        carId: input.carId,
        loanAmount: input.vehiclePrice ? input.vehiclePrice - (input.deposit || 0) : undefined,
        depositAmount: input.deposit,
        term: input.term,
        preApprovedAmount: result.preApprovedAmount || result.maxLoanAmount,
        creditScore: result.creditScore,
        applicantData: {
          title: input.title,
          firstName: input.firstName,
          lastName: input.lastName,
          dateOfBirth: input.dateOfBirth,
          email: input.email,
          mobileNumber: input.mobileNumber,
          accommodationType: input.accommodationType,
          timeAtPropertyYears: input.timeAtPropertyYears,
          timeAtPropertyMonths: input.timeAtPropertyMonths,
          address: input.address,
          houseNameNumber: input.houseNameNumber,
          street: input.street,
          town: input.town,
          postcode: input.postcode,
          licenceType: input.licenceType,
          maritalStatus: input.maritalStatus,
          employmentStatus: input.employmentStatus,
          areaOfEmployment: input.areaOfEmployment,
          annualGrossIncome: input.annualGrossIncome,
          employerName: input.employerName,
          employerTownCity: input.employerTownCity,
          timeAtEmployerYears: input.timeAtEmployerYears,
          timeAtEmployerMonths: input.timeAtEmployerMonths,
          affordabilityConfirmed: input.affordabilityConfirmed,
        },
        externalApplicationId: result.applicationReference,
        responseData: result,
        status: result.success ? 'submitted' : 'draft',
      });

      // The app gets the same check and details (on a linked account), so it's never done twice.
      if (result.success && result.applicationReference) {
        const saved = await latestCheck(ctx.user.id);
        pushToApp(ctx.user, {
          check: {
            quoteId: Number(result.applicationReference), outcome: result.outcome, apr: result.apr, creditScore: result.creditScore,
            band: result.band, applicationUrl: result.applicationUrl, checkedAt: checkedAtIso,
          },
          applicant: saved?.applicantData,
        });
      }

      return {
        ...result,
        applicationId,
      };
    }),

  // Link the EVEEVO app: whether it's linked, and a code to type into the app
  appLink: protectedProcedure.query(async ({ ctx }) => {
    if (!appSyncEnabled()) return { enabled: false as const, linked: false };
    return { enabled: true as const, linked: (await appLinkStatus(ctx.user)) === true };
  }),
  appLinkCode: protectedProcedure.mutation(async ({ ctx }) => {
    const c = await appLinkCode(ctx.user);
    if (!c) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "We couldn't get a code just now. Please try again." });
    return c;
  }),
  appUnlink: protectedProcedure.mutation(async ({ ctx }) => ({ ok: await appUnlink(ctx.user) })),

  // Get user's finance applications
  getMyApplications: protectedProcedure
    .query(async ({ ctx }) => {
      return await db.getUserFinanceApplications(ctx.user.id);
    }),

  // Get single application by ID
  getApplication: protectedProcedure
    .input(z.object({
      id: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const apps = await db.getUserFinanceApplications(ctx.user.id);
      const app = apps.find(a => a.id === input.id);
      if (!app || app.userId !== ctx.user.id) {
        throw new Error('Application not found');
      }
      return app;
    }),
});
