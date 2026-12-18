/**
 * Finance Calculator for one car: Hire Purchase and PCP side by side, priced live by
 * Evolution Funding (POST /hp_nf and /pcp, as the app's finance_calculator_screen.dart).
 * The APR is the user's own from their Free Finance Check when they have one, otherwise
 * the band picked in "My credit score is".
 */
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { keepPreviousData } from "@tanstack/react-query";
import { Loader2, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../../server/routers";

const TERMS = [36, 42, 48, 60] as const;
type Term = (typeof TERMS)[number];
const MILES = [6000, 7000, 8000, 9000, 10000, 11000, 12000, 15000];
/** Illustrative APR per credit band. Excellent matches the app's 10.9% default. */
const BANDS = [
  { key: "excellent", label: "Excellent", apr: 10.9 },
  { key: "good", label: "Good", apr: 13.9 },
  { key: "fair", label: "Fair", apr: 17.9 },
  { key: "poor", label: "Poor", apr: 22.9 },
] as const;

const gbp = (n: number, pence = true) =>
  "£" + n.toLocaleString("en-GB", { minimumFractionDigits: pence ? 2 : 0, maximumFractionDigits: pence ? 2 : 0 });

const applyCls = "mt-5 inline-flex w-full items-center justify-center rounded-full bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-6 py-3 font-semibold text-white shadow-[0_10px_24px_-12px_rgba(92,146,122,.9)] transition-transform hover:-translate-y-0.5";
const field = "w-full rounded-xl bg-white px-3 py-2.5 text-sm text-[#12130e] ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-[#5c927a]";

function Column({
  kind, carId, deposit, miles, apr, aprKnown,
}: { kind: "hp" | "pcp"; carId: number; deposit: number; miles: number; apr?: number; aprKnown: (a: number | null) => void }) {
  const [term, setTerm] = useState<Term>(48);
  const q = trpc.finance.monthlyQuote.useQuery(
    { carId, deposit, term, annualMiles: miles, product: kind, apr },
    { placeholderData: keepPreviousData, staleTime: 5 * 60_000, retry: 1 },
  );
  const d = q.data?.ok ? q.data : null;
  const quote = d ? d[kind] : null;
  useEffect(() => { if (d) aprKnown(d.yourApr ?? null); }, [d?.yourApr]);
  const isPcp = kind === "pcp";
  const [applying, setApplying] = useState(false);
  const { data: check } = trpc.finance.myFinanceCheck.useQuery(undefined, { staleTime: 60_000, retry: 0 });
  const sentId = check?.applied.find(x => x.carId === carId)?.applicationId;

  const rows: [string, string][] = quote
    ? [
        ["Amount to borrow", gbp(quote.borrowed)],
        ["Monthly payments", gbp(quote.monthly)],
        ["Illustrative APR", `${quote.apr.toFixed(1)}%`],
        ["Total amount payable", gbp(quote.total)],
        ...(isPcp ? [["Final payment", gbp(quote.final)] as [string, string]] : []),
      ]
    : [];

  return (
    <div className="flex flex-col rounded-2xl bg-white p-5 ring-1 ring-black/5 md:p-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xl font-semibold text-[#12130e]">
          {isPcp ? "PCP" : "HP"}
          <span className="block text-sm font-normal text-[#30302e]">{isPcp ? "Personal Contract Purchase" : "Hire Purchase"}</span>
        </h3>
        {q.isFetching && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#5c927a]" aria-label="Updating" />}
      </div>

      <label className="mt-4 block text-sm text-[#30302e]">
        I would like to pay over
        <select value={term} onChange={e => setTerm(Number(e.target.value) as Term)} className={`${field} mt-1.5`}>
          {TERMS.map(t => <option key={t} value={t}>{t} months</option>)}
        </select>
      </label>

      <div className="mt-4 flex-1" aria-live="polite">
        {quote ? (
          <>
            <p className="text-4xl font-semibold tracking-tight text-[#12130e]">
              {gbp(quote.monthly)}<span className="ml-1 text-base font-normal text-[#30302e]">/month</span>
            </p>
            <dl className="mt-4 divide-y divide-black/5 text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between py-2">
                  <dt className="text-[#30302e]">{k}</dt>
                  <dd className="font-medium text-[#12130e]">{v}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : q.isLoading ? (
          <p className="flex items-center gap-2 text-sm text-[#30302e]"><Loader2 className="h-4 w-4 animate-spin" /> Getting prices from Evolution Funding…</p>
        ) : (
          <p className="text-sm text-[#30302e]">
            {isPcp ? "PCP isn't available for this car with these settings." : "Hire purchase isn't available for this car with these settings."} Try a different deposit or term.
          </p>
        )}
      </div>

      {sentId ? (
        <p className="mt-5 flex items-center justify-center gap-2 rounded-full bg-[rgba(155,203,144,.25)] px-4 py-3 text-sm font-semibold text-[#2f5d48]">
          <CheckCircle2 className="h-5 w-5" /> Application sent · ref {sentId} ·{" "}
          <Link href="/my-finance" className="underline">see its status</Link>
        </p>
      ) : check && quote ? (
        <button type="button" onClick={() => setApplying(true)} className={applyCls}>Apply Now</button>
      ) : (
        <Link href={`/finance-check?carId=${carId}`} className={applyCls}>Apply Now</Link>
      )}
      {applying && quote && check && d && (
        <ApplyDialog
          onClose={() => setApplying(false)}
          carId={carId} kind={kind} term={term} deposit={d.deposit} miles={miles} monthly={quote.monthly} apr={quote.apr} check={check}
        />
      )}

      {quote && d && (
        <p className="mt-4 text-xs leading-relaxed text-[#30302e]/85">
          <strong>Representative example:</strong> cash price {gbp(d.price, false)}, deposit {gbp(d.deposit, false)}, total amount of credit {gbp(quote.borrowed)},
          {" "}at a representative {quote.apr.toFixed(1)}% APR, {isPcp ? term : term - 1} monthly payments of {gbp(quote.monthly)} followed by
          {isPcp ? " an optional final payment" : " 1 payment"} of {gbp(quote.final)}{isPcp ? "" : " (incl. an estimated £10 option to purchase fee)"}.
          {" "}Total cost of credit {gbp(quote.charges)}, total amount payable {gbp(quote.total)}.
          {isPcp && ` Based on ${miles.toLocaleString("en-GB")} miles a year; excess mileage charges apply above that.`}
        </p>
      )}
    </div>
  );
}

export function MonthlyPrice({ carId, price }: { carId: number; price: number }) {
  const minDep = Math.ceil((price * 0.1) / 100) * 100;
  const maxDep = Math.floor((price * 0.9) / 100) * 100;
  // The app's starting deposit: half the price, at most £7,000.
  const [depositText, setDepositText] = useState(() => String(Math.round(Math.min(price / 2, 7000) / 100) * 100));
  const [deposit, setDeposit] = useState(() => Number(depositText));
  const [miles, setMiles] = useState(10000);
  const [band, setBand] = useState<string>("auto");
  const [yourApr, setYourApr] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const n = Number(depositText.replace(/[£,\s]/g, ""));
      if (Number.isFinite(n)) setDeposit(Math.min(maxDep, Math.max(minDep, Math.round(n))));
    }, 500);
    return () => clearTimeout(t);
  }, [depositText, minDep, maxDep]);

  const depNum = Number(depositText.replace(/[£,\s]/g, ""));
  const depWarn = Number.isFinite(depNum) && depNum < minDep ? `Deposit must be at least 10% (${gbp(minDep, false)})`
    : Number.isFinite(depNum) && depNum > maxDep ? `Deposit can't be more than 90% (${gbp(maxDep, false)})` : null;

  // "auto": the user's own APR from their Finance Check if they have one, else the typical (Excellent) rate.
  const picked = BANDS.find(b => b.key === band);
  const apr = band === "auto" ? undefined : picked?.apr;
  const bandValue = band === "auto" ? (yourApr != null ? "auto" : "excellent") : band;

  return (
    <div id="finance-calculator" className="scroll-mt-24 rounded-2xl bg-[rgba(155,203,144,.14)] p-4 md:p-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm text-[#30302e]">
          My credit score is
          <select value={bandValue} onChange={e => setBand(e.target.value === "excellent" && yourApr == null ? "auto" : e.target.value)} className={`${field} mt-1.5`}>
            {yourApr != null && <option value="auto">My Finance Check ({yourApr.toFixed(1)}% APR)</option>}
            {BANDS.map(b => <option key={b.key} value={b.key}>{b.label}</option>)}
          </select>
        </label>
        <label className="text-sm text-[#30302e]">
          Cash price
          <input value={gbp(price, false)} readOnly className={`${field} mt-1.5 bg-[#f6f6f4]`} />
        </label>
        <label className="text-sm text-[#30302e]">
          Deposit
          <input
            inputMode="numeric"
            value={depositText}
            onChange={e => setDepositText(e.target.value)}
            onBlur={() => setDepositText(String(deposit))}
            className={`${field} mt-1.5`}
            aria-invalid={!!depWarn}
          />
        </label>
        <label className="text-sm text-[#30302e]">
          Annual mileage
          <select value={miles} onChange={e => setMiles(Number(e.target.value))} className={`${field} mt-1.5`}>
            {MILES.map(m => <option key={m} value={m}>{m.toLocaleString("en-GB")}</option>)}
          </select>
        </label>
      </div>
      {depWarn && <p className="mt-2 text-sm text-[#b45309]">{depWarn}</p>}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Column kind="hp" carId={carId} deposit={deposit} miles={miles} apr={apr} aprKnown={setYourApr} />
        <Column kind="pcp" carId={carId} deposit={deposit} miles={miles} apr={apr} aprKnown={setYourApr} />
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[#30302e]/80">
        Prices worked out live by Evolution Funding.{" "}
        {band === "auto" && yourApr != null
          ? "They use the rate from your Free Finance Check. "
          : <>Illustrative APRs only: <Link href={`/finance-check?carId=${carId}`} className="font-medium text-[#5c927a] underline">do the Free Finance Check</Link> for your own rate. </>}
        A guide only, not an offer: finance is subject to status.
      </p>
    </div>
  );
}

/** The app's two car-screen buttons: "Get Finance Quote From £x pm*" and "Finance Calculator". */
export function FinanceButtons({ carId, className = "" }: { carId: number; className?: string }) {
  const q = trpc.finance.monthlyQuote.useQuery({ carId }, { staleTime: 10 * 60_000, retry: 0 });
  const d = q.data?.ok ? q.data : null;
  const from = d ? Math.min(...[d.pcp?.monthly, d.hp?.monthly].filter((n): n is number => !!n)) : null;
  const { data: check } = trpc.finance.myFinanceCheck.useQuery(undefined, { staleTime: 60_000, retry: 0 });
  const sentId = check?.applied.find(x => x.carId === carId)?.applicationId;
  const toCalc = (e: React.MouseEvent) => {
    const el = document.getElementById("finance-calculator");
    if (el) { e.preventDefault(); el.scrollIntoView({ behavior: "smooth", block: "start" }); }
  };
  return (
    <div className={`grid grid-cols-2 gap-2 ${className}`}>
      {/* With a saved Finance Check this goes straight to the calculator's Apply Now: nothing to fill in again. */}
      <Link
        href={check ? "#finance-calculator" : `/finance-check?carId=${carId}`}
        onClick={check ? toCalc : undefined}
        className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-3 py-2.5 text-center text-sm font-semibold leading-tight text-white"
      >
        {sentId ? "Application sent" : check ? "Apply for Finance" : "Get Finance Quote"}
        <span className="text-xs font-medium text-white/90">
          {sentId ? `Ref ${sentId}` : from && Number.isFinite(from) ? `From ${gbp(Math.ceil(from), false)} pm*` : "Free, no obligation"}
        </span>
      </Link>
      <a
        href="#finance-calculator"
        onClick={toCalc}
        className="flex items-center justify-center rounded-xl bg-white px-3 py-2.5 text-center text-sm font-semibold text-[#12130e] ring-1 ring-black/15 hover:ring-[#5c927a]"
      >
        Finance Calculator
      </a>
    </div>
  );
}

type SavedCheck = NonNullable<inferRouterOutputs<AppRouter>["finance"]["myFinanceCheck"]>;

/** Confirm and send the full application, using the details saved from the free Finance Check. */
function ApplyDialog({
  onClose, carId, kind, term, deposit, miles, monthly, apr, check,
}: { onClose: () => void; carId: number; kind: "pcp" | "hp"; term: number; deposit: number; miles: number; monthly: number; apr: number; check: SavedCheck }) {
  const utils = trpc.useUtils();
  const [confirm, setConfirm] = useState(false);
  const [mEmail, setMEmail] = useState(false);
  const [mSms, setMSms] = useState(false);
  const apply = trpc.finance.applyForCar.useMutation({ onSuccess: r => { if (r.ok) { utils.finance.myFinanceCheck.invalidate(); utils.finance.myApplications.invalidate(); } } });
  const res = apply.data;
  const row = (k: string, v: string) => v ? <div className="flex justify-between gap-4 py-1.5"><dt className="text-[#30302e]">{k}</dt><dd className="text-right font-medium text-[#12130e]">{v}</dd></div> : null;

  return (
    <Dialog open onOpenChange={o => { if (!o && !apply.isPending) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {res?.ok ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-[#5c927a]" />
            <DialogHeader><DialogTitle className="mt-3 text-center text-2xl">Application sent</DialogTitle></DialogHeader>
            <p className="mt-2 text-[#30302e]">{res.alreadySent ? "You've already applied for this car." : "Evolution Funding has your application and will be in touch with a decision."}</p>
            <p className="mt-4 text-sm text-[#30302e]">Your application reference</p>
            <p className="text-3xl font-semibold tracking-wide text-[#12130e]">{res.applicationId}</p>
            <p className="mt-3 text-sm text-[#30302e]">Follow it in <Link href="/my-finance" className="font-semibold underline">My finance</Link>: the light turns green when it's approved.</p>
            <button type="button" onClick={onClose} className={applyCls}>Back to the car</button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl">Apply for finance on this car</DialogTitle>
              <DialogDescription>We'll send your details from your Free Finance Check, so there's nothing to fill in again.</DialogDescription>
            </DialogHeader>
            <dl className="divide-y divide-black/5 rounded-xl bg-[rgba(155,203,144,.14)] px-4 py-2 text-sm">
              {row("Agreement", kind === "pcp" ? "Personal Contract Purchase" : "Hire Purchase")}
              {row("Monthly payment", gbp(monthly))}
              {row("Deposit", gbp(deposit, false))}
              {row("Term", `${term} months`)}
              {kind === "pcp" && row("Miles a year", miles.toLocaleString("en-GB"))}
              {row("APR", `${apr.toFixed(1)}%`)}
            </dl>
            <dl className="divide-y divide-black/5 px-1 text-sm">
              {row("Name", check.name)}
              {row("Email", check.email)}
              {row("Mobile", check.mobile)}
              {row("Address", check.address)}
              {row("Employment", check.employment)}
              {check.income ? row("Annual income", gbp(check.income, false)) : null}
            </dl>
            <p className="text-xs text-[#30302e]">
              Details changed? <Link href={`/finance-check?carId=${carId}`} className="font-medium text-[#5c927a] underline">Do the Finance Check again</Link> first.
            </p>
            <label className="flex items-start gap-2 text-sm text-[#12130e]">
              <input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} className="mt-1 accent-[#5c927a]" />
              <span>These details are correct, and I agree to Evolution Funding running a full credit search with lenders for this application.</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-[#30302e]">
              <input type="checkbox" checked={mEmail} onChange={e => setMEmail(e.target.checked)} className="accent-[#5c927a]" /> Evolution Funding may email me offers
            </label>
            <label className="flex items-center gap-2 text-sm text-[#30302e]">
              <input type="checkbox" checked={mSms} onChange={e => setMSms(e.target.checked)} className="accent-[#5c927a]" /> Evolution Funding may text me offers
            </label>
            {res && !res.ok && <p className="rounded-lg bg-[#fff4e5] p-3 text-sm text-[#8a4b08]">{res.message}</p>}
            {apply.error && <p className="rounded-lg bg-[#fff4e5] p-3 text-sm text-[#8a4b08]">{apply.error.message}</p>}
            <button
              type="button"
              disabled={!confirm || apply.isPending}
              onClick={() => apply.mutate({ carId, product: kind, deposit, term: term as 36 | 42 | 48 | 60, annualMiles: miles, confirmDetails: true, marketingEmail: mEmail, marketingSms: mSms })}
              className={`${applyCls} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {apply.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending to Evolution Funding…</> : "Submit application"}
            </button>
            <p className="text-center text-xs text-[#30302e]/80">
              We work with Evolution Funding Ltd to process your application. See the <a href="https://www.evolutionfunding.com/public/initial-disclosure-document/" target="_blank" rel="noopener noreferrer" className="underline">IDD</a> for important information.
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
