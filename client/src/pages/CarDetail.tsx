/**
 * Car page — the EVEEVO app's car details screen, for the web.
 * Order and content follow lib/features/car_section/.../car_details_screen.dart:
 * gallery → name + headline → Rebecca's View → finance calculator → spec tiles
 * → Real Range → Fuel cost per mile → Features → Car specifications → Top buying
 * questions → dealer → call / chat / Book a viewing / Rebecca.
 */
import { useEffect, useMemo, useState } from "react";
import { ASSISTANT as A } from "@/lib/assistant";
import { useParams, Link } from "wouter";
import { dealerPath } from "@shared/dealerLink";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ChevronLeft, ChevronRight, Heart, Share2, X, Store, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { AskRebecca } from "@/components/eveevo/AskRebecca";
import { MonthlyPrice, FinanceButtons } from "@/components/eveevo/MonthlyPrice";
import { Reveal, SmartRail, RepresentativeExample, AppStoreBadge } from "@/components/eveevo/AppUI";
import {
  useAppCar, useEvReference, cleanHeadline, parseReview, SpecTiles, RealRangeBars, FuelCostBars,
  RebeccaViewCard, RebeccaReview, Accordion, KeyFeatures, TopBuyingQuestions, Rich, ActionBar,
} from "@/components/eveevo/CarAppSections";

const CARS_BASE = "https://cars.eveevo.com/car/";

function Gallery({ images, alt, onFav, fav }: { images: string[]; alt: string; onFav: () => void; fav: boolean }) {
  const [i, setI] = useState(0);
  const [full, setFull] = useState(false);
  const n = images.length;
  const go = (d: number) => setI((p) => (p + d + n) % n);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); if (e.key === "Escape") setFull(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const share = async () => {
    const url = window.location.href;
    try { if (navigator.share) await navigator.share({ title: alt, url }); else { await navigator.clipboard.writeText(url); toast.success("Link copied"); } } catch { /* cancelled */ }
  };
  const img = images[i] ?? "/app/green-car.webp";
  return (
    <div>
      <div className="group relative aspect-[4/3] overflow-hidden rounded-none bg-[#ececea] md:aspect-[16/10] md:rounded-3xl">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.img
            key={img} src={img} alt={alt}
            initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}
            drag={n > 1 ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2}
            onDragEnd={(_, info) => { if (info.offset.x < -60) go(1); if (info.offset.x > 60) go(-1); }}
            onClick={() => setFull(true)}
            className="absolute inset-0 h-full w-full cursor-zoom-in object-cover"
          />
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/25 to-transparent" />
        <Link href="/browse" aria-label="Back" className="absolute left-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60"><ArrowLeft className="h-6 w-6" /></Link>
        <div className="absolute right-4 top-4 flex gap-2">
          <button onClick={share} aria-label="Share" className="flex h-12 w-12 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60"><Share2 className="h-5 w-5" /></button>
          <button onClick={onFav} aria-label="Save" className="flex h-12 w-12 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60"><Heart className={`h-6 w-6 ${fav ? "fill-[#9bcb90] text-[#9bcb90]" : ""}`} /></button>
        </div>
        {n > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#12130e] opacity-0 shadow transition group-hover:opacity-100 md:flex"><ChevronLeft /></button>
            <button onClick={() => go(1)} aria-label="Next photo" className="absolute right-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#12130e] opacity-0 shadow transition group-hover:opacity-100 md:flex"><ChevronRight /></button>
          </>
        )}
        <span className="absolute bottom-4 left-4 rounded-full bg-black/45 px-3 py-1 text-white backdrop-blur">{n ? i + 1 : 0} / {n}</span>
      </div>
      {n > 1 && (
        <div className="mt-3 hidden gap-2 overflow-x-auto pb-1 md:flex">
          {images.slice(0, 24).map((src, k) => (
            <button key={src + k} onClick={() => setI(k)} className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-2 transition ${k === i ? "ring-[#9bcb90]" : "opacity-70 ring-transparent hover:opacity-100"}`}>
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <AnimatePresence>
        {full && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95" onClick={() => setFull(false)}>
            <img src={img} alt={alt} className="max-h-[90vh] max-w-[94vw] object-contain" />
            <button aria-label="Close" className="absolute right-5 top-5 text-white"><X className="h-8 w-8" /></button>
            {n > 1 && <>
              <button onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Previous photo" className="absolute left-4 text-white"><ChevronLeft className="h-10 w-10" /></button>
              <button onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Next photo" className="absolute right-4 text-white"><ChevronRight className="h-10 w-10" /></button>
            </>}
            <span className="absolute bottom-6 text-white/80">{i + 1} / {n}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Section({ id, title, action, children }: { id?: string; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Reveal>
      <section id={id} className="scroll-mt-24">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="text-3xl font-semibold text-[#12130e]">{title}</h2>
          {action}
        </div>
        {children}
      </section>
    </Reveal>
  );
}

export default function CarDetail() {
  const { id } = useParams();
  const carId = parseInt(id || "0", 10);
  const { isAuthenticated, user } = useAuth();
  const { data: car, isLoading } = trpc.cars.getById.useQuery({ id: carId }, { enabled: !!carId });

  const app = useAppCar(car?.firebaseId);
  const vehicleId = car?.evdbVehicleId ?? app?.Vehicle_ID ?? app?.vehicleId;
  const ev = useEvReference(vehicleId);
  const review = useMemo(() => parseReview(ev?.rebeccaReview ?? car?.rebeccaReview), [ev, car]);
  const [showReview, setShowReview] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  // Favourites (unchanged behaviour)
  const utils = trpc.useUtils();
  const hasRealUserId = isAuthenticated && (user?.id ?? 0) > 0;
  const { data: favoritesList } = trpc.favorites.list.useQuery(undefined, { enabled: hasRealUserId, retry: false, throwOnError: false });
  const isFavorited = (favoritesList ?? []).some((f: any) => (f.favorite?.carId ?? f.car?.id) === carId);
  const addFav = trpc.favorites.add.useMutation({ onSuccess: () => { utils.favorites.list.invalidate(); toast.success("Added to favourites"); } });
  const removeFav = trpc.favorites.remove.useMutation({ onSuccess: () => { utils.favorites.list.invalidate(); toast.success("Removed from favourites"); } });
  const toggleFav = () => {
    if (!isAuthenticated) { toast.info("Sign in to save favourites"); return; }
    isFavorited ? removeFav.mutate({ carId }) : addFav.mutate({ carId });
  };

  // Recently viewed
  useEffect(() => {
    if (!car) return;
    let list: number[] = [];
    try { list = JSON.parse(localStorage.getItem("recentlyViewed") || "[]"); } catch { /* ignore */ }
    localStorage.setItem("recentlyViewed", JSON.stringify([carId, ...list.filter((v) => v !== carId)].slice(0, 10)));
  }, [car, carId]);

  useEffect(() => {
    if (window.location.hash === "#rebecca-review") setShowReview(true);
    if (window.location.hash === "#rebecca") setChatOpen(true);
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col"><Header />
        <div className="container py-8"><div className="aspect-[16/10] animate-pulse rounded-3xl bg-[#f2f2f0]" /></div>
      </div>
    );
  }
  if (!car) {
    return (
      <div className="flex min-h-screen flex-col"><Header />
        <div className="container flex flex-1 flex-col items-center justify-center py-24 text-center">
          <img src="/app/green-car.webp" alt="" className="w-72 opacity-70" />
          <h1 className="mt-6 text-3xl font-semibold">This car has been sold or removed</h1>
          <Link href="/browse" className="mt-6 rounded-xl bg-[#9bcb90] px-6 py-3 font-semibold text-[#12130e]">Find your next car</Link>
        </div>
      </div>
    );
  }

  const images: string[] = Array.isArray(car.images) && car.images.length ? (car.images as string[]) : car.mainImage ? [car.mainImage] : [];
  const make = String(car.make ?? "");
  const name = `${make} ${car.model ?? ""}`.trim().toUpperCase();
  const headline = cleanHeadline(app?.ad_hdline ?? app?.adHdline);
  const price = car.price ? `£${Math.round(parseFloat(String(car.price))).toLocaleString()}` : "";
  const features: string[] = Array.isArray(app?.additionalFeatures) ? app!.additionalFeatures.filter((f: any) => typeof f === "string") : Array.isArray(car.features) ? (car.features as string[]) : [];
  const description: string = (app?.ad_desc ?? car.description ?? "") as string;
  const questions = Array.isArray(ev?.questions) ? ev!.questions.filter((q: any) => q?.question && q?.answer) : [];
  const paid = app?.dealerPaid === true;
  const whatsapp: string | null = app?.dealerWhatsAppUrl || (app?.sellerWhatAppTel ? `https://wa.me/${String(app.sellerWhatAppTel).replace(/\D/g, "")}` : null) || (car.dealer?.whatsappNumber ? `https://wa.me/${String(car.dealer.whatsappNumber).replace(/\D/g, "")}` : null);
  const phone: string | null = app?.sellerPrimaryTel || car.dealer?.phone || null;
  const viewingHref = car.firebaseId ? `${CARS_BASE}${encodeURIComponent(car.firebaseId)}?s=website#viewing` : "#";
  const rebeccaHref = car.firebaseId ? `${CARS_BASE}${encodeURIComponent(car.firebaseId)}?s=website#rebecca` : "#";
  const reviewTitle = `${make} ${car.model ?? ""}${car.year ? ` (${car.year})` : ""}`;

  return (
    <div className="flex min-h-screen flex-col bg-white pb-24 md:pb-0">
      <Header />
      <SmartRail />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-7xl md:px-6 md:pt-8">
          <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
            {/* ── Left: the app's car screen ── */}
            <div className="min-w-0">
              <Gallery images={images} alt={`${car.year ?? ""} ${make} ${car.model ?? ""}`} onFav={toggleFav} fav={isFavorited} />

              <div className="space-y-10 px-4 pt-6 md:px-0">
                <Reveal>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h1 className="text-4xl font-semibold tracking-tight text-[#12130e] md:text-5xl">{name}</h1>
                    {price && <span className="text-3xl font-semibold text-[#5c927a] lg:hidden">{price}</span>}
                  </div>
                  {headline && <p className="mt-3 text-xl font-medium text-[#12130e]">{headline}</p>}
                  {Number(car.price) >= 1000 && <FinanceButtons carId={car.id} className="mt-4 lg:hidden" />}
                </Reveal>

                {review && <Reveal><RebeccaViewCard review={review} onOpen={() => setShowReview(true)} /></Reveal>}

                {Number(car.price) >= 1000 && (
                  <Section id="vehicle-finance" title="Finance Calculator" action={<span className="hidden text-sm text-[#b4b4b4] sm:inline">HP and PCP from Evolution Funding</span>}>
                    <MonthlyPrice carId={car.id} price={Number(car.price)} />
                  </Section>
                )}

                <SpecTiles app={app} ev={ev} car={car} />

                {ev && (
                  <Section id="real-range" title="Real Range" action={<span className="hidden text-sm text-[#b4b4b4] sm:inline">Miles on a full charge</span>}>
                    <RealRangeBars ev={ev} />
                  </Section>
                )}

                {ev && (
                  <Section id="fuel-cost" title="Fuel cost per mile" action={<span className="hidden text-sm text-[#b4b4b4] sm:inline">Pence per mile by tariff</span>}>
                    <FuelCostBars ev={ev} />
                  </Section>
                )}

                <Section title="Features" action={description ? <a href="#full-description" className="font-medium text-[#9bcb90] underline underline-offset-4">Full Description</a> : undefined}>
                  <div className="space-y-3">
                    <Accordion title="Key features" defaultOpen={features.length > 0 && features.length <= 12}>
                      {features.length ? <KeyFeatures features={features} /> : <p className="text-[#6b6b68]">The dealer hasn't listed key features for this car yet.</p>}
                    </Accordion>
                    {description && (
                      <div id="full-description" className="scroll-mt-24">
                        <Accordion title="Full Description"><Rich text={description} /></Accordion>
                      </div>
                    )}
                  </div>
                </Section>

                {ev?.carSpecification && (
                  <Section title="Car specifications">
                    <Accordion title={`${make} ${car.model ?? ""} specifications`}><Rich text={String(ev.carSpecification)} /></Accordion>
                  </Section>
                )}

                {questions.length > 0 && (
                  <Section title="Top buying questions"><TopBuyingQuestions questions={questions} /></Section>
                )}

                {review && (
                  <Section id="rebecca-review" title={A.reviews}>
                    {showReview ? (
                      <RebeccaReview review={review} title={reviewTitle} />
                    ) : (
                      <button onClick={() => setShowReview(true)} className="w-full rounded-2xl bg-gradient-to-r from-[#4fc0b4] to-[#2a9d8f] p-6 text-left text-white transition-transform hover:-translate-y-0.5">
                        <span className="block text-2xl font-semibold">{A.fullReview}</span>
                        <span className="block text-white/90">Exterior, interior, performance, running costs and who it's for.</span>
                      </button>
                    )}
                  </Section>
                )}

                {car.dealer && (
                  <Reveal>
                    <div className="flex items-center gap-4 rounded-2xl bg-[#fafafa] p-5 ring-1 ring-black/5">
                      <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-[rgba(155,203,144,.25)] text-[#5c927a]"><Store className="h-7 w-7" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-lg font-semibold text-[#12130e]">{car.dealer.name}{car.dealer.isVerified && <BadgeCheck className="h-5 w-5 text-[#5c927a]" />}</p>
                        {car.dealer.city && <p className="text-[#6b6b68]">{car.dealer.city}</p>}
                      </div>
                      <Link href={`/dealers/${car.dealer.id}`} className="rounded-lg bg-[#12130e] px-4 py-2 text-sm font-semibold text-white">Dealer's cars</Link>
                    </div>
                  </Reveal>
                )}

                {!car.dealer && (car as any).sellerName && (() => {
                  const c = car as any;
                  const addr: string = (c.sellerAddress || [c.town, c.postcode].filter(Boolean).join(", ")).replace(/(,\s*)+/g, ", ").replace(/^,\s*|,\s*$/g, "");
                  const path = dealerPath(c.sellerName, c.sellerId);
                  const host = (() => { try { return c.sellerWebsite ? new URL(c.sellerWebsite).hostname.replace(/^www\./, "") : ""; } catch { return ""; } })();
                  return (
                    <Reveal>
                      <div className="rounded-2xl bg-[#fafafa] p-5 ring-1 ring-black/5">
                        <div className="flex items-center gap-4">
                          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[rgba(155,203,144,.25)] text-[#5c927a]"><Store className="h-7 w-7" /></span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-[#6b6b68]">Sold by</p>
                            <p className="truncate text-lg font-semibold text-[#12130e]">{c.sellerName}</p>
                          </div>
                          {path && <a href={path} className="rounded-lg bg-[#12130e] px-4 py-2 text-sm font-semibold text-white">Dealer's cars</a>}
                        </div>
                        {addr && (
                          <p className="mt-3 text-[#30302e]">
                            {addr} · <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.sellerName}, ${addr}`)}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Map</a>
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#30302e]">
                          {c.sellerPhone && <a href={`tel:${String(c.sellerPhone).replace(/[^\d+]/g, "")}`} className="underline">{c.sellerPhone}</a>}
                          {c.sellerMobile && c.sellerMobile !== c.sellerPhone && <a href={`tel:${String(c.sellerMobile).replace(/[^\d+]/g, "")}`} className="underline">Mobile {c.sellerMobile}</a>}
                          {host && <a href={c.sellerWebsite} target="_blank" rel="nofollow noopener noreferrer" className="underline">{host}</a>}
                        </div>
                      </div>
                    </Reveal>
                  );
                })()}

                <p className="text-center text-sm text-[#30302e]">
                  The <a href="https://eveevo.uk/privacy/" target="_blank" rel="noopener noreferrer" className="font-semibold underline">EVEEVO Privacy Statement</a> and{" "}
                  <a href="https://eveevo.uk/idd/" target="_blank" rel="noopener noreferrer" className="font-semibold underline">EVEEVO Initial Disclosures Documents</a>
                </p>
                <RepresentativeExample />
              </div>
            </div>

            {/* ── Right (desktop): sticky price + actions ── */}
            <aside className="hidden lg:block">
              <div className="sticky top-24 space-y-4">
                <div className="rounded-3xl bg-white p-6 shadow-[0_24px_60px_-30px_rgba(18,19,14,.45)] ring-1 ring-black/5">
                  <p className="text-sm text-[#6b6b68]">{[car.year, car.mileage != null ? `${Number(car.mileage).toLocaleString()} miles` : null, car.fuelType].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1 text-4xl font-semibold text-[#5c927a]">{price}</p>
                  {Number(car.price) >= 1000 && <FinanceButtons carId={car.id} className="mt-4" />}
                  <div className="mt-5">
                    <ActionBar sticky={false} phone={phone} whatsapp={whatsapp} viewingHref={viewingHref} rebeccaHref={rebeccaHref} onRebecca={car.firebaseId ? () => setChatOpen(true) : undefined} paid={paid} />
                  </div>
                  <ul className="mt-5 space-y-1.5 text-sm text-[#30302e]">
                    <li>✓ Free for buyers</li>
                    <li>✓ Car finance pre-approval in minutes, then one click to apply</li>
                    <li>✓ The car stays on sale until you buy it</li>
                  </ul>
                </div>
                <div className="rounded-3xl bg-gradient-to-br from-[#9bcb90] to-[#5c927a] p-6 text-white">
                  <p className="text-lg font-semibold">Take this car with you</p>
                  <p className="mb-4 text-sm text-white/90">Save it in the EVEEVO app and {A.chatWith.replace("Ask", "ask")} on the go.</p>
                  <AppStoreBadge />
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <AskRebecca open={chatOpen} onClose={() => setChatOpen(false)} firebaseId={car.firebaseId} carName={`${make} ${car.model ?? ""}`.trim()} />
      <ActionBar phone={phone} whatsapp={whatsapp} viewingHref={viewingHref} rebeccaHref={rebeccaHref} onRebecca={car.firebaseId ? () => setChatOpen(true) : undefined} paid={paid} />
      <Footer />
    </div>
  );
}
