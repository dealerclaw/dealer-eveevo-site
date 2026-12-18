import { ENV } from "./env";

interface PastAddress {
  houseNameNumber: string;
  street: string;
  town: string;
  postcode: string;
  years: number;
  months: number;
}

interface FinanceCheckRequest {
  title: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string; // Format: DD/MM/YYYY
  email: string;
  mobileNumber: string;
  accommodationType: string;
  timeAtProperty: { years: number; months: number };
  address: string;
  houseNameNumber?: string;
  street?: string;
  town?: string;
  postcode: string;
  previousAddress?: PastAddress;
  licenceType: string;
  maritalStatus: string;
  employmentStatus: string;
  areaOfEmployment: string;
  annualGrossIncome: number;
  employerName: string;
  employerTownCity: string;
  timeAtEmployer: { years: number; months: number };
  affordabilityConfirmed: boolean;
  vehiclePrice?: number;
  deposit?: number;
  term?: number;
}

interface FinanceCheckResponse {
  success: boolean;
  /**
   * Why a check didn't finish. "unavailable": our side or Evolution's failed (login, network, server),
   * so the customer should simply try again; "details": Evolution couldn't use the details given;
   * "nomatch": the credit agency found no match. None of these is a credit decision.
   */
  failure?: "unavailable" | "details" | "nomatch";
  /** Position on the app's 0–100 credit dial (from Evolution's outcome). */
  creditScore?: number;
  /** Evolution Funding's outcome code: 1 best … 5, 0 needs more details, -1 no match. */
  outcome?: number;
  band?: string;
  /** The APR Evolution expects this applicant to get (csbp_apr): used for their monthly PCP/HP prices. */
  apr?: number;
  preApproved?: boolean;
  preApprovedAmount?: number;
  maxLoanAmount?: number;
  validUntil?: string;
  message?: string;
  applicationReference?: string;
  applicationUrl?: string;
}

/**
 * Submit a finance credit check to Evolution Funding
 * Uses the /mccs endpoint for full credit check
 */
export async function submitFinanceCheck(
  data: FinanceCheckRequest
): Promise<FinanceCheckResponse> {
  // Same soft check as the EVEEVO app (finance_check/screens/final_form_screen.dart):
  // POST /mccs with the applicant and address, then /mccs_additional when the outcome is 0.
  const baseUrl = (ENV.EVOLUTION_FUNDING_API_URL || "https://www.evolutionfunding.com/api/v3").replace(/\/$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (ENV.EVOLUTION_FUNDING_API_ID && ENV.EVOLUTION_FUNDING_API_PASSWORD) {
    headers.id = ENV.EVOLUTION_FUNDING_API_ID;
    headers.password = ENV.EVOLUTION_FUNDING_API_PASSWORD;
  }
  const post = async (path: string, body: Record<string, unknown>) => {
    const res = await fetch(`${baseUrl}/${path}`, { method: "POST", headers, body: JSON.stringify(body) });
    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    if (!res.ok || !json) throw new Error(`Finance check failed (${res.status})`);
    return json;
  };

  const parts = splitAddress(data);
  const body: Record<string, unknown> = {
    email: data.email,
    mobtel: data.mobileNumber,
    forename: data.firstName,
    surname: data.lastName,
    dob: data.dateOfBirth,
    add1_no_name: parts.houseNameNumber,
    add1_street: parts.street,
    add1_town: parts.town,
    add1_postcode: data.postcode,
    add1_years: String(data.timeAtProperty.years),
    add1_months: String(data.timeAtProperty.months),
  };
  if (data.timeAtProperty.years < 3 && data.previousAddress) {
    const p = data.previousAddress;
    Object.assign(body, {
      add2_no_name: p.houseNameNumber, add2_street: p.street, add2_town: p.town, add2_postcode: p.postcode,
      add2_years: String(p.years), add2_months: String(p.months),
    });
  }

  try {
    const first = await post("mccs", body);
    if (first.error === true || !first.success || !first.data) {
      const why = String(first.message || "");
      // Evolution's own errors (e.g. "Failed to Authenticate", "Required parameter missing") are for us, not the customer.
      console.error("Evolution Funding mccs refused:", first.code ?? "", why);
      if (/authenticat|unauthori[sz]ed|permission|credential/i.test(why) || Number(first.code) === 2) {
        return unavailable();
      }
      return { success: false, failure: "details", message: "We couldn't use some of the details you entered. Please check them, especially your date of birth and address, and try again." };
    }
    let outcome = Number(first.data.outcome ?? -1);
    let apr = toApr(first.data.csbp_apr);
    if (outcome === 0 && first.data.quote_id != null) {
      const extra = await post("mccs_additional", {
        quote_id: String(first.data.quote_id),
        employment_status: employmentStatusNumber(data.employmentStatus),
        driving_license: drivingLicenceNumber(data.licenceType),
        net_monthly: data.annualGrossIncome, // as the app sends it
        payslips: "1",
      });
      if (extra.error === true || !extra.success) {
        console.error("Evolution Funding mccs_additional refused:", extra.code ?? "", extra.message ?? "");
        return unavailable();
      }
      outcome = Number(extra.data?.outcome ?? outcome);
      apr = toApr(extra.data?.csbp_apr) ?? apr;
    }
    if (outcome < 0) {
      return { success: false, failure: "nomatch", outcome, message: "The credit agency couldn't find a match for these details. Please check your name, date of birth and address are exactly as on your bank records, and try again." };
    }
    const dial = dialFromOutcome(outcome);
    const preApproved = dial >= 67;
    return {
      success: true,
      outcome,
      creditScore: dial,
      band: bandFromDial(dial),
      apr,
      preApproved,
      validUntil: preApproved ? new Date(Date.now() + 30 * 864e5).toISOString().split("T")[0] : undefined,
      message: messageFromDial(dial),
      applicationReference: first.data.quote_id != null ? String(first.data.quote_id) : undefined,
      applicationUrl: first.data.application_url || undefined,
    };
  } catch (error) {
    console.error("Evolution Funding API error:", error instanceof Error ? error.message : error);
    return unavailable();
  }
}

/** Our finance partner couldn't be reached or refused our login: not the customer's fault, nothing was decided. */
function unavailable(): FinanceCheckResponse {
  return {
    success: false,
    failure: "unavailable",
    message: "Our finance check is temporarily unavailable. Nothing has been decided and your credit score isn't affected. Please try again shortly.",
  };
}

/** Address parts for Evolution: from the form's fields, or split from the one-line address. */
function splitAddress(d: FinanceCheckRequest) {
  if (d.houseNameNumber || d.street || d.town) {
    return { houseNameNumber: d.houseNameNumber ?? "", street: d.street ?? "", town: d.town ?? "" };
  }
  const bits = d.address.split(",").map((x) => x.trim()).filter(Boolean).filter((x) => x.replace(/\s/g, "").toUpperCase() !== d.postcode.replace(/\s/g, "").toUpperCase());
  const first = bits[0] ?? "";
  const m = first.match(/^(\d+[A-Za-z]?)\s+(.*)$/);
  if (m) return { houseNameNumber: m[1], street: m[2], town: bits[bits.length - 1] ?? "" };
  return { houseNameNumber: first, street: bits[1] ?? "", town: bits[bits.length - 1] ?? "" };
}

/** The app's mappings (final_form_screen.dart). */
export function employmentStatusNumber(status: string): number {
  switch (status.toLowerCase()) {
    case "employed": case "full-time": case "part-time": return 1;
    case "self employed": case "self-employed": return 2;
    case "retired": case "non-working": case "unemployed": case "student": return 3;
    default: return 0;
  }
}
export function drivingLicenceNumber(licence: string): number {
  switch (licence.toLowerCase()) {
    case "full uk": return 1;
    case "eu": return 2;
    case "provisional uk": case "provisional": return 3;
    case "international": return 4;
    case "none": return 5;
    default: return 0;
  }
}

/** credit_score_find_car_screen.dart updateScore(): outcome → needle position. */
export function dialFromOutcome(outcome: number): number {
  return ({ [-1]: 8, 0: 10, 1: 91, 2: 75, 3: 58, 4: 40, 5: 24 } as Record<number, number>)[outcome] ?? 10;
}
export function bandFromDial(v: number): string {
  return v >= 83 ? "Excellent" : v >= 67 ? "Very good" : v >= 49 ? "Good" : v >= 32.6 ? "Fair" : v >= 16.8 ? "Poor" : "Very poor";
}
export function messageFromDial(v: number): string {
  if (v >= 83) return "You have an excellent credit score and have been pre-approved for car finance. This offer is valid for 30 days.";
  if (v >= 67) return "You have a very good credit score and have been pre-approved for car finance. This offer is valid for 30 days.";
  if (v >= 49) return "You have a good credit score. You may be eligible for car finance, subject to further checks.";
  if (v >= 32.6) return "You have a fair credit score. Finance approval is possible but may require additional information or guarantees.";
  if (v >= 16.8) return "You have a poor credit score. Improving your credit could increase your chances of getting car finance.";
  return "Your credit score is very poor. Unfortunately, you are not currently eligible for car finance. Consider taking steps to improve your credit before applying again.";
}

/**
 * Get finance quote (PCP/HP) without credit check
 */
export async function getFinanceQuote(params: {
  vehiclePrice: number;
  deposit: number;
  term: number; // months
  type: "pcp" | "hp";
  mileage?: number; // for PCP
}) {
  const baseUrl = ENV.EVOLUTION_FUNDING_API_URL;
  const apiId = ENV.EVOLUTION_FUNDING_API_ID;
  const apiPassword = ENV.EVOLUTION_FUNDING_API_PASSWORD;

  if (!baseUrl || !apiId || !apiPassword) {
    throw new Error("Evolution Funding API credentials not configured");
  }

  const endpoint = params.type === "pcp" ? "pcp" : "hp_nf";

  const requestBody = {
    vehicle_price: params.vehiclePrice,
    deposit: params.deposit,
    term: params.term,
    ...(params.type === "pcp" && params.mileage
      ? { annual_mileage: params.mileage }
      : {}),
  };

  try {
    const response = await fetch(`${baseUrl}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        id: apiId,
        password: apiPassword,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`Finance quote failed: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Evolution Funding quote error:", error);
    throw error;
  }
}

function toApr(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 60 ? Math.round(n * 10) / 10 : undefined;
}

/** The app's fallback when there's no credit check yet (finance_calculator_screen.dart). */
export const TYPICAL_APR = 10.9;

export interface MonthlyQuote {
  product: string;
  monthly: number;
  first: number;
  /** PCP: the optional final (balloon) payment. HP: last payment incl. the option-to-purchase fee. */
  final: number;
  borrowed: number;
  charges: number;
  total: number;
  apr: number;
}

const vrmCache = new Map<string, { capCode?: string; regDate?: string; at: number }>();

async function evoPost(path: string, body: Record<string, unknown>): Promise<any> {
  const baseUrl = (ENV.EVOLUTION_FUNDING_API_URL || "https://www.evolutionfunding.com/api/v3").replace(/\/$/, "");
  if (!ENV.EVOLUTION_FUNDING_API_ID || !ENV.EVOLUTION_FUNDING_API_PASSWORD) throw new Error("Evolution Funding login not set");
  const res = await fetch(`${baseUrl}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", id: ENV.EVOLUTION_FUNDING_API_ID, password: ENV.EVOLUTION_FUNDING_API_PASSWORD },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new Error(`Evolution ${path} failed (${res.status})`);
  return json;
}

/** CAP code and first registration date for a number plate (Evolution's vrm_lookup), cached for a day. */
async function lookupVrm(vrm: string) {
  const key = vrm.replace(/\s+/g, "").toUpperCase();
  const hit = vrmCache.get(key);
  if (hit && Date.now() - hit.at < 864e5) return hit;
  try {
    const j = await evoPost("vrm_lookup", { vrm: key });
    const v = { capCode: j?.data?.cap_code || undefined, regDate: j?.data?.reg_date || undefined, at: Date.now() };
    vrmCache.set(key, v);
    return v;
  } catch {
    return { at: Date.now() } as { capCode?: string; regDate?: string; at: number };
  }
}

function toQuote(j: any, apr: number): MonthlyQuote | null {
  const d = j?.data?.["0"];
  const monthly = Number(d?.regular);
  if (j?.error === true || !d || !Number.isFinite(monthly) || monthly <= 0) return null;
  const n = (v: unknown) => Math.round(Number(v) * 100) / 100 || 0;
  return {
    product: String(d.product_name || ""),
    monthly: n(d.regular),
    first: n(d.first),
    final: n(d.final),
    borrowed: n(d.balance),
    charges: n(d.charges),
    total: n(d.total),
    apr: n(d.apr) || apr,
  };
}

/**
 * Monthly PCP and HP prices for one car, as the app's finance calculator gets them
 * (finance_calculator_screen.dart: POST /pcp product 101 and POST /hp_nf, calc_type 3 = by APR).
 */
export async function getMonthlyQuotes(p: {
  price: number;
  deposit: number;
  term: number;
  annualMiles: number;
  mileage: number;
  year?: number | null;
  vrm?: string | null;
  apr: number;
  only?: "pcp" | "hp";
}): Promise<{ pcp: MonthlyQuote | null; hp: MonthlyQuote | null }> {
  const plate = p.vrm ? await lookupVrm(p.vrm) : undefined;
  // Evolution wants dd/mm/yyyy; without a plate lookup, mid-year of the car's model year.
  const iso = plate?.regDate && /^\d{4}-\d{2}-\d{2}$/.test(plate.regDate) ? plate.regDate : p.year ? `${p.year}-06-01` : "";
  const regDate = iso ? iso.split("-").reverse().join("/") : "";
  const body: Record<string, unknown> = {
    cprice: String(Math.round(p.price)),
    cash_deposit: String(Math.round(p.deposit)),
    current_miles: Math.max(0, Math.round(p.mileage)),
    reg_date: regDate,
    term: String(p.term),
    calc_type: "3",
    calc_value: p.apr,
    vehicle_type: "1",
    return_invalid: "0",
    vrm: p.vrm ? p.vrm.replace(/\s+/g, "").toUpperCase() : "",
    annual_miles: String(p.annualMiles),
    ...(plate?.capCode ? { cap_code: plate.capCode } : {}),
  };
  const [pcp, hp] = await Promise.all([
    p.only === "hp" ? Promise.resolve(null) : evoPost("pcp", { ...body, product: 101 }).then(j => toQuote(j, p.apr)).catch(e => { console.error("Evolution PCP quote:", e?.message ?? e); return null; }),
    p.only === "pcp" ? Promise.resolve(null) : evoPost("hp_nf", body).then(j => toQuote(j, p.apr)).catch(e => { console.error("Evolution HP quote:", e?.message ?? e); return null; }),
  ]);
  return { pcp, hp };
}

export interface ProposalResult {
  ok: boolean;
  applicationId?: number;
  status?: number;
  proposalToken?: string;
  message?: string;
}

/**
 * Full finance application for one car (POST /proposal), as the app sends it
 * (finance_submit_application_screen.dart sendProposal). Uses the quote_id from the
 * applicant's free check, so they don't fill anything in again.
 */
export async function submitProposal(proposal: Record<string, unknown>): Promise<ProposalResult> {
  try {
    const j = await evoPost("proposal", { proposal });
    if (j?.error === true || !j?.data) {
      console.error("Evolution proposal refused:", j?.code ?? "", j?.message ?? "");
      const why = String(j?.message || "");
      if (/authenticat|credential/i.test(why) || Number(j?.code) === 2) {
        return { ok: false, message: "Our finance partner is temporarily unavailable. Nothing has been sent. Please try again shortly." };
      }
      return { ok: false, message: why ? `Evolution Funding couldn't accept the application: ${why}` : "Evolution Funding couldn't accept the application. Please check your details and try again." };
    }
    const id = Number(j.data.ApplicationId ?? j.data.applicationId);
    if (!Number.isFinite(id) || id <= 0) return { ok: false, message: "Evolution Funding didn't return an application number. Please try again shortly." };
    return { ok: true, applicationId: id, status: Number(j.data.Status ?? j.data.status) || undefined, proposalToken: j.data.ProposalToken || undefined };
  } catch (e) {
    console.error("Evolution proposal error:", e instanceof Error ? e.message : e);
    return { ok: false, message: "Our finance partner is temporarily unavailable. Please try again shortly." };
  }
}

// ── Budget maths, as the app's budget search (functions/javascript/search_functions/finance.js) ──
const monthlyRate = (apr: number) => Math.pow(1 + apr / 100, 1 / 12) - 1;
/** Most a buyer can borrow paying `monthly` for `months` at `apr` (hire purchase estimate). */
export function maxLoan(monthly: number, months: number, apr: number) {
  const r = monthlyRate(apr);
  return r <= 0 ? monthly * months : (monthly * (1 - Math.pow(1 + r, -months))) / r;
}

/** Evolution calls at once from car cards, so a page of cards doesn't flood our finance partner. */
let running = 0;
const waiting: (() => void)[] = [];
export async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= 4) await new Promise<void>(r => waiting.push(r));
  running++;
  try { return await fn(); } finally { running--; waiting.shift()?.(); }
}

const cardCache = new Map<string, { at: number; v: { pcp: number | null; hp: number | null } }>();
/** A car card's monthly PCP (and HP if PCP isn't offered), cached six hours. */
export async function cardMonthly(p: Parameters<typeof getMonthlyQuotes>[0] & { carId: number }) {
  const key = [p.carId, p.price, p.deposit, p.term, p.annualMiles, p.apr].join("|");
  const hit = cardCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 36e5) return hit.v;
  const pcp = await limited(() => getMonthlyQuotes({ ...p, only: "pcp" })).then(q => q.pcp?.monthly ?? null);
  const hp = pcp == null ? await limited(() => getMonthlyQuotes({ ...p, only: "hp" })).then(q => q.hp?.monthly ?? null) : null;
  const v = { pcp, hp };
  if (cardCache.size > 5000) cardCache.clear();
  cardCache.set(key, { at: Date.now(), v });
  return v;
}

// ── Application status (POST /decision {ApplicationId}) ──
export type Light = "green" | "amber" | "red";
/** 1 Applied · 2 Pre-approved (details + soft search) · 3 With the lender (full application, hard search) · 4 Approved, money lent. */
export type Stage = 1 | 2 | 3 | 4;
export interface Decision { applicationId: number; decision: string; light: Light; label: string; stage: Stage; checkedAt: string }

/**
 * Evolution's decision text → stage and traffic light. Pre-approval is green: approved on the
 * buyer's details and a soft search. The lender then takes the full application (a hard search
 * may happen) and lends the money. Anything we don't recognise stays amber at "Applied".
 */
export function lightFor(text: string): { light: Light; label: string; stage: Stage } {
  const t = text.toLowerCase();
  if (/declin|reject|cancel|withdraw|not taken|ntu|unsuccess|lost|expired/.test(t)) return { light: "red", label: "Not approved", stage: 1 };
  if (/paid|payout|pay out|funded|complete|money (sent|lent)/.test(t)) return { light: "green", label: "Money lent", stage: 4 };
  if (/(?<!pre-?)approv|accept|signed/.test(t) && !/pre-?approv/.test(t)) return { light: "green", label: "Approved by the lender", stage: 4 };
  if (/lender|underwrit|referr|submitted|proposed to|hard search|credit search|documents|awaiting/.test(t)) return { light: "green", label: "With the lender", stage: 3 };
  // "Proposal with Evolution": the stage Evolution emails as "pre-approved" (seen on application 18891326).
  if (/pre-?approv|proposal with evolution/.test(t)) return { light: "green", label: "Pre-approved", stage: 2 };
  return { light: "amber", label: "In progress", stage: 1 };
}

const decisionCache = new Map<number, Decision>();
/** Current status of one application, from Evolution, cached 15 minutes. Null if Evolution can't say. */
export async function getDecision(applicationId: number): Promise<Decision | null> {
  const hit = decisionCache.get(applicationId);
  if (hit && Date.now() - Date.parse(hit.checkedAt) < 15 * 60e3) return hit;
  try {
    const j = await evoPost("decision", { ApplicationId: applicationId });
    const d = j?.data;
    if (j?.error === true || !d || d.Error || !d.ApplicationID) return hit ?? null;
    const text = typeof d.Decision === "string" && d.Decision.trim() ? d.Decision.trim() : "With Evolution";
    const v: Decision = { applicationId, decision: text, ...lightFor(text), checkedAt: new Date().toISOString() };
    decisionCache.set(applicationId, v);
    return v;
  } catch (e) {
    console.error("Evolution decision error:", e instanceof Error ? e.message : e);
    return hit ?? null;
  }
}
