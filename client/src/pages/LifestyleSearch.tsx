/**
 * Lifestyle Search: one free-text box, as on the home page. Tell Rebecca how you live and
 * what you need; she turns it into the right cars (rebecca.searchPlan).
 */
import { Link } from "wouter";
import { ASSISTANT as A } from "@/lib/assistant";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { SmartRail } from "@/components/eveevo/AppUI";
import { RebeccaAsk } from "@/components/eveevo/RebeccaAsk";

const LIFESTYLE_EXAMPLES = [
  "I drive 40 miles a day and charge at home",
  "Two kids, a dog and weekend trips to the coast",
  "Mostly city driving, no driveway, under £20k",
  "Long motorway commute, need 300 miles range",
  "First car, cheap to insure and run",
];

const BODY_TYPES = ["SUV", "Hatchback", "Saloon", "Estate", "Coupe", "MPV"];

export default function LifestyleSearch() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0d1f14]">
      <Header />
      <SmartRail />
      <main className="flex-1">
        <section className="relative overflow-hidden text-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_40%,rgba(155,203,144,.25),transparent_60%)]" />
          <div className="relative mx-auto flex max-w-2xl flex-col items-center px-5 pb-20 pt-14 text-center md:pt-24">
            <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-[#c3e6b9] ring-1 ring-white/15 backdrop-blur">
              <Sparkles className="h-4 w-4" /> Lifestyle Search
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
              className="mt-4 text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
              {A.tell} <span className="bg-gradient-to-r from-[#c3e6b9] via-[#9bcb90] to-[#4fc0b4] bg-clip-text text-transparent">how you live.</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-4 max-w-md text-lg text-white/80">
              Your driving, your family, your budget, where you charge: in your own words. {A.name} finds the cars that fit.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="mt-8 flex w-full justify-center text-left">
              <RebeccaAsk autoFocus examples={LIFESTYLE_EXAMPLES} />
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-4 flex flex-wrap justify-center gap-2">
              {BODY_TYPES.map((b) => (
                <Link key={b} href={`/browse?bodyType=${b}`} className="rounded-full border border-white/25 bg-white/5 px-3.5 py-1.5 text-sm text-white/90 backdrop-blur transition-colors hover:bg-white/15">{b}</Link>
              ))}
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
