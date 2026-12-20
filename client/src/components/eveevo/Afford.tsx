/**
 * "What you can afford": after pre-approval, the buyer sets what they want to pay a
 * month (saved on their account) and sees the most they can spend, as the app's budget search
 * works it out (deposit + what that monthly repays at their own APR over the term).
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Wallet } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { LinkApp } from "./LinkApp";

const TERMS = [24, 36, 48, 60] as const;
type Term = (typeof TERMS)[number];
const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const monthlyRate = (apr: number) => Math.pow(1 + apr / 100, 1 / 12) - 1;
function maxLoan(monthly: number, months: number, apr: number) {
  const r = monthlyRate(apr);
  return r <= 0 ? monthly * months : (monthly * (1 - Math.pow(1 + r, -months))) / r;
}

export function AffordCard({ compact = false }: { compact?: boolean }) {
  const { data: check, isLoading } = trpc.finance.myFinanceCheck.useQuery(undefined, { staleTime: 60_000, retry: 0 });
  const utils = trpc.useUtils();
  const save = trpc.finance.setBudget.useMutation({
    onSuccess: () => { utils.finance.myFinanceCheck.invalidate(); utils.finance.cardQuote.invalidate(); },
  });
  const [monthly, setMonthly] = useState(300);
  const [deposit, setDeposit] = useState(0);
  const [term, setTerm] = useState<Term>(48);
  const loaded = useRef(false);
  useEffect(() => {
    if (check && !loaded.current) {
      loaded.current = true;
      setMonthly(check.budget.monthly);
      setDeposit(check.budget.deposit);
      setTerm(check.budget.term as Term);
    }
  }, [check]);
  // Save a moment after they stop changing it.
  useEffect(() => {
    if (!check || !loaded.current) return;
    const b = check.budget;
    if (b.set && b.monthly === monthly && b.deposit === deposit && b.term === term) return;
    const t = setTimeout(() => save.mutate({ monthly, deposit, term }), 900);
    return () => clearTimeout(t);
  }, [monthly, deposit, term]);

  if (isLoading) return null;
  if (!check) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl bg-[rgba(155,203,144,.14)] p-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Wallet className="h-8 w-8 shrink-0 text-[#5c927a]" />
          <div>
            <p className="font-semibold text-[#12130e]">Get car finance pre-approval in minutes</p>
            <p className="text-sm text-[#30302e]">Do it once: every car shows your monthly price at your own rate, and you apply in one click.</p>
          </div>
        </div>
        <Link href="/finance-check" className="shrink-0 rounded-full bg-gradient-to-r from-[#9bcb90] to-[#5c927a] px-5 py-2.5 text-sm font-semibold text-white">Get pre-approved</Link>
        <div className="w-full border-t border-black/5 pt-3"><LinkApp /></div>
      </div>
    );
  }

  const apr = check.apr ?? 10.9;
  const maxPrice = Math.floor(deposit + maxLoan(monthly, term, apr));

  return (
    <div className={`rounded-2xl bg-gradient-to-br from-[#12130e] to-[#2b3a30] text-white ${compact ? "p-5" : "p-6 md:p-8"}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-white/70">
            What you can afford{check.band ? ` · credit ${check.band.toLowerCase()}` : ""} · {apr.toFixed(1)}% APR{check.apr ? " (your rate)" : " (typical)"}
          </p>
          <p className="mt-1 text-4xl font-semibold tracking-tight md:text-5xl">
            Cars up to <span className="text-[#9bcb90]">{gbp(maxPrice)}</span>
          </p>
          <p className="mt-1 text-sm text-white/75">
            Paying {gbp(monthly)} a month over {term} months{deposit ? ` with a ${gbp(deposit)} deposit` : " with no deposit"}.
            {save.isPending ? " Saving…" : check.budget.set ? " Saved to your account." : ""}
          </p>
        </div>
        <Link href={`/browse?maxPrice=${maxPrice}`} className="rounded-full bg-[#9bcb90] px-5 py-3 font-semibold text-[#12130e] hover:bg-[#8cc080]">
          Show cars up to {gbp(maxPrice)}
        </Link>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        <label className="block text-sm">
          <span className="flex justify-between"><span className="text-white/80">I want to pay a month</span><strong>{gbp(monthly)}</strong></span>
          <input type="range" min={100} max={1500} step={25} value={monthly} onChange={e => setMonthly(Number(e.target.value))} className="mt-2 w-full accent-[#9bcb90]" />
        </label>
        <label className="block text-sm">
          <span className="flex justify-between"><span className="text-white/80">Deposit</span><strong>{gbp(deposit)}</strong></span>
          <input type="range" min={0} max={20000} step={250} value={deposit} onChange={e => setDeposit(Number(e.target.value))} className="mt-2 w-full accent-[#9bcb90]" />
        </label>
        <div className="text-sm">
          <span className="text-white/80">Over</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {TERMS.map(t => (
              <button key={t} type="button" onClick={() => setTerm(t)} aria-pressed={term === t}
                className={`rounded-full px-3 py-1.5 font-medium ${term === t ? "bg-[#9bcb90] text-[#12130e]" : "bg-white/10 text-white hover:bg-white/20"}`}>
                {t} months
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-5 border-t border-white/10 pt-4"><LinkApp dark /></div>
      <p className="mt-4 text-xs text-white/60">
        An estimate on hire purchase at your rate from your pre-approval. PCP usually costs less a month for the same car. Finance is subject to status.
      </p>
    </div>
  );
}
