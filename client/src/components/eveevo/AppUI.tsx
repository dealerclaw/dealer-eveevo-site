/**
 * Building blocks in the EVEEVO app's look: brand greens (#9BCB90 / #5C927A),
 * near-black #12130E, the yellow finance heading, Rubik, gentle motion.
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import { ArrowRight, Apple, Camera } from "lucide-react";
import type { ReactNode } from "react";
import { APP_STORE_URL } from "@/lib/appLinks";
import { QuickApply } from "./MonthlyPrice";

/** Fades and lifts its children into view as they scroll onto the screen. */
export function Reveal({ children, delay = 0, y = 28, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export const SMART = [
  { letter: "S", title: "Search", text: "Search smarter with AI tools tailored to your lifestyle.", href: "/lifestyle-search" },
  { letter: "M", title: "Money", text: "Get car finance pre-approval in minutes, then apply on any car in one click. Representative example below.", href: "/finance" },
  { letter: "A", title: "Add-On Extras", text: "EV trials, loyalty rewards and premium services for your EV journey.", href: "/smart/add-on-extras" },
  { letter: "R", title: "Recharge", text: "Home charger installation and a free destination charge card.", href: "/smart/recharge" },
  { letter: "T", title: "Trusted Protection", text: "Mechanical breakdown insurance and EV insurance you can trust.", href: "/smart/trusted-protection" },
];

/** One of the app's green S-M-A-R-T circles. */
export function SmartCircle({ letter, size = 44 }: { letter: string; size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full font-medium text-white shadow-[0_6px_18px_-6px_rgba(92,146,122,.8)] ring-1 ring-white/40"
      style={{ width: size, height: size, fontSize: size * 0.46, background: "radial-gradient(circle at 35% 30%, #b9dfb0, #7fb878 55%, #5c927a)" }}
    >
      {letter}
    </span>
  );
}

/** The app's floating S-M-A-R-T bar, on the right edge of every page; tap to open the SMART panel. */
export function SmartRail() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed right-0.5 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center opacity-90 transition-opacity hover:opacity-100 md:right-3 md:opacity-100"
        aria-label="Open the SMART way to find your next EV"
      >
        {SMART.map((s, i) => (
          <motion.span key={s.letter} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.08 }} className="flex flex-col items-center">
            {i > 0 && <span className="h-1 w-1 bg-[#7fb878] md:h-2 md:w-1.5" />}
            <span className="md:hidden"><SmartCircle letter={s.letter} size={22} /></span>
            <span className="hidden md:inline"><SmartCircle letter={s.letter} size={38} /></span>
          </motion.span>
        ))}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[70]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] max-w-2xl overflow-y-auto rounded-t-3xl text-white"
            >
              <img src="/app/smart-road.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-b from-[#0f3d2a]/85 via-[#1f5a3d]/80 to-[#2f7a4f]/75" />
              <div className="relative p-6 md:p-8">
                <div className="mx-auto mb-5 h-1.5 w-14 rounded-full bg-white/70" />
                <img src="/eveevo-wordmark-green.png" alt="EVEEVO" className="h-10 w-auto" />
                <p className="mt-2 text-2xl font-medium italic">The SMART way to find your next EV</p>
                <div className="mt-6 space-y-3">
                  {SMART.map((s, i) => (
                    <motion.div key={s.letter} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }}>
                      <Link href={s.href} onClick={() => setOpen(false)} className="flex items-center gap-4 rounded-2xl bg-white/10 p-4 ring-1 ring-white/10 transition hover:bg-white/15">
                        <SmartCircle letter={s.letter} size={52} />
                        <span className="flex-1">
                          <span className="block text-xl font-semibold text-[#c3e6b9]">{s.title}</span>
                          <span className="block text-white/90">{s.text}</span>
                        </span>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#9bcb90] text-[#12130e]"><ArrowRight className="h-5 w-5" /></span>
                      </Link>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** The car finance banner: "Get car finance pre-approval in minutes", or once done, "Car finance pre-approved". */
export function FinanceBanner({ carId, compact = false }: { carId?: number; compact?: boolean }) {
  const { data: check } = trpc.finance.myFinanceCheck.useQuery(undefined, { staleTime: 60_000, retry: 0 });
  return (
    <Link
      href={check ? "/my-finance" : carId ? `/finance-check?carId=${carId}` : "/finance-check"}
      className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#9bcb90] via-[#7fb47f] to-[#5c927a] text-white shadow-[0_18px_40px_-18px_rgba(92,146,122,.9)] transition-transform hover:-translate-y-0.5 ${compact ? "p-4" : "p-5 md:p-7"}`}
    >
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
      <img src="/app/finance-car.webp" alt="" className={`${compact ? "w-24" : "w-32 md:w-44"} shrink-0 drop-shadow-xl transition-transform duration-500 group-hover:-translate-x-1 group-hover:rotate-[-2deg]`} />
      <span className="flex-1">
        <span className={`block font-semibold text-[#f6e05e] ${compact ? "text-lg" : "text-xl md:text-3xl"}`}>{check ? "✓ Car finance pre-approved" : "Get car finance pre-approval in minutes"}</span>
        <span className="block text-white/90 text-sm md:text-base">{check ? "Every car shows your monthly price: apply in one click. See My Finance." : "Do it once, then apply on any car in one click"}</span>
      </span>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/25 backdrop-blur transition-colors group-hover:bg-white/40">
        <ArrowRight className="h-5 w-5" />
      </span>
    </Link>
  );
}

/** "Download on the App Store" button. Shows "Coming soon" until the app is live. */
export function AppStoreBadge({ dark = true }: { dark?: boolean }) {
  const live = Boolean(APP_STORE_URL);
  const cls = `inline-flex items-center gap-2.5 rounded-xl px-4 py-2.5 transition-transform hover:-translate-y-0.5 ${dark ? "bg-[#12130e] text-white" : "bg-white text-[#12130e]"}`;
  const inner = (
    <>
      <Apple className="h-7 w-7" />
      <span className="text-left leading-tight">
        <span className="block text-[10px] uppercase tracking-wide opacity-80">{live ? "Download on the" : "Coming soon to the"}</span>
        <span className="block text-base font-semibold">App Store</span>
      </span>
    </>
  );
  return live ? (
    <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={cls} aria-label="Download EVEEVO on the App Store">{inner}</a>
  ) : (
    <span className={`${cls} cursor-default`} aria-label="EVEEVO is coming soon to the App Store">{inner}</span>
  );
}

const money = (v: unknown) => (v ? `£${Math.round(parseFloat(String(v))).toLocaleString()}` : "");

/** A car card in the app's style: big photo, photo count, name, green price, two buttons. */
export function viewingUrl(car: any) {
  return car.firebaseId ? `https://cars.eveevo.com/car/${encodeURIComponent(car.firebaseId)}?s=website#viewing` : `/cars/${car.id}`;
}

export function AppCarCard({ car }: { car: any }) {
  const photos = Array.isArray(car.images) ? car.images.length : car.mainImage ? 1 : 0;
  const title = [car.make, car.model].filter(Boolean).join(" ");
  const sub = [car.year, car.mileage != null ? `${Number(car.mileage).toLocaleString()} miles` : null, car.fuelType].filter(Boolean).join(" · ");
  return (
    <motion.div whileHover={{ y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 22 }} className="group h-full">
      <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(18,19,14,.45)] ring-1 ring-black/5 transition-shadow group-hover:shadow-[0_24px_50px_-20px_rgba(92,146,122,.55)]">
        <Link href={`/cars/${car.id}`} className="relative block aspect-[4/3] overflow-hidden bg-[#f2f2f0]">
          {car.mainImage ? (
            <img src={car.mainImage} alt={`${car.year ?? ""} ${title}`} loading="lazy" onError={(e) => { const t = e.currentTarget; t.onerror = null; t.src = "/app/green-car.webp"; t.className = "h-full w-full object-contain p-6 opacity-60"; }} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.06]" />
          ) : (
            <img src="/app/green-car.webp" alt="" className="h-full w-full object-contain p-6 opacity-60" />
          )}
          {photos > 0 && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-xs text-white backdrop-blur">
              <Camera className="h-3.5 w-3.5" /> 1 / {photos}
            </span>
          )}
          {car.realRange ? (
            <span className="absolute left-3 top-3 rounded-full bg-[#9bcb90] px-2.5 py-1 text-xs font-medium text-[#12130e]">⚡ {car.realRange} mi real range</span>
          ) : null}
        </Link>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold text-[#12130e]">{title}</h3>
              <p className="truncate text-sm text-[#6b6b68]">{sub}</p>
            </div>
            <span className="shrink-0 text-xl font-semibold text-[#5c927a]">{money(car.price)}</span>
          </div>
          <CardMonthly carId={car.id} />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <a href={viewingUrl(car)} className="rounded-lg bg-[#9bcb90] py-2.5 text-center text-sm font-semibold text-[#12130e] transition-colors hover:bg-[#8cc080]">Book a viewing</a>
            <Link href={`/cars/${car.id}`} className="rounded-lg bg-[#12130e] py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-black">Learn more</Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * A card's monthly price from Evolution Funding (PCP, else HP) at the buyer's rate, fetched once the
 * card scrolls into view, with Within/Over budget and, once pre-approved, one-click "Apply for finance".
 */
export function CardMonthly({ carId, compact = false }: { carId: number; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [applying, setApplying] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  const q = trpc.finance.cardQuote.useQuery({ carId }, { enabled: seen && carId > 0, staleTime: 30 * 60_000, retry: 0 });
  const { data: check } = trpc.finance.myFinanceCheck.useQuery(undefined, { enabled: seen, staleTime: 60_000, retry: 0 });
  const d = q.data;
  const sentId = check?.applied.find(x => x.carId === carId)?.applicationId;
  const text = compact ? "text-xs" : "text-sm";
  return (
    <div ref={ref} className={compact ? "min-h-[1.25rem]" : "mt-2 min-h-[1.5rem]"}>
      {d ? (
        <Link href={`/cars/${carId}#finance-calculator`} className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${text}`} title={`${d.kind.toUpperCase()} at ${d.apr.toFixed(1)}% APR, £${d.deposit.toLocaleString("en-GB")} deposit, ${d.term} months`}>
          <span className="font-semibold text-[#12130e]">£{Math.round(d.monthly).toLocaleString("en-GB")}/mo</span>
          {!compact && <span className="text-[#6b6b68]">{d.kind.toUpperCase()}{d.aprIsYours ? " at your rate" : ""}</span>}
          {d.inBudget === true && <span className="rounded-full bg-[rgba(155,203,144,.3)] px-2 py-0.5 text-xs font-medium text-[#2f5d48]">Within budget</span>}
          {d.inBudget === false && <span className="rounded-full bg-[#f4f4f2] px-2 py-0.5 text-xs text-[#6b6b68]">Over budget</span>}
        </Link>
      ) : q.isFetching ? (
        <span className="inline-block h-4 w-32 animate-pulse rounded bg-[#f0f0ee]" />
      ) : null}
      {check && d && (sentId ? (
        <Link href="/my-finance" className={`mt-2 block rounded-lg bg-[rgba(155,203,144,.25)] py-2 text-center font-semibold text-[#2f5d48] ${text}`}>✓ Applied · see status</Link>
      ) : (
        <button
          type="button"
          onClick={e => { e.preventDefault(); e.stopPropagation(); setApplying(true); }}
          className={`mt-2 block w-full rounded-lg bg-gradient-to-r from-[#9bcb90] to-[#5c927a] text-center font-semibold text-white transition-opacity hover:opacity-95 ${compact ? "py-1.5 text-xs" : "py-2.5 text-sm"}`}
        >
          Apply for finance
        </button>
      ))}
      {applying && <QuickApply carId={carId} onClose={() => setApplying(false)} />}
    </div>
  );
}

/** Representative example, as shown in the app (required wherever finance is promoted). */
export function RepresentativeExample() {
  return (
    <div className="rounded-2xl bg-[rgba(155,203,144,.14)] p-6 md:p-8">
      <h3 className="mb-2 text-xl font-semibold text-[#12130e]">Representative Example – Hire Purchase</h3>
      <p className="text-sm leading-relaxed text-[#30302e] md:text-base">
        Borrowing £14,000 at a representative APR of 10.9%, annual interest rate (fixed) 10.87%, 47 monthly payments of
        £383.00 followed by 1 payment of £393.00 (incl. estimated £10 option to purchase fee), a deposit of £0.00, total
        cost of credit is £3,404, total amount payable £17,404.
      </p>
    </div>
  );
}
