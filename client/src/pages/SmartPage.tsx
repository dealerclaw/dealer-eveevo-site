/**
 * SMART pages A, R and T: the app's Add-On Extras, Recharge and Trusted Protection
 * screens (lib/features/homescreen/presentation/screens/*), with the same partners and text.
 */
import { useParams, Link } from "wouter";
import { ArrowRight, BadgeCheck, CalendarClock, Clock, Wallet, Percent, PlugZap, CreditCard, Receipt, Shuffle, ShieldCheck, PieChart, Handshake, Smile, Share2 } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Reveal, SmartRail, SmartCircle, SMART } from "@/components/eveevo/AppUI";

type Feature = { icon: React.ElementType; title: string; text: string };
type Block = { title: string; subtitle?: string; image: string; badge?: string; features: Feature[]; cta: string; url: string };
type Page = { letter: string; title: string; intro: string; blocks: Block[] };

const PAGES: Record<string, Page> = {
  "add-on-extras": {
    letter: "A", title: "Add-On Extras", intro: "Try before you buy. Rent an electric car with Europcar and see how it fits your life.",
    blocks: [{
      title: "Try before buy", subtitle: "Europcar", badge: "15% Discount", image: "/app/smart-xtray2.webp",
      url: "https://www.europcar.co.uk/en-gb/p/europcar-partner/eveevo", cta: "Get 15% off with Europcar",
      features: [
        { icon: BadgeCheck, title: "No hidden charges & trusted", text: "Complete transparency with no hidden fees from Europe's #1 Car & Van Rental Company, trusted for quality and reliability." },
        { icon: Clock, title: "24/7 support & convenience", text: "24/7 roadside assistance and airport car rental whenever you need it." },
        { icon: CalendarClock, title: "Flexibility for your schedule", text: "Whether your flight is delayed or plans change, we'll wait for you and ensure you're covered." },
      ],
    }],
  },
  recharge: {
    letter: "R", title: "Recharge", intro: "Charge at home and on the road: a home charger with nothing upfront, and one card for public chargers.",
    blocks: [
      {
        title: "Home Charger", subtitle: "Home EV charger installation made easy. Enjoy the accessibility and ease of use!", image: "/app/smart-xtray.webp",
        url: "https://www.awin1.com/cread.php?awinmid=67328&awinaffid=1522671&campaign=eveevo&ued=https%3A%2F%2Fwww.clickmechanic.com%2Fev-charger-installation", cta: "Get a home charger",
        features: [
          { icon: Wallet, title: "Spread your costs", text: "Manage your budget with monthly instalments over up to 9 months." },
          { icon: Percent, title: "Zero upfront payment", text: "Start using your EV charger without paying anything upfront." },
          { icon: Receipt, title: "Zero fees", text: "Enjoy charging without any hidden costs or extra charges." },
        ],
      },
      {
        title: "Charge Card", subtitle: "Charge Card Octopus Electroverse", image: "/app/smart-xtray1.webp",
        url: "https://electroverse.octopus.energy/sign-up/magic?cid=eveevo", cta: "Get the charge card",
        features: [
          { icon: PlugZap, title: "Seamless charging access", text: "Charge your EV at thousands of European stations with one card." },
          { icon: CreditCard, title: "Cost transparency", text: "Clear and competitive pricing, with no hidden fees or unexpected charges." },
          { icon: Shuffle, title: "Flexible payment options", text: "Pay as you go or opt for flexible, tailored monthly plans to suit your needs." },
        ],
      },
    ],
  },
  "trusted-protection": {
    letter: "T", title: "Trusted Protection", intro: "Mechanical breakdown cover and EV insurance, so a fault never stops you.",
    blocks: [{
      title: "Warranty & car insurance", image: "/app/smart-trusted_protection_img.webp",
      url: "https://spectrumdirect.co.uk/warranty/", cta: "Get a warranty quote",
      features: [
        { icon: Smile, title: "Peace of mind", text: "Whatever happens, you will be able to keep your wheels turning. Old or new, low or high mileage, any car can suffer expensive faults." },
        { icon: PieChart, title: "Simpler budgeting", text: "Breakdowns are almost impossible to predict. Rely on a fixed monthly payment when managing your budget." },
        { icon: Handshake, title: "Second-hand certainty", text: "Not everyone can afford or wants to buy a new car. Enjoy long term used car confidence, safe in the knowledge you can afford repairs." },
        { icon: ShieldCheck, title: "On your way in a jiffy", text: "In the event of a breakdown, accommodation costs and rail fare up to £100 are covered without having to break your budget." },
      ],
    }],
  },
};

export const SMART_PAGE_SLUGS = Object.keys(PAGES);

export default function SmartPage() {
  const { slug } = useParams();
  const page = PAGES[slug ?? ""] ?? PAGES["add-on-extras"];
  const share = async () => {
    try { if (navigator.share) await navigator.share({ title: `EVEEVO ${page.title}`, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast.success("Link copied"); } } catch { /* cancelled */ }
  };
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header />
      <SmartRail />
      <section className="relative overflow-hidden text-white">
        <img src="/app/smart-road.webp" alt="" className="eveevo-kenburns absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b2e17]/85 via-[#1f5a3d]/75 to-[#2f7a4f]/70" />
        <div className="container relative py-16 md:py-24">
          <Reveal>
            <div className="flex items-center gap-4">
              <SmartCircle letter={page.letter} size={64} />
              <h1 className="text-4xl font-semibold md:text-6xl">{page.title}</h1>
            </div>
            <p className="mt-4 max-w-xl text-lg text-white/90">{page.intro}</p>
          </Reveal>
          <nav className="mt-8 flex flex-wrap gap-2">
            {SMART.map((s) => (
              <Link key={s.letter} href={s.href} className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm backdrop-blur transition ${s.letter === page.letter ? "bg-white font-semibold text-[#2f7a4f]" : "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20"}`}>
                <span className="font-bold">{s.letter}</span>{s.title}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <main className="container flex-1 space-y-16 py-14">
        {page.blocks.map((b, i) => (
          <Reveal key={b.title}>
            <section className={`grid items-center gap-10 md:grid-cols-2 ${i % 2 ? "md:[&>*:first-child]:order-2" : ""}`}>
              <div className="relative">
                <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-[#9bcb90]/30 to-[#5c927a]/10 blur-2xl" />
                <img src={b.image} alt="" className="eveevo-float relative w-full rounded-3xl object-cover shadow-[0_30px_60px_-30px_rgba(18,19,14,.5)]" />
                {b.badge && <span className="absolute left-4 top-4 rounded-full bg-[#f6e05e] px-4 py-1.5 font-semibold text-[#12130e] shadow">{b.badge}</span>}
              </div>
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-semibold text-[#12130e]">{b.title}</h2>
                    {b.subtitle && <p className="mt-1 text-[#30302e]">{b.subtitle}</p>}
                  </div>
                  <button onClick={share} aria-label="Share" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#f9f9f9] text-[#5c927a]"><Share2 className="h-5 w-5" /></button>
                </div>
                <ul className="mt-6 space-y-4">
                  {b.features.map((f) => (
                    <li key={f.title} className="flex gap-4 rounded-2xl bg-[#f9f9f9] p-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[rgba(155,203,144,.25)] text-[#5c927a]"><f.icon className="h-5 w-5" /></span>
                      <span><span className="block font-semibold text-[#12130e]">{f.title}</span><span className="block text-[#30302e]">{f.text}</span></span>
                    </li>
                  ))}
                </ul>
                <a href={b.url} target="_blank" rel="noopener noreferrer sponsored" className="mt-6 flex h-14 items-center justify-between rounded bg-gradient-to-r from-[#9bcb90] to-[#5c927a] pl-5 pr-2 text-lg font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5">
                  {b.cta}
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/20"><ArrowRight className="h-5 w-5" /></span>
                </a>
              </div>
            </section>
          </Reveal>
        ))}
      </main>
      <Footer />
    </div>
  );
}
