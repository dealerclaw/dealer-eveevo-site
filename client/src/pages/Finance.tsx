import { Fragment, type ReactNode } from "react";
import { Link } from "wouter";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Check, Phone, ShieldCheck, MousePointerClick, Radar, ArrowRight, ArrowDown } from "lucide-react";
import { TrafficLight } from "@/components/eveevo/FinanceLight";
import { AffordCard } from "@/components/eveevo/Afford";
import { CheckSummary, ContactCard, openNow, gbp, MCC_PHONE, MCC_TEL } from "@/components/eveevo/FinanceBits";

/**
 * Finance first: get your budget, see your own rate and what you can borrow, shop cars you can
 * afford, apply in one tap, then finish with My Car Credit. Each step shows where the buyer is.
 * Step 5 is a phone call today; when Evolution switch on online signing it becomes a button here.
 */
const STEPS = [
  { title: "Get your budget", short: "Get your budget" },
  { title: "Your rate and what you can borrow", short: "Your rate & what you can borrow" },
  { title: "Shop cars in your budget", short: "Shop cars you can afford" },
  { title: "Apply in one tap", short: "Apply in one tap" },
  { title: "Finish your application", short: "Finish your application" },
] as const;

const btn = "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition hover:opacity-95";
const primary = `${btn} bg-gradient-to-r from-[#9bcb90] to-[#5c927a] text-white shadow-sm`;
const light = `${btn} bg-[#9bcb90] text-[#12130e]`;

export default function Finance() {
  const { isAuthenticated } = useAuth();
  const { data: check, isLoading: checkLoading } = trpc.finance.myFinanceCheck.useQuery(undefined, { staleTime: 60_000, retry: 0 });
  const { data: mine, isLoading: appsLoading } = trpc.finance.myApplications.useQuery(undefined, { enabled: isAuthenticated, staleTime: 60_000, retry: 0 });
  /** Wait for both before saying which step they're on. */
  const loading = checkLoading || (isAuthenticated && appsLoading);
  const apps = mine?.applications ?? [];
  const pre = apps.find(a => a.light === "green" && a.stage >= 2);
  const waiting = apps.find(a => a.light === "amber");

  /** 1–5: the step the buyer is on now. */
  const current = !check ? 1 : pre ? 5 : waiting ? 4 : 3;
  const done = (i: number) => i < current || (i === 4 && current === 5 && apps.length > 0);
  const maxPrice = check?.maxPrice ?? 0;

  const heroAction =
    current === 1 ? <Link href="/finance-check?next=finance" className={light}>Get my budget</Link>
    : current === 3 ? <Link href={`/browse?maxPrice=${maxPrice}`} className={light}>Shop cars up to {gbp(maxPrice)}</Link>
    : current === 4 ? <Link href="/my-finance" className={light}>See my application</Link>
    : <a href={MCC_TEL} className={light}><Phone className="h-4 w-4" />Call My Car Credit</a>;

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f7f4]">
      <Header />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#0d1f14] text-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_0%,rgba(155,203,144,.35),transparent_60%)]" />
          <div className="container relative py-12 sm:py-16">
            <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#c3e6b9]">EVEEVO Finance</span>
            <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-tight sm:text-5xl">Know what you can borrow. <span className="text-[#9bcb90]">Then shop.</span></h1>
            <p className="mt-4 max-w-2xl text-lg text-white/75">
              Get your budget with a soft search, see your own rate, shop only cars you can afford, and apply in one tap.
              Your finance is arranged by My Car Credit, part of Evolution Funding.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {!loading && heroAction}
              {current === 1 && !isAuthenticated && (
                <Link href="/sign-in" className="text-sm text-white/75 underline-offset-4 hover:underline">Done it already? Sign in</Link>
              )}
            </div>
            <div className="mt-10">
              <p className="text-sm font-semibold uppercase tracking-wide text-[#c3e6b9]">Your finance in 5 steps</p>
              <p className="mt-1 text-white/75">
                {loading ? "\u00a0" : <>You're on <span className="font-semibold text-white">step {current} of 5: {STEPS[current - 1].title.toLowerCase()}</span>.</>}
              </p>
              <ol className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-stretch sm:gap-0" aria-label="Your finance in 5 steps">
                {STEPS.map((s, i) => {
                  const n = i + 1;
                  const state = loading ? "next" : done(n) ? "done" : n === current ? "now" : "next";
                  return (
                    <Fragment key={s.short}>
                      {i > 0 && (
                        <li aria-hidden className={`flex items-center justify-center sm:px-1.5 ${done(n - 1) ? "text-[#9bcb90]" : "text-white/35"}`}>
                          <ArrowDown className="h-4 w-4 sm:hidden" />
                          <ArrowRight className="hidden h-5 w-5 sm:block" />
                        </li>
                      )}
                      <li aria-current={state === "now" ? "step" : undefined} className="sm:flex-1">
                        <a href={`#step-${n}`}
                          className={`flex h-full items-center gap-3 rounded-xl px-3 py-2.5 transition sm:flex-col sm:items-start sm:gap-2 sm:p-3 ${state === "now" ? "bg-[#9bcb90] text-[#12130e] shadow-lg ring-2 ring-[#c3e6b9]" : state === "done" ? "bg-white/15 text-white hover:bg-white/20" : "bg-white/5 text-white/55 hover:bg-white/10"}`}>
                          <span className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-base font-bold ${state === "now" ? "bg-[#12130e] text-[#9bcb90]" : state === "done" ? "bg-[#5c927a] text-white" : "bg-white/10"}`}>
                            {n}
                            {state === "done" && (
                              <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-[#9bcb90] text-[#12130e]"><Check className="h-3 w-3" strokeWidth={3} /></span>
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className={`block text-[11px] font-semibold uppercase tracking-wide ${state === "now" ? "text-[#12130e]/70" : "opacity-70"}`}>
                              Step {n}{state === "done" ? " · done" : state === "now" ? " · you're here" : ""}
                            </span>
                            <span className="block text-sm font-semibold leading-snug">{s.short}</span>
                          </span>
                        </a>
                      </li>
                    </Fragment>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>

        <div className="container relative z-10 -mt-6 space-y-4 pb-12">
          <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-3">
            <Promise icon={<ShieldCheck className="h-5 w-5" />} title="Soft search only" text="Getting your budget doesn't affect your credit score." />
            <Promise icon={<MousePointerClick className="h-5 w-5" />} title="One tap to apply" text="Your saved details go with every application: no forms again." />
            <Promise icon={<Radar className="h-5 w-5" />} title="Follow it online" text="See each step from pre-approved to money lent, here and in the app." />
          </div>

          <Step n={1} current={current} done={done(1)} title={STEPS[0].title}>
            {check ? (
              <p className="text-sm text-muted-foreground">
                Done{check.checkedAt ? ` on ${new Date(check.checkedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : ""}{check.from === "app" ? " in the EVEEVO app" : ""}.{" "}
                <Link href="/finance-check?next=finance" className="underline underline-offset-4">Check again</Link> if your details have changed.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  A few details about you, your home and your income. Evolution Funding run a soft search, which only you can see, and tell you your rate and what you can borrow.
                </p>
                <Link href="/finance-check?next=finance" className={`${primary} mt-3`}>Get my budget</Link>
              </>
            )}
          </Step>

          <Step n={2} current={current} done={done(2)} title={STEPS[1].title}>
            {check ? <CheckSummary apps={apps} /> : <p className="text-sm text-muted-foreground">Your own APR, how much you can borrow on your monthly budget, and any pre-approval, all in one place.</p>}
          </Step>

          <Step n={3} current={current} done={done(3)} title={STEPS[2].title}>
            {check ? (
              <>
                <p className="mb-3 text-sm text-muted-foreground">Every car shows its monthly price at your own rate. Change your budget here to see more or fewer cars.</p>
                <AffordCard />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Once you know your budget, you'll only see cars you can afford, each priced at your own rate.</p>
            )}
          </Step>

          <Step n={4} current={current} done={done(4)} title={STEPS[3].title}>
            {apps.length ? (
              <ul className="space-y-2">
                {apps.slice(0, 3).map(a => (
                  <li key={a.applicationId} className="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3 text-sm">
                    <TrafficLight light={a.light} />
                    <span className="font-medium">{a.car}</span>
                    <span className="text-muted-foreground">{a.label}{a.borrowed ? ` · ${gbp(a.borrowed)}` : ""}</span>
                  </li>
                ))}
                <li><Link href="/my-finance" className="text-sm font-semibold text-[#2f6b4f] underline-offset-4 hover:underline">See everything in My finance →</Link></li>
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                On any car you like, tap <strong>Apply</strong>. We send your saved details to Evolution Funding, and their answer shows here and in My finance.
              </p>
            )}
          </Step>

          <Step n={5} current={current} done={false} title={STEPS[4].title}>
            {pre ? (
              <>
                <p className="text-sm text-muted-foreground">
                  You're pre-approved for the {pre.car}{pre.borrowed ? ` (${gbp(pre.borrowed)})` : ""}. To finish, call My Car Credit: they confirm your details and send your full application to the lender, who may do a hard search before the money is lent.
                </p>
                <a href={MCC_TEL} className={`${primary} mt-3`}><Phone className="h-4 w-4" />Call My Car Credit · {MCC_PHONE}</a>
                <p className="mt-2 text-xs text-muted-foreground">{openNow()}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Once you're pre-approved, My Car Credit confirm your details and send your full application to the lender. Then the lender pays the dealer and you collect your car.
              </p>
            )}
          </Step>

          <ContactCard />

          <section className="rounded-2xl bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Questions</h2>
            <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
              <Faq q="Will getting my budget affect my credit score?" a="No. It's a soft search, which only you can see. A hard search only happens at the final stage, when the lender checks your full application." />
              <Faq q="What does pre-approved mean?" a="Evolution Funding have looked at your details and a soft search and expect a lender to say yes. It lasts 30 days and isn't a final decision: the lender makes that after your full application." />
              <Faq q="HP or PCP?" a="With HP (hire purchase) you own the car after the last payment. With PCP the monthly payments are lower, and at the end you can pay a final amount to keep the car, hand it back, or trade it in." />
              <Faq q="Who arranges the finance?" a="My Car Credit, part of Evolution Funding, a credit broker that works with a panel of lenders. EVEEVO introduces you to them." />
            </dl>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

function Promise({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-[#5c927a]">{icon}</span>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

function Step({ n, current, done, title, children }: { n: number; current: number; done: boolean; title: string; children: ReactNode }) {
  const now = n === current;
  return (
    <section id={`step-${n}`} aria-current={now ? "step" : undefined}
      className={`scroll-mt-24 rounded-2xl border bg-white p-5 sm:p-6 ${now ? "border-[#5c927a] shadow-md ring-1 ring-[#9bcb90]/60" : ""}`}>
      <div className="mb-3 flex items-center gap-3">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${done ? "bg-[#5c927a] text-white" : now ? "bg-[#9bcb90] text-[#12130e]" : "bg-muted text-muted-foreground"}`}>
          {done ? <Check className="h-4 w-4" /> : n}
        </span>
        <h2 className={`text-lg font-semibold ${!done && !now ? "text-muted-foreground" : ""}`}><span className="text-muted-foreground">Step {n}:</span> {title}</h2>
        {now && <span className="ml-auto rounded-full bg-[#9bcb90]/25 px-2.5 py-0.5 text-xs font-semibold text-[#2f6b4f]">You're here</span>}
      </div>
      {children}
    </section>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <div>
      <dt className="font-semibold">{q}</dt>
      <dd className="mt-1 text-muted-foreground">{a}</dd>
    </div>
  );
}
