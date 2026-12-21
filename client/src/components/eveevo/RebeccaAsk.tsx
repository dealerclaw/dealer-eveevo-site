/** Rebecca's one free-text search box: plain English in, the right cars out (home page and Lifestyle Search). */
import { useEffect, useState } from "react";
import { ASSISTANT as A } from "@/lib/assistant";
import { Link, useLocation } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { Search } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { planSearch } from "@/lib/rebeccaSearch";
import { CardMonthly } from "./AppUI";
import { MicButton } from "./MicButton";
import { useDictation } from "@/hooks/useDictation";

export const EXAMPLES = [
  "Family SUV under £30k with 250 miles range",
  "Tesla under £25,000",
  "Small hatchback for the school run",
  "Hybrid estate for a dog",
  "Long range for motorway trips",
];

/** The hero's AI box: plain English in, the right cars out. */
type AiResult = { reply: string; lookFor: string[]; models: { make: string; model: string; href: string }[]; cars: { id: number; make: string; model: string; year: number | null; price: string | number | null; mileage: number | null; realRange: number | null; imageUrl: string | null }[]; href: string };

export function RebeccaAsk({ autoFocus = false, examples = EXAMPLES }: { autoFocus?: boolean; examples?: string[] }) {
  const EXAMPLES_ = examples;
  const [, navigate] = useLocation();
  const [q, setQ] = useState("");
  const [ex, setEx] = useState(0);
  const [result, setResult] = useState<AiResult | null>(null);
  const ask = trpc.rebecca.searchPlan.useMutation();
  useEffect(() => { const t = setInterval(() => setEx((i) => (i + 1) % EXAMPLES_.length), 3200); return () => clearInterval(t); }, []);
  const plan = q.trim() && !ask.isPending && !result ? planSearch(q) : null;
  const run = async (raw: string) => {
    const text = raw.trim();
    if (!text || ask.isPending) return;
    setQ(text);
    setResult(null);
    try {
      const r = await ask.mutateAsync({ query: text });
      if (r.ok) { setResult(r); return; }
    } catch { /* fall back below */ }
    navigate(planSearch(text).href); // AI unavailable: use the quick search
  };
  const submit = (e: React.FormEvent) => { e.preventDefault(); void run(q || EXAMPLES_[ex]); };
  const dictation = useDictation({ onTranscript: (t) => { setQ(t); setResult(null); }, onDone: (t) => { void run(t); } });
  const gbp = (v: unknown) => (v == null || v === "" ? "" : `£${Number(v).toLocaleString("en-GB", { maximumFractionDigits: 0 })}`);
  return (
    <form onSubmit={submit} className="w-full max-w-xl">
      <div className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-[0_20px_60px_-20px_rgba(155,203,144,.6)] ring-1 ring-white/20">
        <img src="/app/rebecca-avatar.webp" alt={A.alt} className="ml-1 h-11 w-11 shrink-0 rounded-full bg-[#4fc0b4] object-cover ring-2 ring-[#4fc0b4]/40" />
        <input
          value={q} onChange={(e) => { setQ(e.target.value); setResult(null); }} aria-label={`${A.tell} what car you need`} autoFocus={autoFocus}
          placeholder={dictation.listening ? "Listening…" : EXAMPLES_[ex]}
          className="min-w-0 flex-1 bg-transparent px-1 py-2 text-[#12130e] outline-none placeholder:text-[#9a9a96]"
        />
        <MicButton dictation={dictation} disabled={ask.isPending} className="h-11 w-11" />
        <button type="submit" disabled={ask.isPending} className="shrink-0 rounded-xl bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-4 py-3 font-semibold text-white shadow-md transition-transform hover:scale-[1.03] disabled:opacity-70 md:px-5">
          <span className="hidden sm:inline">{ask.isPending ? "Thinking…" : A.ask}</span><Search className="h-5 w-5 sm:hidden" />
        </button>
      </div>
      <div className="mt-2 min-h-7 text-sm text-white/75">
        {dictation.error && <span className="text-[#ffb4a8]">{dictation.error}</span>}
        {dictation.listening && <span className="inline-flex items-center gap-2 font-medium text-[#ffb4a8]"><span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />Listening…</span>}
        {plan && !dictation.listening && !dictation.error && <span>{A.name} will look for: {plan.summary.map((t) => <span key={t} className="ml-1 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[#c3e6b9]">{t}</span>)}</span>}
        {ask.isPending && (
          <span className="inline-flex items-center gap-2 text-[#c3e6b9]">
            <span className="flex gap-1">{[0, 1, 2].map((i) => <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-[#9bcb90]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }} />)}</span>
            {A.name} is thinking about what suits you…
          </span>
        )}
      </div>
      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 rounded-2xl bg-white/95 p-4 text-[#12130e] shadow-2xl ring-1 ring-white/30 backdrop-blur">
            <p className="flex items-start gap-3 text-[15px] leading-relaxed"><img src="/app/rebecca-avatar.webp" alt={A.alt} className="h-9 w-9 shrink-0 rounded-full bg-[#4fc0b4] object-cover" />{result.reply}</p>
            {result.lookFor.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">{result.lookFor.map((t) => <span key={t} className="rounded-full bg-[#9bcb90]/20 px-2.5 py-1 text-xs font-medium text-[#3d6b55]">{t}</span>)}</div>
            )}
            {result.cars.length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {result.cars.slice(0, 3).map((c) => (
                  <div key={c.id} className="group overflow-hidden rounded-xl bg-white ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg">
                    <Link href={`/cars/${c.id}`} className="block">
                      <img src={c.imageUrl || "/app/green-car.webp"} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/app/green-car.webp"; }} alt={`${c.make} ${c.model}`} className="h-20 w-full object-cover" />
                      <span className="block px-2 pt-1.5 text-xs font-semibold leading-tight">{c.year ? `${c.year} ` : ""}{c.make} {c.model}</span>
                      <span className="block px-2 text-xs text-[#5c927a]">{gbp(c.price)}{c.realRange ? ` · ${c.realRange} mi` : ""}</span>
                    </Link>
                    {/* Monthly at the buyer's rate, Within/Over budget and one-click apply, as on car cards. */}
                    <div className="px-2 pb-2 pt-1"><CardMonthly carId={c.id} compact /></div>
                  </div>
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

