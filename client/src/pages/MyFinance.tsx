import { Fragment, useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, Smartphone, Globe, Phone, BadgeCheck, Trash2 } from "lucide-react";
import { ContactCard, openNow } from "@/components/eveevo/FinanceBits";
import { TrafficLight, type Light } from "@/components/eveevo/FinanceLight";
import { LinkApp } from "@/components/eveevo/LinkApp";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

type Check = NonNullable<inferRouterOutputs<AppRouter>["finance"]["myFinanceCheck"]>;

const gbp = (n: number | null | undefined, dp = 0) =>
  n == null ? "—" : `£${n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
const TONE: Record<Light, string> = {
  green: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700",
  amber: "border-amber-400/50 bg-amber-400/10 text-amber-700",
  red: "border-red-500/40 bg-red-500/10 text-red-700",
};
const STEPS = ["Applied", "Pre-approved", "With the lender", "Approved & lent"];
/** What happens next, by stage (red: not approved). */
function nextFor(light: Light, stage: number) {
  if (light === "red") return "This one wasn't approved. You can still try another car or a bigger deposit.";
  if (stage >= 4) return "The lender has approved your finance. My Car Credit will arrange the paperwork and the money is paid to the dealer.";
  if (stage === 3) return "Your full application is with the lender for final approval. They may do a hard credit search before the money is lent.";
  if (stage === 2) return "Pre-approved for 30 days on your details and a soft search. Next: call My Car Credit (part of Evolution Funding) to complete your full application for the lender.";
  return "Evolution Funding is working on it. They'll text or call you, and this changes when they decide.";
}

/** Applied → Pre-approved → With the lender → Approved & lent. */
function Stages({ light, stage }: { light: Light; stage: number }) {
  return (
    <ol className="flex items-center gap-1.5 text-[11px] sm:text-xs">
      {STEPS.map((s, i) => {
        const n = i + 1, done = light !== "red" && n <= stage, now = light !== "red" && n === stage;
        return (
          <Fragment key={s}>
            <li className="flex shrink-0 items-center gap-1">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"} ${now ? "ring-2 ring-emerald-500/30" : ""}`}>{n}</span>
              <span className={now ? "whitespace-nowrap font-semibold text-foreground" : "hidden sm:inline whitespace-nowrap text-muted-foreground"}>{s}</span>
            </li>
            {n < STEPS.length && <li aria-hidden className={`h-0.5 min-w-3 flex-1 rounded ${light !== "red" && n < stage ? "bg-emerald-500" : "bg-muted"}`} />}
          </Fragment>
        );
      })}
    </ol>
  );
}

export default function MyFinance() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1"><MyFinanceBody /></main>
      <Footer />
    </div>
  );
}

function MyFinanceBody() {
  const { isAuthenticated, loading } = useAuth();
  const params = new URLSearchParams(useSearch());
  const welcome = params.get("welcome") === "1";
  const fromCar = Number(params.get("carId")) || 0;
  const { data: check, isLoading: checkLoading } = trpc.finance.myFinanceCheck.useQuery(undefined, { enabled: isAuthenticated, retry: 0, staleTime: 60_000 });
  const { data, isLoading, refetch, isFetching } = trpc.finance.myApplications.useQuery(undefined, { enabled: isAuthenticated, retry: 0 });
  const utils = trpc.useUtils();
  const remove = trpc.finance.removeApplication.useMutation({
    onSuccess: () => {
      utils.finance.myApplications.invalidate();
      utils.finance.myFinanceCheck.invalidate();
      toast.success("Removed. We've asked My Car Credit to withdraw it.");
    },
    onError: e => toast.error(e.message),
  });

  if (loading || (isAuthenticated && (isLoading || checkLoading))) {
    return <div className="container py-24 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }
  if (!isAuthenticated) {
    return (
      <div className="container max-w-xl py-16 text-center space-y-4">
        <h1 className="text-3xl font-bold">My Finance</h1>
        <p className="text-muted-foreground">Sign in to see your pre-approval and the cars you've applied for.</p>
        <Button asChild><Link href="/sign-in">Sign in</Link></Button>
      </div>
    );
  }

  const apps = data?.applications ?? [];
  const max = check?.maxCars ?? data?.maxCars ?? 5;
  return (
    <div className="container max-w-4xl py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">My Finance</h1>
        <p className="text-muted-foreground mt-1">Your pre-approval, your budget, and the cars you've applied for, here and in the EVEEVO app.</p>
      </div>

      {check ? (
        <PreApproved check={check} applied={check.activeCount} max={max} welcome={welcome} fromCar={fromCar} />
      ) : (
        <div className="rounded-2xl bg-[#0d1f14] p-6 text-white">
          <p className="text-xl font-semibold">Get car finance pre-approval in minutes</p>
          <p className="mt-1 text-sm text-white/75">Do it once: every car then shows your monthly price at your own rate, and you apply in one click.</p>
          <Button asChild className="mt-4 bg-amber-400 font-semibold text-[#12130e] hover:bg-amber-300"><Link href="/finance-check">Get pre-approved</Link></Button>
          <div className="mt-4 border-t border-white/10 pt-4"><LinkApp dark /></div>
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Cars applied for{check ? ` · ${check.activeCount} of ${max}` : ""}</h2>
        {apps.length === 0 ? (
          <div className="rounded-2xl border p-8 text-center space-y-3">
            <p className="font-medium">No cars yet.</p>
            <p className="text-sm text-muted-foreground">
              {check ? "Press Apply for finance on any car: one click, nothing to fill in." : "Once you're pre-approved, press Apply for finance on any car: one click, nothing to fill in."}
            </p>
            <Button asChild><Link href="/browse">Browse cars</Link></Button>
          </div>
        ) : (
          <ul className="space-y-4">
            {apps.map(a => (
              <li key={a.applicationId} className="rounded-2xl border bg-card p-4 sm:p-5 shadow-sm">
                <div className="flex gap-4">
                  {a.image ? (
                    <img src={a.image} alt="" className="hidden sm:block h-24 w-36 rounded-xl object-cover" />
                  ) : (
                    <div className="hidden sm:flex h-24 w-36 items-center justify-center rounded-xl bg-muted text-muted-foreground text-xs">No photo</div>
                  )}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        {a.carId ? (
                          <Link href={`/cars/${a.carId}`} className="text-lg font-semibold hover:underline">{a.car}</Link>
                        ) : (
                          <span className="text-lg font-semibold">{a.car}</span>
                        )}
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          {a.source === "app" ? <Smartphone className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                          Applied {new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                          {a.source === "app" ? " in the app" : " on the website"} · Ref {a.applicationId}
                        </p>
                      </div>
                      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${TONE[a.light]}`}>
                        <TrafficLight light={a.light} />
                        {a.label}
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-sm">
                      <div><dt className="text-muted-foreground text-xs">{(a.product || "").toUpperCase() || "Finance"} monthly</dt><dd className="font-medium">{gbp(a.monthly, 2)}</dd></div>
                      <div><dt className="text-muted-foreground text-xs">Borrowing</dt><dd className="font-medium">{gbp(a.borrowed)}</dd></div>
                      <div><dt className="text-muted-foreground text-xs">Deposit</dt><dd className="font-medium">{gbp(a.deposit)}</dd></div>
                      <div><dt className="text-muted-foreground text-xs">Term{a.apr ? " · APR" : ""}</dt><dd className="font-medium">{a.term ? `${a.term} months` : "—"}{a.apr ? ` · ${a.apr}%` : ""}</dd></div>
                    </dl>
                    <Stages light={a.light} stage={a.stage} />
                    <p className="text-sm text-muted-foreground">
                      {a.decision ? <>Evolution Funding: <span className="text-foreground">{a.decision}</span>. </> : null}
                      {nextFor(a.light, a.stage)}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      {a.light !== "red" && a.stage < 4 && (
                        <a href="tel:+441246458810"
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95">
                          <Phone className="h-4 w-4" /> Call My Car Credit · 01246 458810
                        </a>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={remove.isPending && remove.variables?.applicationId === a.applicationId}>
                            <Trash2 className="mr-1.5 h-4 w-4" /> Remove this car
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove the {a.car}?</AlertDialogTitle>
                            <AlertDialogDescription>
                              It comes off your list, and we'll ask My Car Credit to withdraw this application. Your other cars aren't affected.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Keep it</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove.mutate({ applicationId: a.applicationId })}>Remove this car</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                    {a.light !== "red" && a.stage < 4 && <p className="text-xs text-muted-foreground">{openNow()}</p>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {apps.length > 0 && (
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Check for updates
          </Button>
          <span className="text-xs text-muted-foreground">We ask Evolution Funding for the latest every 15 minutes while you look.</span>
        </div>
      )}

      <ContactCard />
    </div>
  );
}

const TERMS = [36, 48, 60] as const;
type Term = (typeof TERMS)[number];
const date = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The pre-approval at a glance: credit score band, own APR, car budget and how many cars are applied for. */
function PreApproved({ check, applied, max, welcome, fromCar }: { check: Check; applied: number; max: number; welcome: boolean; fromCar: number }) {
  const [editing, setEditing] = useState(!check.budget.set);
  useEffect(() => { if (!check.budget.set) setEditing(true); }, [check.budget.set]);
  return (
    <div className="overflow-hidden rounded-2xl bg-[#0d1f14] text-white shadow-lg">
      <div className="bg-[radial-gradient(ellipse_at_80%_0%,rgba(155,203,144,.3),transparent_60%)] p-5 sm:p-6">
        <p className="flex flex-wrap items-center gap-2 text-lg font-semibold text-[#9bcb90]">
          <BadgeCheck className="h-6 w-6" /> Car finance pre-approved
          <span className="text-sm font-normal text-white/60">· {date(check.checkedAt)}{check.from === "app" ? " · in the EVEEVO app" : ""}</span>
        </p>
        {welcome && (
          <p className="mt-2 text-sm text-white/80">
            You're done: every car now shows your monthly price, and you apply with one click.
            {fromCar > 0 && <> <Link href={`/cars/${fromCar}`} className="font-semibold text-[#c3e6b9] underline">Back to the car</Link></>}
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Credit score</p>
            <p className="text-2xl font-semibold">{check.band ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Your APR</p>
            <p className="text-2xl font-semibold">{check.apr != null ? `${check.apr.toFixed(1)}%` : "10.9%"}</p>
            {check.apr == null && <p className="text-xs text-white/60">Typical rate</p>}
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Your car budget</p>
            {check.budget.set ? (
              <>
                <p className="text-2xl font-semibold text-[#9bcb90]">Up to {gbp(check.maxPrice)}</p>
                <p className="text-xs text-white/60">{gbp(check.budget.monthly)} a month, {check.budget.term} months{check.budget.deposit ? `, ${gbp(check.budget.deposit)} deposit` : ""}</p>
              </>
            ) : (
              <p className="text-2xl font-semibold text-white/40">Not set</p>
            )}
            {!editing && <button type="button" onClick={() => setEditing(true)} className="mt-1 text-xs font-semibold text-[#c3e6b9] underline">Change budget</button>}
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Cars applied for</p>
            <p className="text-2xl font-semibold">{applied} of {max}</p>
          </div>
        </div>
        {editing && <BudgetForm check={check} onDone={() => setEditing(false)} />}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href={check.budget.set ? `/browse?maxPrice=${check.maxPrice}` : "/browse"} className="rounded-full bg-[#9bcb90] px-5 py-2.5 text-sm font-semibold text-[#12130e] hover:bg-[#8cc080]">
            {check.budget.set ? `Show cars up to ${gbp(check.maxPrice)}` : "Browse cars"}
          </Link>
          <Link href="/finance-check" className="text-xs text-white/60 underline">Details changed? Update your pre-approval</Link>
        </div>
        <p className="mt-4 text-xs text-white/55">Pre-approval uses a soft search and doesn't affect your credit score. Final approval is the lender's, after your full application.</p>
      </div>
    </div>
  );
}

/** Set or change the car budget: what to pay a month, deposit and term. */
function BudgetForm({ check, onDone }: { check: Check; onDone: () => void }) {
  const utils = trpc.useUtils();
  const b = check.budget;
  const [monthly, setMonthly] = useState(String(b.monthly));
  const [deposit, setDeposit] = useState(String(b.deposit));
  const [term, setTerm] = useState<Term>((TERMS as readonly number[]).includes(b.term) ? (b.term as Term) : 48);
  const save = trpc.finance.setBudget.useMutation({
    onSuccess: () => { utils.finance.myFinanceCheck.invalidate(); utils.finance.cardQuote.invalidate(); onDone(); },
    onError: e => toast.error(e.message),
  });
  const m = Number(monthly.replace(/[£,\s]/g, ""));
  const d = Number(deposit.replace(/[£,\s]/g, "")) || 0;
  const ok = Number.isFinite(m) && m >= 25 && m <= 5000 && d >= 0 && d <= 200000;
  const field = "mt-1 w-full rounded-lg bg-white px-3 py-2 text-sm text-[#12130e] focus:outline-none focus:ring-2 focus:ring-[#9bcb90]";
  return (
    <form
      onSubmit={e => { e.preventDefault(); if (ok) save.mutate({ monthly: m, deposit: d, term }); }}
      className="mt-5 rounded-xl bg-white/10 p-4 ring-1 ring-white/10"
    >
      <p className="font-semibold">{b.set ? "Change your car budget" : "Set your car budget"}</p>
      <p className="text-xs text-white/70">We'll show which cars are within it, at your own rate.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="text-sm text-white/80">I want to pay a month (£)
          <input inputMode="numeric" value={monthly} onChange={e => setMonthly(e.target.value)} className={field} />
        </label>
        <label className="text-sm text-white/80">Deposit (£)
          <input inputMode="numeric" value={deposit} onChange={e => setDeposit(e.target.value)} className={field} />
        </label>
        <div className="text-sm text-white/80">Over
          <div className="mt-1 flex gap-2">
            {TERMS.map(t => (
              <button key={t} type="button" onClick={() => setTerm(t)} aria-pressed={term === t}
                className={`rounded-full px-3 py-2 font-medium ${term === t ? "bg-[#9bcb90] text-[#12130e]" : "bg-white/10 text-white hover:bg-white/20"}`}>
                {t} months
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Button type="submit" disabled={!ok || save.isPending} className="bg-[#9bcb90] font-semibold text-[#12130e] hover:bg-[#8cc080]">
          {save.isPending ? "Saving…" : "Save budget"}
        </Button>
        {b.set && <button type="button" onClick={onDone} className="text-sm text-white/70 underline">Cancel</button>}
      </div>
    </form>
  );
}
