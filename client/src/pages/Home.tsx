import { lazy, Suspense, useEffect, useState } from "react";
import { planSearch } from "@/lib/rebeccaSearch";
const EvCity = lazy(() => import("@/components/eveevo/EvCity"));
import { Link, useLocation } from "wouter";
import { AnimatePresence, motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { ArrowRight, Search, Sparkles, ShieldCheck, Zap, MessageCircle, Fuel } from "lucide-react";
import { trpc } from "@/lib/trpc";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  Reveal, SMART, SmartCircle, SmartRail, FinanceBanner, AppStoreBadge, AppCarCard, RepresentativeExample,
} from "@/components/eveevo/AppUI";

const BODY_TYPES = ["SUV", "Hatchback", "Saloon", "Estate", "Coupe", "MPV"];

function RebeccaPickCard({ car }: { car: any }) {
  let hook = "";
  try { hook = JSON.parse(car.rebeccaReview)?.openingHook || ""; } catch { /* ignore */ }
  const teaser = hook ? (hook.split(/\. /)[0] + ".").replace(/^"|"$/g, "") : "";
  return (
    <Link href={`/cars/${car.id}`} className="group block w-72 shrink-0 overflow-hidden rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(18,19,14,.45)] ring-1 ring-black/5 transition-transform hover:-translate-y-1">
      {car.mainImage && <img src={car.mainImage} alt="" loading="lazy" className="h-40 w-full object-cover transition-transform duration-700 group-hover:scale-105" />}
      <div className="p-4">
        <p className="font-semibold text-[#12130e]">{car.year} {car.make} {car.model}</p>
        {teaser && <p className="mt-1 line-clamp-3 text-sm italic text-[#5c927a]">&ldquo;{teaser}&rdquo;</p>}
      </div>
    </Link>
  );
}

function CityPoster() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="h-40 w-40 animate-pulse rounded-full bg-[#9bcb90]/20 blur-2xl" />
    </div>
  );
}

const EXAMPLES = [
  "Family SUV under £30k with 250 miles range",
  "Tesla under £25,000",
  "Small hatchback for the school run",
  "Hybrid estate for a dog",
  "Long range for motorway trips",
];

/** The hero's AI box: plain English in, the right cars out. */
type AiResult = { reply: string; lookFor: string[]; models: { make: string; model: string; href: string }[]; cars: { id: number; make: string; model: string; year: number | null; price: string | number | null; mileage: number | null; realRange: number | null; imageUrl: string | null }[]; href: string };

function RebeccaAsk() {
  const [, navigate] = useLocation();
  const [q, setQ] = useState("");
  const [ex, setEx] = useState(0);
  const [result, setResult] = useState<AiResult | null>(null);
  const ask = trpc.rebecca.searchPlan.useMutation();
  useEffect(() => { const t = setInterval(() => setEx((i) => (i + 1) % EXAMPLES.length), 3200); return () => clearInterval(t); }, []);
  const plan = q.trim() && !ask.isPending && !result ? planSearch(q) : null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = (q || EXAMPLES[ex]).trim();
    if (!q) setQ(text);
    setResult(null);
    try {
      const r = await ask.mutateAsync({ query: text });
      if (r.ok) { setResult(r); return; }
    } catch { /* fall back below */ }
    navigate(planSearch(text).href); // AI unavailable: use the quick search
  };
  const gbp = (v: unknown) => (v == null || v === "" ? "" : `£${Number(v).toLocaleString("en-GB", { maximumFractionDigits: 0 })}`);
  return (
    <form onSubmit={submit} className="w-full max-w-xl">
      <div className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-[0_20px_60px_-20px_rgba(155,203,144,.6)] ring-1 ring-white/20">
        <img src="/app/rebecca-avatar.webp" alt="Rebecca" className="ml-1 h-11 w-11 shrink-0 rounded-full bg-[#4fc0b4] object-cover ring-2 ring-[#4fc0b4]/40" />
        <input
          value={q} onChange={(e) => { setQ(e.target.value); setResult(null); }} aria-label="Tell Rebecca what car you need"
          placeholder={EXAMPLES[ex]}
          className="min-w-0 flex-1 bg-transparent px-1 py-2 text-[#12130e] outline-none placeholder:text-[#9a9a96]"
        />
        <button type="submit" disabled={ask.isPending} className="shrink-0 rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-4 py-3 font-semibold text-white shadow-md transition-transform hover:scale-[1.03] disabled:opacity-70 md:px-5">
          <span className="hidden sm:inline">{ask.isPending ? "Thinking…" : "Ask Rebecca"}</span><Search className="h-5 w-5 sm:hidden" />
        </button>
      </div>
      <div className="mt-2 min-h-7 text-sm text-white/75">
        {plan && <span>Rebecca will look for: {plan.summary.map((t) => <span key={t} className="ml-1 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[#c3e6b9]">{t}</span>)}</span>}
        {ask.isPending && (
          <span className="inline-flex items-center gap-2 text-[#c3e6b9]">
            <span className="flex gap-1">{[0, 1, 2].map((i) => <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-[#9bcb90]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }} />)}</span>
            Rebecca is thinking about what suits you…
          </span>
        )}
      </div>
      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 rounded-2xl bg-white/95 p-4 text-[#12130e] shadow-2xl ring-1 ring-white/30 backdrop-blur">
            <p className="flex items-start gap-3 text-[15px] leading-relaxed"><img src="/app/rebecca-avatar.webp" alt="Rebecca" className="h-9 w-9 shrink-0 rounded-full bg-[#4fc0b4] object-cover" />{result.reply}</p>
            {result.lookFor.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">{result.lookFor.map((t) => <span key={t} className="rounded-full bg-[#9bcb90]/20 px-2.5 py-1 text-xs font-medium text-[#3d6b55]">{t}</span>)}</div>
            )}
            {result.cars.length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {result.cars.slice(0, 3).map((c) => (
                  <Link key={c.id} href={`/cars/${c.id}`} className="group overflow-hidden rounded-xl bg-white ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg">
                    <img src={c.imageUrl || "/app/green-car.webp"} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/app/green-car.webp"; }} alt={`${c.make} ${c.model}`} className="h-20 w-full object-cover" />
                    <span className="block px-2 pt-1.5 text-xs font-semibold leading-tight">{c.year ? `${c.year} ` : ""}{c.make} {c.model}</span>
                    <span className="block px-2 pb-2 text-xs text-[#5c927a]">{gbp(c.price)}{c.realRange ? ` · ${c.realRange} mi` : ""}</span>
                  </Link>
                ))}
              </div>
            ) : result.models.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">{result.models.map((m) => <Link key={m.href} href={m.href} className="rounded-lg bg-[#12130e] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#30302e]">{m.make} {m.model}</Link>)}</div>
            )}
            <Link href={result.href} className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-4 py-2 text-sm font-semibold text-white">See all matching cars →</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

const MCP_URL = "https://dealerclaw.eveevo.co.uk/mcp";

/** EVEEVO's ChatGPT app: how to add it, with a live-looking example chat. */
function ChatGptSection() {
  const [copied, setCopied] = useState(false);
  const copy = async () => { await navigator.clipboard.writeText(MCP_URL); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const steps = [
    { t: "Turn on developer mode", d: "In ChatGPT, open Settings → Apps & Connectors → Advanced settings and switch on Developer mode." },
    { t: "Add EVEEVO", d: "Choose Create, name it EVEEVO and paste the address below. No sign-in needed." },
    { t: "Ask for a car", d: "In any chat, pick EVEEVO from the + menu and ask, for example “electric family SUV under £20k”." },
  ];
  return (
    <section id="chatgpt" className="relative scroll-mt-20 overflow-hidden bg-[#12130e] py-20 text-white">
      <div className="pointer-events-none absolute -right-40 top-0 h-[500px] w-[500px] rounded-full bg-[#4fc0b4]/15 blur-3xl" />
      <div className="pointer-events-none absolute -left-40 bottom-0 h-[400px] w-[400px] rounded-full bg-[#9bcb90]/15 blur-3xl" />
      <div className="container relative grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-[#c3e6b9] ring-1 ring-white/15"><Sparkles className="h-4 w-4" /> New</p>
          <h2 className="mt-4 text-4xl font-semibold leading-tight md:text-5xl">EVEEVO is in <span className="text-[#9bcb90]">ChatGPT</span></h2>
          <p className="mt-4 max-w-lg text-lg text-white/75">Add EVEEVO to your ChatGPT and ask for a car in your own words. It searches live stock from UK dealers and shows the cars right in the chat, with photos and prices.</p>
          <ol className="mt-8 space-y-4">
            {steps.map((st, i) => (
              <li key={st.t} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#9bcb90] to-[#5c927a] font-semibold">{i + 1}</span>
                <span><span className="block font-semibold">{st.t}</span><span className="block text-white/70">{st.d}</span></span>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex max-w-lg items-center gap-2 rounded-2xl bg-white/10 p-2 ring-1 ring-white/15">
            <code className="min-w-0 flex-1 truncate px-3 font-mono text-sm text-[#c3e6b9]">{MCP_URL}</code>
            <button onClick={copy} className="shrink-0 rounded-xl bg-[#9bcb90] px-4 py-2.5 font-semibold text-[#12130e] transition hover:bg-[#c3e6b9]">{copied ? "Copied!" : "Copy address"}</button>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="relative mx-auto w-full max-w-md rounded-3xl bg-[#1d1e1a] p-5 shadow-2xl ring-1 ring-white/10">
            <p className="mb-4 text-xs uppercase tracking-widest text-white/40">Example</p>
            <div className="space-y-4">
              <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="ml-auto w-fit max-w-[85%] rounded-2xl bg-[#2f302b] px-4 py-2.5">
                Find me an electric family SUV under £20k
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.6 }} className="flex items-center gap-2 text-sm text-white/60">
                <img src="/eveevo-logo.png" alt="" className="h-6 w-6 rounded" /> EVEEVO found 10 cars
              </motion.div>
              <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 1.1 }} className="flex gap-3 overflow-hidden">
                {[{ t: "Audi Q4 e-tron", p: "£14,600", c: "#9bcb90" }, { t: "Skoda Enyaq", p: "£14,900", c: "#4fc0b4" }, { t: "BMW iX3", p: "£18,200", c: "#feac5e" }].map((c, i) => (
                  <motion.div key={c.t} initial={{ x: 40, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 1.2 + i * 0.15 }} className="w-36 shrink-0 overflow-hidden rounded-xl bg-white text-[#12130e]">
                    <div className="flex aspect-[4/3] items-center justify-center" style={{ background: `linear-gradient(135deg, ${c.c}55, ${c.c})` }}>
                      <img src="/app/green-car.webp" alt="" className="w-28" />
                    </div>
                    <div className="p-2"><p className="text-sm font-semibold">{c.t}</p><p className="text-sm text-[#5c927a]">{c.p}</p></div>
                  </motion.div>
                ))}
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 1.8 }} className="max-w-[90%] text-white/85">
                Here are electric SUVs under £20k. The Audi Q4 e-tron and Skoda Enyaq are roomy family picks. Want me to compare running costs?
              </motion.div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function Home() {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const carX = useTransform(scrollY, [500, 1200], [0, reduce ? 0 : 120]);
  const heroFade = useTransform(scrollY, [600, 1000], [1, reduce ? 1 : 0.35]);

  const { data: featuredCars, isLoading } = trpc.cars.featured.useQuery();
  const { data: funniestPicks } = trpc.cars.getFunniestPicks.useQuery({ limit: 8 });


  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header />
      <SmartRail />

      <main className="flex-1">
        {/* ── Hero: EVEEVO City in 3D. Every building is a feature; click one to go there. ── */}
        <section className="relative overflow-hidden bg-[#0d1f14] text-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_40%,rgba(155,203,144,.25),transparent_60%)]" />
          <div className="relative grid grid-cols-1 lg:min-h-[720px] lg:grid-cols-[minmax(0,520px)_1fr]">
            <div className="relative z-10 px-5 pb-6 pt-12 md:px-10 lg:py-24 lg:pl-[max(2.5rem,calc((100vw-1280px)/2+1rem))]">
              <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-[#c3e6b9] ring-1 ring-white/15 backdrop-blur">
                <Sparkles className="h-4 w-4" /> Welcome to EVEEVO City
              </motion.p>
              <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
                className="mt-4 text-5xl font-semibold leading-[1.02] tracking-tight md:text-7xl">
                Smart. Easy. <span className="bg-gradient-to-r from-[#c3e6b9] via-[#9bcb90] to-[#4fc0b4] bg-clip-text text-transparent">Electric.</span>
              </motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-4 max-w-md text-lg text-white/80">
                Tell Rebecca, your AI car guide, what you need. Or ride along with the EVEEVO electric race car: every building it passes is part of EVEEVO.
              </motion.p>
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="mt-7">
                <RebeccaAsk />
              </motion.div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
                {BODY_TYPES.map((b) => (
                  <Link key={b} href={`/browse?bodyType=${b}`} className="shrink-0 rounded-full border border-white/25 bg-white/5 px-3.5 py-1.5 text-sm text-white/90 backdrop-blur transition-colors hover:bg-white/15">{b}</Link>
                ))}
              </motion.div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <AppStoreBadge dark={false} />
                <a href="#chatgpt" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold ring-1 ring-white/15 transition hover:bg-white/20">
                  <MessageCircle className="h-4 w-4" /> Also in ChatGPT
                </a>
              </div>
            </div>
            <div className="relative h-[420px] md:h-[520px] lg:absolute lg:inset-0 lg:left-[34%] lg:h-auto">
              <Suspense fallback={<CityPoster />}>
                <EvCity className="absolute inset-0" />
              </Suspense>
              <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 bg-gradient-to-r from-[#0d1f14] to-transparent lg:block" />
              <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/40 px-4 py-1.5 text-xs text-white/80 backdrop-blur">
                Tap “Now passing”, or choose Explore and tap any building
              </p>
            </div>
          </div>
        </section>

        {/* ── The app's forest road, drifting, with the green car driving in ── */}
        <section className="relative overflow-hidden">
          <div className="relative h-[540px] md:h-[480px]">
            <img src="/app/hero-road.webp" alt="" className="eveevo-kenburns absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#12130e]/40 via-[#3f6b52]/40 to-[#5c927a]/30" />
            <motion.div style={{ opacity: heroFade }} className="container relative z-10 flex h-full flex-col justify-start pt-14 md:pt-20">
              <Reveal>
                <p className="text-lg font-medium text-white/90 md:text-xl">Welcome!</p>
                <h2 className="mt-2 max-w-2xl text-4xl font-semibold leading-tight text-white md:text-6xl">The same journey as the EVEEVO app</h2>
                <p className="mt-3 max-w-xl text-lg text-white/85">Find your next car, see what you can afford for free, then book a viewing or ask Rebecca.</p>
              </Reveal>
            </motion.div>
          </div>
          <div className="relative -mt-24 h-40 bg-white md:-mt-28 md:h-48" style={{ borderTopLeftRadius: "50% 60px", borderTopRightRadius: "50% 60px" }}>
            <motion.img
              src="/app/green-car.webp" alt="A green electric car"
              style={{ x: carX }}
              initial={{ opacity: 0, x: 160 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              className="eveevo-float absolute -top-36 right-[4%] w-[78%] max-w-[640px] drop-shadow-[0_30px_25px_rgba(0,0,0,.25)] md:-top-52 md:w-[46%]"
            />
          </div>
        </section>

        {/* ── Free Finance Check banner + trust points ── */}
        <section className="container -mt-6 pb-12">
          <Reveal><FinanceBanner /></Reveal>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { icon: Zap, t: "14,000+ cars", d: "Electric, hybrid, petrol and diesel" },
              { icon: ShieldCheck, t: "Free for buyers", d: "The car stays on sale until you buy" },
              { icon: Sparkles, t: "Rebecca, your AI guide", d: "Honest answers about every car" },
            ].map(({ icon: Icon, t, d }, i) => (
              <Reveal key={t} delay={i * 0.08}>
                <div className="flex items-center gap-3 rounded-2xl bg-[#fafafa] p-4 ring-1 ring-black/5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[rgba(155,203,144,.25)] text-[#5c927a]"><Icon className="h-5 w-5" /></span>
                  <span><span className="block font-semibold text-[#12130e]">{t}</span><span className="block text-sm text-[#6b6b68]">{d}</span></span>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── Featured cars, app-style cards ── */}
        <section className="bg-[#fafafa] py-16">
          <div className="container">
            <Reveal className="mb-8 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-semibold text-[#12130e] md:text-4xl">Find your next car</h2>
                <p className="mt-1 text-[#6b6b68]">Hand-picked from today's listings</p>
              </div>
              <Link href="/browse" className="hidden items-center gap-1 font-semibold text-[#5c927a] hover:underline sm:inline-flex">View all cars <ArrowRight className="h-4 w-4" /></Link>
            </Reveal>
            {isLoading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-[360px] animate-pulse rounded-2xl bg-white" />)}
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {(featuredCars ?? []).slice(0, 6).map((car: any, i: number) => (
                  <Reveal key={car.id} delay={(i % 3) * 0.08}><AppCarCard car={car} /></Reveal>
                ))}
              </div>
            )}
            <div className="mt-8 text-center sm:hidden">
              <Link href="/browse" className="inline-flex items-center gap-1 font-semibold text-[#5c927a]">View all cars <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </section>

        {/* ── SMART: the app's five pillars over the green road photo ── */}
        <section className="relative overflow-hidden py-20 text-white">
          <img src="/app/smart-road.webp" alt="" className="eveevo-kenburns absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-br from-[#0f3d2a]/90 via-[#1f5a3d]/80 to-[#5c927a]/70" />
          <div className="container relative">
            <Reveal>
              <img src="/eveevo-wordmark-green.png" alt="EVEEVO" className="h-10 w-auto md:h-12" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} />
              <h2 className="mt-3 text-3xl font-medium italic md:text-4xl">The SMART way to find your next EV</h2>
            </Reveal>
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              {SMART.map((s, i) => (
                <Reveal key={s.letter} delay={i * 0.08}>
                  <Link href={s.href} className="group flex h-full flex-col rounded-2xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-md transition-all hover:-translate-y-1 hover:bg-white/15">
                    <SmartCircle letter={s.letter} size={52} />
                    <h3 className="mt-4 text-xl font-semibold text-[#c3e6b9]">{s.title}</h3>
                    <p className="mt-1 flex-1 text-sm text-white/85">{s.text}</p>
                    <span className="mt-4 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#9bcb90] text-[#12130e] transition-transform group-hover:translate-x-1"><ArrowRight className="h-4 w-4" /></span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── Rebecca ── */}
        <section className="py-20">
          <div className="container grid items-center gap-10 md:grid-cols-2">
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4fc0b4] to-[#2a9d8f] shadow-[0_30px_60px_-30px_rgba(42,157,143,.8)]">
                <img src="/app/rebecca-driver.webp" alt="Rebecca, EVEEVO's AI car guide" className="w-full" />
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: 0.3 }}
                  className="absolute right-4 top-4 max-w-[55%] rounded-2xl bg-[#9bcb90]/90 p-4 text-white backdrop-blur"
                >
                  <p className="text-lg font-semibold">Hi there!</p>
                  <p className="text-sm">Here are the key features I've gathered for you about this car.</p>
                </motion.div>
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <span className="inline-flex items-center gap-2 rounded-full bg-[rgba(155,203,144,.2)] px-3 py-1 text-sm font-medium text-[#5c927a]"><MessageCircle className="h-4 w-4" /> Rebecca's View</span>
              <h2 className="mt-4 text-3xl font-semibold text-[#12130e] md:text-4xl">Your personal lifestyle assessment</h2>
              <p className="mt-4 text-lg text-[#30302e]">
                Rebecca reads every listing and tells you, in plain English, what a car is really like: real range, running costs,
                space, and whether it suits the way you live. Ask her anything on any car page.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Performance Ready", "Long Range Explorer", "Spacious Interior", "Luxury Feel"].map((t) => (
                  <span key={t} className="rounded-full bg-[#fafafa] px-3 py-1.5 text-sm text-[#5c927a] ring-1 ring-black/5">{t}</span>
                ))}
              </div>
              <Link href="/lifestyle-search" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#12130e] px-6 py-3.5 font-semibold text-white transition-transform hover:-translate-y-0.5">
                Try My LifeStyle search <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>
        </section>

        {/* ── Rebecca's picks: a gently scrolling strip ── */}
        {funniestPicks && funniestPicks.length > 3 && (
          <section className="overflow-hidden bg-[#fafafa] py-14">
            <div className="container mb-6"><h2 className="text-2xl font-semibold text-[#12130e]">Rebecca's favourite picks</h2></div>
            <div className="eveevo-marquee flex w-max gap-5 px-5 hover:[animation-play-state:paused]">
              {[...funniestPicks, ...funniestPicks].map((car: any, i: number) => <RebeccaPickCard key={`${car.id}-${i}`} car={car} />)}
            </div>
          </section>
        )}

        {/* ── Petrol & Diesel ── */}
        <section className="py-16">
          <div className="container">
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl bg-[#12130e] p-8 text-white md:p-12">
                <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#9bcb90]/25 blur-3xl" />
                <div className="relative grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold"><Fuel className="h-3.5 w-3.5" /> Petrol &amp; Diesel</span>
                    <h2 className="mt-4 text-3xl font-semibold md:text-4xl">Not ready to switch to electric yet?</h2>
                    <p className="mt-3 text-white/75">Practical petrol, diesel and hybrid cars from trusted dealers, with the same free finance check and viewing booking.</p>
                  </div>
                  <div className="flex flex-wrap gap-3 md:justify-end">
                    <Link href="/dealerclaw-cars" className="rounded-xl bg-[#9bcb90] px-6 py-3.5 font-semibold text-[#12130e] transition-transform hover:-translate-y-0.5">View petrol &amp; diesel cars</Link>
                    <Link href="/compare" className="rounded-xl border border-white/30 px-6 py-3.5 font-semibold transition-colors hover:bg-white/10">Compare running costs</Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── EVEEVO in ChatGPT ── */}
        <ChatGptSection />

        {/* ── Get the app ── */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#9bcb90] via-[#7fb47f] to-[#5c927a] py-16">
          <div className="container grid items-center gap-8 md:grid-cols-2">
            <Reveal>
              <h2 className="text-3xl font-semibold text-white md:text-4xl">EVEEVO in your pocket</h2>
              <p className="mt-3 max-w-md text-lg text-white/90">Save cars, get alerts and chat with Rebecca wherever you are. Same cars, same journey, on your phone.</p>
              <div className="mt-6"><AppStoreBadge /></div>
            </Reveal>
            <Reveal delay={0.15}>
              <img src="/app/green-car.webp" alt="" className="eveevo-float mx-auto w-full max-w-md drop-shadow-[0_30px_25px_rgba(0,0,0,.25)]" />
            </Reveal>
          </div>
        </section>

        {/* ── Representative example (required where finance is promoted) ── */}
        <section className="container py-12"><RepresentativeExample /></section>
      </main>

      <Footer />
    </div>
  );
}
