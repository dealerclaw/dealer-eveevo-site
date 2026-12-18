import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../../server/routers";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Phone, BadgeCheck, Mail, Clock, MapPin, ExternalLink } from "lucide-react";

/** Shared by /finance and /my-finance: the Finance Check summary and how to reach My Car Credit. */

export const gbp = (n: number | null | undefined, dp = 0) =>
  n == null ? "—" : `£${n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;

export const MCC_PHONE = "01246 458 810";
export const MCC_TEL = "tel:+441246458810";

export type Apps = inferRouterOutputs<AppRouter>["finance"]["myApplications"]["applications"];

/** Your Finance Check at a glance: your own rate, how much you can borrow, and any pre-approval. */
export function CheckSummary({ apps }: { apps: Apps }) {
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
export function openNow(now = new Date()): string {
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
export function ContactCard() {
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

