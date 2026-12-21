import { Link } from "wouter";
import { ASSISTANT as A } from "@/lib/assistant";
import { AppStoreBadge, SmartCircle } from "@/components/eveevo/AppUI";

const COLS: { title: string; links: [string, string][] }[] = [
  { title: "Find a car", links: [["Electric Cars", "/browse"], ["Hybrid Cars", "/browse?fuelType=Hybrid"], ["Petrol & Diesel", "/dealerclaw-cars"], ["My LifeStyle search", "/lifestyle-search"], ["Compare running costs", "/compare"], ["All car dealers", "/dealer-cars"], ["Car buying guides", "/guides"]] },
  { title: "Money", links: [["Car finance pre-approval", "/finance"], ["My Finance", "/my-finance"]] },
  { title: "Dealers", links: [["For Dealers", "/for-dealers"], ["Become a Dealer", "/become-a-dealer"], ["Dealer Portal", "/dealer/dashboard"]] },
];

export default function Footer() {
  return (
    <footer className="relative mt-auto overflow-hidden bg-[#12130e] text-white/75">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#9bcb90]/15 blur-3xl" />
      <div className="container relative py-14">
        <div className="grid gap-10 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div>
            <img src="/eveevo-wordmark-green.png" alt="EVEEVO" className="h-8 w-auto" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">Smart. Easy. Electric. The SMART way to find your next car, with car finance pre-approval in minutes and {A.guide}.</p>
            <div className="mt-5 flex gap-1.5">{["S", "M", "A", "R", "T"].map((l) => <SmartCircle key={l} letter={l} size={30} />)}</div>
            <div className="mt-6"><AppStoreBadge dark={false} /></div>
          </div>
          {COLS.map((c) => (
            <div key={c.title}>
              <h3 className="mb-3 text-sm font-semibold text-white">{c.title}</h3>
              <ul className="space-y-2 text-sm">
                {c.links.map(([t, h]) => <li key={h}>{(h.startsWith("/dealer-cars") || h.startsWith("/guides"))
                  // Server-rendered page: a full page load, not an in-app route.
                  ? <a href={h} className="transition-colors hover:text-[#9bcb90]">{t}</a>
                  : <Link href={h} className="transition-colors hover:text-[#9bcb90]">{t}</Link>}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/45 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} EVEEVO. All rights reserved.</p>
          <p className="flex gap-4">
            <a href="https://eveevo.uk/privacy/" target="_blank" rel="noopener noreferrer" className="hover:text-white">Privacy</a>
            <a href="https://eveevo.uk/idd/" target="_blank" rel="noopener noreferrer" className="hover:text-white">Initial Disclosure</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
