import { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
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

export default function Home() {
  const [, navigate] = useLocation();
  const [q, setQ] = useState("");
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const carX = useTransform(scrollY, [0, 500], [0, reduce ? 0 : 120]);
  const heroFade = useTransform(scrollY, [0, 400], [1, reduce ? 1 : 0.35]);

  const { data: featuredCars, isLoading } = trpc.cars.featured.useQuery();
  const { data: funniestPicks } = trpc.cars.getFunniestPicks.useQuery({ limit: 8 });

  const search = (e?: React.FormEvent) => {
    e?.preventDefault();
    navigate(q.trim() ? `/browse?search=${encodeURIComponent(q.trim())}` : "/browse");
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header />
      <SmartRail />

      <main className="flex-1">
        {/* ── Hero: the app's forest road, drifting slowly, with the green car driving in ── */}
        <section className="relative overflow-hidden">
          <div className="relative h-[560px] md:h-[640px]">
            <img src="/app/hero-road.webp" alt="" className="eveevo-kenburns absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#5c927a]/70 via-[#3f6b52]/45 to-[#12130e]/30" />
            <motion.div style={{ opacity: heroFade }} className="container relative z-10 flex h-full flex-col justify-start pt-16 md:pt-24">
              <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-lg font-medium text-white/90 md:text-xl">
                Welcome!
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
                className="mt-2 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight text-white md:text-7xl"
              >
                Smart. Easy. <span className="text-[#c3e6b9]">Electric.</span>
              </motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="mt-4 max-w-xl text-lg text-white/85">
                Find your next car, see what you can afford for free, then book a viewing or ask Rebecca. The same cars as the EVEEVO app.
              </motion.p>

              <motion.form
                onSubmit={search}
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}
                className="mt-8 flex w-full max-w-xl items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-2xl backdrop-blur"
              >
                <Search className="ml-3 h-5 w-5 shrink-0 text-[#5c927a]" />
                <input
                  value={q} onChange={(e) => setQ(e.target.value)}
                  placeholder="Make or model, e.g. Tesla Model 3"
                  className="min-w-0 flex-1 bg-transparent px-1 py-2 text-[#12130e] outline-none placeholder:text-[#9a9a96]"
                  aria-label="Search cars"
                />
                <button type="submit" className="rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-5 py-3 font-semibold text-white shadow-md transition-transform hover:scale-[1.03]">
                  Find Next Car
                </button>
              </motion.form>

              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
                {BODY_TYPES.map((b) => (
                  <Link key={b} href={`/browse?bodyType=${b}`} className="shrink-0 rounded-full border border-white/40 bg-white/10 px-3.5 py-1.5 text-sm text-white backdrop-blur transition-colors hover:bg-white/25">
                    {b}
                  </Link>
                ))}
              </motion.div>
            </motion.div>
          </div>

          {/* White curve with the green car straddling it, as in the app */}
          <div className="relative -mt-24 h-40 bg-white md:-mt-28 md:h-48" style={{ borderTopLeftRadius: "50% 60px", borderTopRightRadius: "50% 60px" }}>
            <motion.img
              src="/app/green-car.webp" alt="A green electric car"
              style={{ x: carX }}
              initial={{ opacity: 0, x: 160 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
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
