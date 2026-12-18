import { Fragment } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { Link } from "wouter";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, Smartphone, Globe, Phone, BadgeCheck, Mail, Clock, MapPin, ExternalLink } from "lucide-react";
import { TrafficLight, type Light } from "@/components/eveevo/FinanceLight";
import { AffordCard } from "@/components/eveevo/Afford";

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

type Apps = inferRouterOutputs<AppRouter>["finance"]["myApplications"]["applications"];

/** Your Finance Check at a glance: your own rate, how much you can borrow, and any pre-approval. */
function CheckSummary({ apps }: { apps: Apps }) {
  const { data: check, isLoading } = trpc.finance.myFinanceCheck.useQuery(undefined, { staleTime: 60_000, retry: 0 });
  if (isLoading) return null;
  if (!check) {
    return (
      <div className="rounded-2xl bg-[#0d1f14] p-6 text-white">
        <p className="text-lg font-semibold">See your own rate and how much you can borrow</p>
        <p className="mt-1 text-sm text-white/75">The free Finance Check takes a couple of minutes and doesn't affect your credit score.</p>
        <Button asChild className="mt-4 bg-gradient-to-r from-[#9bcb90] to-[#5c927a] text-white"><Link href="/finance-check">Free Finance Check</Link></Button>
      </div>
    );
  }
  const borrow = Math.max(0, check.maxPrice - check.budget.deposit);
  const pre = apps.find(a => a.light === "green" && a.stage >= 2 && a.borrowed);
  const date = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const until = pre ? new Date(new Date(pre.at).getTime() + 30 * 864e5) : null;
  return (
    <div className="overflow-hidden rounded-2xl bg-[#0d1f14] text-white shadow-lg">
      <div className="bg-[radial-gradient(ellipse_at_80%_0%,rgba(155,203,144,.3),transparent_60%)] p-5 sm:p-6">
        <p className="text-sm text-[#c3e6b9]">Your Finance Check{check.checkedAt ? ` · ${date(check.checkedAt)}` : ""}{check.from === "app" ? " · from the EVEEVO app" : ""}</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Your rate</p>
            <p className="text-3xl font-semibold">{check.apr != null ? `${check.apr.toFixed(1)}%` : "—"} <span className="text-base font-normal text-white/70">APR</span></p>
            <p className="text-xs text-white/60">{check.apr != null ? "Your own rate from Evolution Funding (soft search)" : "Your rate wasn't returned; prices use the typical 10.9%"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">On your budget, borrow up to</p>
            <p className="text-3xl font-semibold">{gbp(borrow)}</p>
            <p className="text-xs text-white/60">At {gbp(check.budget.monthly)} a month over {check.budget.term} months at your rate{check.budget.deposit ? `, plus your ${gbp(check.budget.deposit)} deposit: cars up to ${gbp(check.maxPrice)}` : ""}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">Pre-approved</p>
            {pre ? (
              <>
                <p className="flex items-center gap-2 text-3xl font-semibold text-[#9bcb90]"><BadgeCheck className="h-7 w-7" />{gbp(pre.borrowed)}</p>
                <p className="text-xs text-white/60">{pre.car}{until ? ` · valid until ${date(until)}` : ""}</p>
              </>
            ) : (
              <>
                <p className="text-3xl font-semibold text-white/40">—</p>
                <p className="text-xs text-white/60">Apply on a car to get pre-approved</p>
              </>
            )}
          </div>
        </div>
        <p className="mt-4 text-xs text-white/55">Change your monthly budget, deposit or term below to see what you can borrow. Final approval is the lender's, after your full application.</p>
      </div>
    </div>
  );
}


/** My Car Credit's opening hours (UK time): [open, close] in minutes after midnight. Monday–Friday, Saturday, Sunday. */
const HOURS = { weekday: [8 * 60 + 30, 18 * 60], weekend: [9 * 60, 17 * 60 + 30] } as const;

/** "Open now until 6:00pm" or "Closed now · opens 9:00am Saturday", in UK time. */
function openNow(now = new Date()): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now).map(p => [p.type, p.value]));
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const day = days.indexOf(parts.weekday);
  const mins = Number(parts.hour) * 60 + Number(parts.minute);
  const hoursOf = (d: number) => (d === 0 || d === 6 ? HOURS.weekend : HOURS.weekday);
  const time = (m: number) => { const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}:${String(mm).padStart(2, "0")}${h < 12 ? "am" : "pm"}`; };
  const [open, close] = hoursOf(day);
  if (mins >= open && mins < close) return `Open now until ${time(close)} · Mon–Fri 8:30am–6pm, Sat–Sun 9am–5:30pm`;
  const next = mins < open ? day : (day + 1) % 7;
  return `Closed now · opens ${time(hoursOf(next)[0])} ${next === day ? "today" : next === (day + 1) % 7 ? "tomorrow" : names[next]} · Mon–Fri 8:30am–6pm, Sat–Sun 9am–5:30pm`;
}

/** How to reach My Car Credit (Evolution Funding), who handle the finance applications. */
function ContactCard() {
  return (
    <div className="rounded-2xl border bg-card p-5 sm:p-6">
      <p className="text-lg font-semibold">Talk to My Car Credit</p>
      <p className="mt-1 text-sm text-muted-foreground">My Car Credit (part of Evolution Funding) handle your finance application with the lenders.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 text-sm">
          <a href="tel:+441246458810" className="flex items-center gap-2 font-semibold text-[#2f6b4f] hover:underline"><Phone className="h-4 w-4" />01246 458 810</a>
          <a href="mailto:enquiries@mycarcredit.co.uk" className="flex items-center gap-2 hover:underline"><Mail className="h-4 w-4" />enquiries@mycarcredit.co.uk</a>
          <a href="https://www.mycarcredit.co.uk/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:underline"><ExternalLink className="h-4 w-4" />mycarcredit.co.uk</a>
          <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />Evolution House, Smeckley Wood Close, Chesterfield, S41 9PZ</p>
        </div>
        <div className="text-sm">
          <p className="flex items-center gap-2 font-semibold"><Clock className="h-4 w-4" />Opening times</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Monday – Friday</dt><dd>8:30am – 6:00pm</dd>
            <dt className="text-muted-foreground">Saturday</dt><dd>9:00am – 5:30pm</dd>
            <dt className="text-muted-foreground">Sunday</dt><dd>9:00am – 5:30pm</dd>
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">{openNow().split(" · Mon")[0]}</p>
        </div>
      </div>
    </div>
  );
}

function MyFinanceBody() {
  const { isAuthenticated, loading } = useAuth();
  const { data, isLoading, refetch, isFetching } = trpc.finance.myApplications.useQuery(undefined, { enabled: isAuthenticated, retry: 0 });

  if (loading || (isAuthenticated && isLoading)) {
    return <div className="container py-24 flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }
  if (!isAuthenticated) {
    return (
      <div className="container max-w-xl py-16 text-center space-y-4">
        <h1 className="text-3xl font-bold">My finance</h1>
        <p className="text-muted-foreground">Sign in to see the cars you've applied for and where each application is.</p>
        <Button asChild><Link href="/sign-in">Sign in</Link></Button>
      </div>
    );
  }

  const apps = data?.applications ?? [];
  return (
    <div className="container max-w-4xl py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My finance</h1>
          <p className="text-muted-foreground mt-1">Cars you've applied for, here and in the EVEEVO app, with Evolution Funding's latest answer.</p>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><TrafficLight light="green" /> Approved</span>
          <span className="inline-flex items-center gap-1.5"><TrafficLight light="amber" /> In progress</span>
          <span className="inline-flex items-center gap-1.5"><TrafficLight light="red" /> Not approved</span>
        </div>
      </div>

      <CheckSummary apps={apps} />

      {apps.length === 0 ? (
        <div className="rounded-2xl border p-8 text-center space-y-3">
          <p className="font-medium">You haven't applied for finance on a car yet.</p>
          <p className="text-sm text-muted-foreground">Do the free Finance Check, then press Apply for Finance on any car: no forms again.</p>
          <div className="flex justify-center gap-3">
            <Button asChild variant="outline"><Link href="/finance-check">Free Finance Check</Link></Button>
            <Button asChild><Link href="/browse">Browse cars</Link></Button>
          </div>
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
                  {a.light !== "red" && a.stage < 4 && (
                    <a href="tel:+441246458810"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95">
                      <Phone className="h-4 w-4" /> Call My Car Credit · 01246 458810
                    </a>
                  )}
                  {a.light !== "red" && a.stage < 4 && <p className="text-xs text-muted-foreground">{openNow()}</p>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Check for updates
        </Button>
        <span className="text-xs text-muted-foreground">We ask Evolution Funding for the latest every 15 minutes while you look.</span>
      </div>

      <ContactCard />

      <AffordCard />
    </div>
  );
}
