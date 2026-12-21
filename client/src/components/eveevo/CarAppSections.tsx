/**
 * The EVEEVO app's car page, for the web. Same data sources as the app:
 *  - the car's Firestore `carAds` document (location, owners, engine, features…)
 *  - the EV reference record in the Realtime Database at
 *    evDatabase/carDetails/{Vehicle_ID} (range breakdown, efficiency, charging,
 *    Rebecca's review, specification text, top buying questions)
 * Same wording, formulas, bar colours and scales as the Flutter screens
 * (car_details_screen, real_range_screen, fuel_cost_per_mile_screen,
 * rebecca_review_screen).
 */
import { useEffect, useState, type ReactNode } from "react";
import { ASSISTANT as A } from "@/lib/assistant";
import { doc, getDoc } from "firebase/firestore";
import { motion } from "framer-motion";
import {
  MapPin, Calendar, Users, Gauge, Fuel, Cog, Car as CarIcon, BatteryCharging, Zap, Home, PlugZap,
  Route, PoundSterling, ChevronDown, Phone, MessageCircle, ArrowRight, Star,
} from "lucide-react";
import { db as firestore } from "@/lib/firebase";

const RTDB = "https://eveevo-af2fa-default-rtdb.europe-west1.firebasedatabase.app";

/** The car's document in the app's `carAds` collection. */
export function useAppCar(firebaseId?: string | null) {
  const [data, setData] = useState<Record<string, any> | null>(null);
  useEffect(() => {
    if (!firebaseId) return;
    let live = true;
    getDoc(doc(firestore, "carAds", firebaseId)).then((s) => live && s.exists() && setData(s.data())).catch(() => {});
    return () => { live = false; };
  }, [firebaseId]);
  return data;
}

/** The EV reference record the app reads for range, efficiency and Rebecca's review. */
export function useEvReference(vehicleId?: number | string | null) {
  const [data, setData] = useState<Record<string, any> | null>(null);
  useEffect(() => {
    if (!vehicleId) return;
    let live = true;
    fetch(`${RTDB}/evDatabase/carDetails/${encodeURIComponent(String(vehicleId))}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && d && typeof d === "object" && setData(d))
      .catch(() => {});
    return () => { live = false; };
  }, [vehicleId]);
  return data;
}

/** Dealer sites' cookie notices sometimes end up as the advert headline; never show those. */
export function cleanHeadline(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || /cookie|javascript|your browser|accept all/i.test(s)) return "";
  return s;
}

export function parseReview(raw: unknown): Record<string, any> | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as Record<string, any>;
  try { return JSON.parse(String(raw)); } catch { return null; }
}

/* ───────────────────────── Tiles (the app's spec grid) ───────────────────────── */

function Tile({ label, sub, value, icon: Icon, href }: { label: string; sub?: string; value: ReactNode; icon: any; href?: string }) {
  const inner = (
    <div className="flex h-full flex-col justify-between rounded-xl bg-[#f9f9f9] p-4 transition-colors hover:bg-[rgba(155,203,144,.14)]">
      <div>
        <p className={`text-[15px] text-[#30302e] ${href ? "underline underline-offset-2" : ""}`}>{label}</p>
        {sub && <p className="text-xs text-[#b4b4b4]">{sub}</p>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <span className="truncate text-xl font-medium text-[#12130e]">{value}</span>
        <Icon className="h-6 w-6 shrink-0 text-[#5c927a]" strokeWidth={1.6} />
      </div>
    </div>
  );
  return href ? <a href={href} className="block h-full">{inner}</a> : inner;
}

export function SpecTiles({ app, ev, car }: { app: Record<string, any> | null; ev: Record<string, any> | null; car: any }) {
  const fuel = app?.fuel ?? car.fuelType ?? "Electric";
  const electric = Boolean(ev) || fuel === "Electric";
  const owners = parseInt(String(app?.noOfCarOwners ?? ""), 10) || 1;
  const engine = Number(app?.engineSize);
  const cons = Number(ev?.Efficiency_Consumption_Real);
  const tiles = [
    { label: "Location", value: app?.address || "N/A", icon: MapPin },
    { label: "Year", value: car.year ?? app?.year ?? "N/A", icon: Calendar },
    { label: "Owners", value: `${owners} ${owners > 1 ? "owners" : "owner"}`, icon: Users },
    { label: "Mileage", value: Number(car.mileage ?? app?.mileage ?? 0).toLocaleString(), icon: Gauge },
    ...(!electric
      ? [
          { label: "Fuel", value: fuel, icon: Fuel },
          { label: "Gearbox", value: car.transmission ?? app?.trans ?? "N/A", icon: Cog },
          { label: "Engine", value: engine ? `${engine.toFixed(1)} litre` : "N/A", icon: Cog },
          { label: "Body", value: car.bodyType ?? app?.bodyType ?? "N/A", icon: CarIcon },
        ]
      : [
          { label: "Battery Size", value: ev?.Battery_Capacity_Full ? `${Number(ev.Battery_Capacity_Full).toFixed(1)} kWh` : "N/A", icon: BatteryCharging },
          { label: "Max Charge Speed in KWH", value: ev?.Fastcharge_Power_Max ? `${ev.Fastcharge_Power_Max} kWh` : "N/A", icon: Zap },
          { label: "Home Charge", sub: "0-100% (7kW)", value: ev?.Battery_Capacity_Useable ? `${Math.round(ev.Battery_Capacity_Useable / 7)} hrs` : "N/A", icon: Home },
          { label: "Public Charge", sub: "10-80% (DC rapid)", value: ev?.Fastcharge_ChargeTime ? `${ev.Fastcharge_ChargeTime} min` : "N/A", icon: PlugZap },
          { label: "Real Range", sub: "Average", value: ev?.Range_Real ? `${ev.Range_Real} Mi` : "N/A", icon: Route, href: "#real-range" },
          {
            label: "Fuel Cost", sub: "per mile",
            value: cons ? `${Math.round((1000 / cons) * 7.5)} p, EQ. ${Math.round(Number(ev?.Efficiency_Real_FuelEq_V ?? 0))} mpg` : "N/A",
            icon: PoundSterling, href: "#fuel-cost",
          },
        ]),
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {tiles.map((t, i) => (
        <motion.div key={t.label} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 6) * 0.04 }}>
          <Tile {...(t as any)} />
        </motion.div>
      ))}
    </div>
  );
}

/* ───────────────────────── Gradient bars (Real Range, Fuel cost) ───────────────────────── */

function Bar({ title, subtitle, value, unit, max, colors, digits = 0 }: { title: string; subtitle?: string; value: number | null; unit: string; max: number; colors: string[]; digits?: number }) {
  const v = value ?? 0;
  const pct = Math.min(v, max) / max * 100;
  return (
    <div className="rounded-md bg-[#f9f9f9] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-base font-medium text-[#30302e]">{title}</span>
        <span className="shrink-0 text-xl italic text-[#30302e]">{value == null ? "N/A" : `${v.toFixed(digits)} ${unit}`}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-sm bg-[rgba(18,19,14,.1)]">
        <motion.div
          className="h-full rounded-sm"
          style={{ background: `linear-gradient(90deg, ${colors.join(", ")})` }}
          initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      {subtitle && <p className="mt-2 text-sm text-[#30302e]">{subtitle}</p>}
    </div>
  );
}

const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export function RealRangeBars({ ev }: { ev: Record<string, any> }) {
  const sunset = ["#4BC0C8", "#9BCB90", "#FEAC5E"], orange = ["#FF8008", "#FFC837"], blue = ["#3A7BD5", "#00D2FF"];
  return (
    <div className="space-y-2">
      <Bar title="Blended real range" value={num(ev.Range_Real)} unit="mi" max={400} colors={sunset} />
      <Bar title="Summer city range" value={num(ev.Range_Real_BCty)} unit="mi" max={400} colors={orange} />
      <Bar title="Summer highway range" value={num(ev.Range_Real_BHwy)} unit="mi" max={400} colors={orange} />
      <Bar title="Winter city range" value={num(ev.Range_Real_WCty)} unit="mi" max={400} colors={blue} />
      <Bar title="Winter highway range" value={num(ev.Range_Real_WHwy)} unit="mi" max={400} colors={blue} />
      <Bar title="WLTP range" value={num(ev.Range_WLTP ?? ev.Range_NEDC)} unit="mi" max={400} colors={["#185A9D", "#43CEA2"]} />
    </div>
  );
}

export function FuelCostBars({ ev }: { ev: Record<string, any> }) {
  const c = num(ev.Efficiency_Consumption_Real);
  const p = (rate: number) => (c == null ? null : (c / 1000) * rate);
  return (
    <div className="space-y-2">
      <Bar title="Domestic Cheap" value={p(7.5)} unit="pence" max={30} colors={["#3A7BD5", "#00D2FF"]} digits={2} />
      <Bar title="Domestic Standard" value={p(35)} unit="pence" max={30} colors={["#4BC0C8", "#9BCB90", "#FEAC5E"]} digits={2} />
      <Bar title="Public Charger*" subtitle="* Benchmark tariff covering all public charging types" value={p(75)} unit="pence" max={30} colors={["#FF8008", "#FFC837"]} digits={2} />
      <Bar title="Equivalent Miles Per Gallon" value={num(ev.Efficiency_Real_FuelEq_V)} unit="mpg" max={200} colors={["#185A9D", "#43CEA2"]} digits={1} />
    </div>
  );
}

/* ───────────────────────── Rebecca ───────────────────────── */

export function RebeccaViewCard({ review, onOpen }: { review: Record<string, any>; onOpen: () => void }) {
  const fv = review.final_verdict ?? {};
  const tags: string[] = Array.isArray(fv.tags) ? fv.tags.slice(0, 4) : [];
  return (
    <div className="rounded-2xl bg-[#fafafa] p-5 ring-1 ring-black/5">
      <button onClick={onOpen} className="flex w-full items-center gap-4 text-left">
        <img src="/app/rebecca-avatar.webp" alt="" className="h-16 w-16 rounded-xl bg-[#4fc0b4] object-cover" />
        <span className="flex-1">
          <span className="block text-2xl font-medium text-[#12130e]">{A.view}</span>
          <span className="block text-[#30302e]">Your personal lifestyle assessment</span>
        </span>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-[#9bcb90] to-[#5c927a] text-white"><ArrowRight className="h-5 w-5" /></span>
      </button>
      {tags.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2">
          {tags.map((t) => <span key={t} className="text-lg text-[#5c927a]">{t}</span>)}
        </div>
      )}
      {fv.verdict && (
        <>
          <p className="mt-4 font-semibold text-[#12130e]">{A.verdict}:</p>
          <p className="mt-1 text-[#30302e]">{fv.verdict}</p>
        </>
      )}
    </div>
  );
}

function List({ items }: { items?: string[] }) {
  if (!Array.isArray(items) || !items.length) return null;
  return (
    <ul className="mt-2 space-y-1.5">
      {items.map((t, i) => <li key={i} className="flex gap-2"><span className="text-[#5c927a]">✓</span><span>{t}</span></li>)}
    </ul>
  );
}

/** Rebecca's full review, laid out like rebecca_review_screen. */
export function RebeccaReview({ review, title }: { review: Record<string, any>; title: string }) {
  const sec = (n: number, heading: string, body: ReactNode) => (
    <div className="border-t border-black/5 pt-5">
      <p className="text-lg font-medium text-[#12130e]"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#5c927a] text-sm text-white">{n}</span>{heading}</p>
      <div className="mt-2 text-[#30302e]">{body}</div>
    </div>
  );
  const r = review;
  let n = 0;
  return (
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-black/5">
      <div className="relative bg-gradient-to-br from-[#4fc0b4] to-[#2a9d8f]">
        <img src="/app/rebecca-driver.webp" alt={A.alt} className="w-full max-w-xl" />
        <div className="absolute right-4 top-4 max-w-[48%] rounded-2xl bg-[#9bcb90]/90 p-4 text-white backdrop-blur md:right-8 md:top-8">
          <p className="text-xl font-semibold">Hi there!</p>
          <p className="text-sm md:text-base">Here are the key features I've gathered for you about this car!</p>
        </div>
      </div>
      <div className="space-y-5 p-6 md:p-8">
        <p className="text-[#30302e]">Review: {title} 🚙⚡</p>
        {r.catchy_summary && <p className="text-xl font-medium text-[#12130e]">{r.catchy_summary}</p>}
        {sec(++n, "Opening Hook – First Impressions", <p>"{[r.opening_hook, r.key_characteristic, r.ultimate_benefit, r.humorous_comparison].filter(Boolean).join(" ")}"</p>)}
        {r.exterior && sec(++n, `Exterior – ${r.exterior.headline ?? "Design"}`, <List items={r.exterior.features} />)}
        {r.interior && sec(++n, `Interior – ${r.interior.headline ?? "Cabin"}`, <List items={r.interior.features} />)}
        {r.performance && sec(++n, `Performance${r.performance.headline ? ` – ${r.performance.headline}` : ""}`, <List items={r.performance.features} />)}
        {r.efficiency && sec(++n, "Efficiency & Charging", (
          <div className="grid gap-1">
            {[["Range", r.efficiency.range], ["Battery", r.efficiency.battery_capacity], ["Consumption", r.efficiency.consumption], ["Fast charging", r.efficiency.fast_charging]]
              .filter(([, v]) => v).map(([k, v]) => <p key={k as string}><b className="font-medium">{k}:</b> {v}</p>)}
            {r.efficiency.summary && <p className="mt-1">{r.efficiency.summary}</p>}
          </div>
        ))}
        {r.pricing && sec(++n, "Pricing & Value", (
          <div className="grid gap-1">
            {r.pricing.new_price && <p><b className="font-medium">New price:</b> {r.pricing.new_price}</p>}
            {r.pricing.used_market_price_range && <p><b className="font-medium">Used market:</b> {r.pricing.used_market_price_range}</p>}
            {r.pricing.depreciation_trend && <p>{r.pricing.depreciation_trend}</p>}
          </div>
        ))}
        {r.ownership && sec(++n, "Cost of Ownership", <List items={r.ownership.cost_factors} />)}
        {Array.isArray(r.buying_guide) && sec(++n, "Buying Guide", <List items={r.buying_guide} />)}
        {r.buyer_suitability && sec(++n, "Who is it for?", <List items={[...(r.buyer_suitability.best_for ?? []), ...(r.buyer_suitability.not_ideal_for ?? [])]} />)}
        {r.final_verdict && sec(++n, A.verdict, (
          <div>
            {r.final_verdict.rating && (
              <p className="mb-2 flex items-center gap-1 text-[#5c927a]">
                {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-5 w-5 ${i < Math.round(r.final_verdict.rating) ? "fill-[#f6c445] text-[#f6c445]" : "text-[#d4d4d4]"}`} />)}
                <span className="ml-1 text-[#30302e]">{r.final_verdict.rating}/5</span>
              </p>
            )}
            <p>{r.final_verdict.verdict}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── Accordions (Features, Specs, Top buying questions) ───────────────────────── */

/** **bold** and line breaks, as the app's markdown answers use. */
function Rich({ text }: { text: string }) {
  return (
    <div className="space-y-2 whitespace-pre-line text-[#30302e]">
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i}>{para.split(/(\*\*[^*]+\*\*)/g).map((s, j) => (s.startsWith("**") ? <b key={j} className="font-medium text-[#12130e]">{s.slice(2, -2)}</b> : s))}</p>
      ))}
    </div>
  );
}

export function Accordion({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl bg-[#f9f9f9]">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-4 p-5 text-left" aria-expanded={open}>
        <span className="text-lg font-medium text-[#30302e]">{title}</span>
        <ChevronDown className={`h-6 w-6 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <motion.div initial={false} animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }} className="overflow-hidden">
        <div className="px-5 pb-5">{children}</div>
      </motion.div>
    </div>
  );
}

export function KeyFeatures({ features }: { features: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {features.map((f) => <span key={f} className="rounded-full bg-white px-3 py-1.5 text-sm text-[#30302e] ring-1 ring-black/5">{f}</span>)}
    </div>
  );
}

export function TopBuyingQuestions({ questions }: { questions: { question: string; answer: string }[] }) {
  return (
    <div className="space-y-3">
      {questions.map((q, i) => <Accordion key={i} title={q.question}><Rich text={q.answer} /></Accordion>)}
    </div>
  );
}

export { Rich };

/* ───────────────────────── The app's bottom action bar ───────────────────────── */

export function ActionBar({ phone, whatsapp, viewingHref, rebeccaHref, onRebecca, paid, sticky = true }: {
  phone?: string | null; whatsapp?: string | null; viewingHref: string; rebeccaHref: string; onRebecca?: () => void; paid: boolean; sticky?: boolean;
}) {
  const btn = "flex h-14 items-center justify-center rounded-xl bg-[#9bcb90] text-[#12130e] shadow-[0_10px_24px_-12px_rgba(92,146,122,.9)] transition-transform hover:-translate-y-0.5";
  return (
    <div className={sticky ? "fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-white via-white/95 to-white/0 px-4 pb-4 pt-6 md:hidden" : ""}>
      <div className="flex gap-2.5">
        {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label="Call the dealer" className={`${btn} w-14 shrink-0`}><Phone className="h-6 w-6" /></a>}
        {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Message the dealer" className={`${btn} w-14 shrink-0`}><MessageCircle className="h-6 w-6" /></a>}
        {paid && whatsapp ? (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${btn} flex-1 text-lg font-semibold`}>WhatsApp the dealer</a>
        ) : (
          <a href={viewingHref} className={`${btn} flex-1 text-lg font-semibold`}>Book a viewing</a>
        )}
        <a href={rebeccaHref} onClick={onRebecca ? (e) => { e.preventDefault(); onRebecca(); } : undefined} aria-label={A.ask} className={`${btn} relative w-14 shrink-0 overflow-hidden bg-[#4fc0b4] p-0`}><img src="/app/rebecca-avatar.webp" alt="" className="h-full w-full object-cover" /><span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] font-semibold leading-tight text-white">Ask Rebecca</span></a>
      </div>
    </div>
  );
}
