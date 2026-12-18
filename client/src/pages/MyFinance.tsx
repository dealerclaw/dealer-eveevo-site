import { Fragment } from "react";
import { Link } from "wouter";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, Smartphone, Globe, Phone } from "lucide-react";
import { CheckSummary, ContactCard, openNow } from "@/components/eveevo/FinanceBits";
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
