import { Phone, Mail, Clock, MapPin, ExternalLink } from "lucide-react";

/** Shared finance bits: money format, and how to reach My Car Credit. */

export const gbp = (n: number | null | undefined, dp = 0) =>
  n == null ? "—" : `£${n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;

export const MCC_PHONE = "01246 458 810";
export const MCC_TEL = "tel:+441246458810";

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

