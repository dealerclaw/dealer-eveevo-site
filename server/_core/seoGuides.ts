// Server-rendered /guides pages (see guideDefs.ts): each answers a common car search
// from the cars for sale right now. Built only from stored data; no AI calls.
import { and, asc, avg, count, desc, eq, gt, gte, inArray, isNotNull, like, lte, max, min, notLike, or, sql, type SQL } from "drizzle-orm";
import { cars } from "../../drizzle/schema";
import { esc, jsonLd, SITE } from "./seoCarPages";
import { GUIDE_BY_SLUG, GUIDE_GROUPS, GUIDES, MIN_GUIDE_CARS, type Guide, type GuideFilter, type GuideSort } from "./guideDefs";

export type GuideCar = {
  id: number; make: string; model: string; year: number | null; price: string | number | null; mileage: number | null;
  fuelType: string | null; bodyType: string | null; realRange: number | null; acceleration: string | null; chargingTime: string | null;
  batteryCapacity: string | number | null; mainImage: string | null; town: string | null; sellerName: string | null;
};
export type GuideStats = { n: number; minPrice: number | null; avgPrice: number | null; maxRange: number | null; avgMileage: number | null };
export type PopularModel = { make: string; model: string; n: number; from: number | null };

const accelNum = sql<number>`CAST(${cars.acceleration} AS DECIMAL(5,2))`;
const chargeNum = sql<number>`CAST(${cars.chargingTime} AS UNSIGNED)`;
const batteryNum = sql<number>`CAST(${cars.batteryCapacity} AS DECIMAL(6,1))`;
const perMile = sql<number>`(${cars.price} / ${cars.realRange})`;

/** SQL conditions for a guide's filter and sort (cars without the sorted value are left out). */
export function guideWhere(f: GuideFilter, sort: GuideSort = "price"): SQL {
  const c: SQL[] = [eq(cars.isAvailable, true), eq(cars.marketplace, "consumer"), gt(cars.price, "0")];
  if (f.fuel === "electric") c.push(eq(cars.fuelType, "Electric"));
  if (f.fuel === "hybrid") c.push(like(cars.fuelType, "%Hybrid%"));
  if (f.fuel === "petrol") c.push(like(cars.fuelType, "%Petrol%"), notLike(cars.fuelType, "%Hybrid%"));
  if (f.fuel === "diesel") c.push(like(cars.fuelType, "%Diesel%"), notLike(cars.fuelType, "%Hybrid%"));
  if (f.minPrice) c.push(gte(cars.price, String(f.minPrice)));
  if (f.maxPrice) c.push(lte(cars.price, String(f.maxPrice)));
  if (f.bodies?.length) c.push(inArray(cars.bodyType, f.bodies));
  if (f.make) c.push(eq(cars.make, f.make));
  if (f.makes?.length) c.push(inArray(cars.make, f.makes));
  if (f.model) c.push(f.modelExact ? eq(cars.model, f.model) : like(cars.model, `${f.model}%`));
  if (f.models?.length) c.push(or(...f.models.map(([mk, md]) => and(eq(cars.make, mk), like(cars.model, `${md}%`))))!);
  if (f.minYear) c.push(gte(cars.year, f.minYear));
  if (f.maxMileage) c.push(lte(cars.mileage, f.maxMileage));
  if (f.minRange) c.push(gte(cars.realRange, f.minRange));
  if (f.maxAccel) c.push(isNotNull(cars.acceleration), sql`${accelNum} > 0`, sql`${accelNum} <= ${f.maxAccel}`);
  if (f.maxChargeMins) c.push(isNotNull(cars.chargingTime), sql`${chargeNum} > 0`, sql`${chargeNum} <= ${f.maxChargeMins}`);
  if (f.towns?.length) c.push(inArray(cars.town, f.towns));
  if (sort === "range" || sort === "rangePerPound") c.push(gt(cars.realRange, 0));
  if (sort === "accel") c.push(isNotNull(cars.acceleration), sql`${accelNum} > 0`);
  if (sort === "charge") c.push(isNotNull(cars.chargingTime), sql`${chargeNum} > 0`);
  if (sort === "battery") c.push(isNotNull(cars.batteryCapacity), sql`${batteryNum} > 0`);
  if (sort === "mileage") c.push(gt(cars.mileage, 0)); // 0 means the mileage wasn't given
  return and(...c)!;
}

export function guideOrder(sort: GuideSort): SQL[] {
  switch (sort) {
    case "priceDesc": return [desc(cars.price)];
    case "range": return [desc(cars.realRange), asc(cars.price)];
    case "accel": return [asc(accelNum), asc(cars.price)];
    case "charge": return [asc(chargeNum), desc(cars.realRange)];
    case "battery": return [desc(batteryNum), asc(cars.price)];
    case "rangePerPound": return [asc(perMile)];
    case "mileage": return [asc(cars.mileage), asc(cars.price)];
    case "newest": return [desc(cars.year), asc(cars.mileage), asc(cars.price)];
    default: return [asc(cars.price)];
  }
}

const carCols = {
  id: cars.id, make: cars.make, model: cars.model, year: cars.year, price: cars.price, mileage: cars.mileage,
  fuelType: cars.fuelType, bodyType: cars.bodyType, realRange: cars.realRange, acceleration: cars.acceleration,
  chargingTime: cars.chargingTime, batteryCapacity: cars.batteryCapacity, mainImage: cars.mainImage, town: cars.town, sellerName: cars.sellerName,
};

export async function guideStats(db: any, f: GuideFilter, sort: GuideSort): Promise<GuideStats> {
  const [r] = await db.select({ n: count(), minPrice: min(cars.price), avgPrice: avg(cars.price), maxRange: max(cars.realRange), avgMileage: avg(cars.mileage) })
    .from(cars).where(guideWhere(f, sort));
  const num = (v: unknown) => (v == null ? null : Number(v));
  return { n: Number(r?.n ?? 0), minPrice: num(r?.minPrice), avgPrice: num(r?.avgPrice), maxRange: num(r?.maxRange), avgMileage: num(r?.avgMileage) };
}
export async function guideCars(db: any, f: GuideFilter, sort: GuideSort, limit: number): Promise<GuideCar[]> {
  return db.select(carCols).from(cars).where(guideWhere(f, sort)).orderBy(...guideOrder(sort)).limit(limit);
}
export async function guidePopular(db: any, f: GuideFilter, sort: GuideSort): Promise<PopularModel[]> {
  const rows = await db.select({ make: cars.make, model: cars.model, n: count(), from: min(cars.price) })
    .from(cars).where(guideWhere(f, sort)).groupBy(cars.make, cars.model).orderBy(desc(count())).limit(10);
  return rows.map((r: any) => ({ make: r.make, model: r.model, n: Number(r.n), from: r.from == null ? null : Number(r.from) }));
}

// ── Page ─────────────────────────────────────────────────────────────────────
const gbp = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? `£${Math.round(n).toLocaleString("en-GB")}` : ""; };
const n0 = (v: number) => Math.round(v).toLocaleString("en-GB");
export const carName = (c: Pick<GuideCar, "year" | "make" | "model">) => `${c.year ?? ""} ${c.make} ${c.model}`.replace(/\s+/g, " ").trim();
const accelOf = (c: GuideCar) => { const m = String(c.acceleration ?? "").match(/[\d.]+/); return m ? Number(m[0]) : null; };
const chargeOf = (c: GuideCar) => { const m = String(c.chargingTime ?? "").match(/\d+/); return m ? Number(m[0]) : null; };
const where = (c: GuideCar) => [c.sellerName ? `from ${c.sellerName}` : "", c.town ? `in ${c.town}` : ""].filter(Boolean).join(" ");
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** One sentence naming the top car for the guide's sort, or null. */
export function topPick(sort: GuideSort, c: GuideCar | undefined): string | null {
  if (!c) return null;
  const nm = carName(c), at = `at ${gbp(c.price)}${where(c) ? ` ${where(c)}` : ""}`;
  switch (sort) {
    case "range": return c.realRange ? `The longest range car here is the ${nm}, with ${n0(c.realRange)} miles of real-world range, ${at}.` : null;
    case "accel": { const a = accelOf(c); return a ? `The quickest is the ${nm}, 0–62 mph in ${a} seconds, ${at}.` : null; }
    case "charge": { const m = chargeOf(c); return m ? `The fastest charging is the ${nm}, 10–80% in about ${m} minutes on a rapid charger, ${at}.` : null; }
    case "battery": return c.batteryCapacity ? `The biggest battery here is in the ${nm}: ${Number(c.batteryCapacity)} kWh, ${at}.` : null;
    case "rangePerPound": return c.realRange ? `The best value is the ${nm}: ${n0(c.realRange)} miles of real-world range for ${gbp(c.price)}, about ${gbp(Number(c.price) / c.realRange)} per mile of range${where(c) ? `, ${where(c)}` : ""}.` : null;
    case "mileage": return c.mileage != null ? `The lowest mileage car is the ${nm} with ${n0(c.mileage)} mile${c.mileage === 1 ? "" : "s"}, ${at}.` : null;
    case "newest": return `The newest here is the ${nm}, ${at}.`;
    case "priceDesc": return `The most expensive here is the ${nm}, ${at}.`;
    default: return `The cheapest is the ${nm}, ${at}.`;
  }
}

function carCard(c: GuideCar): string {
  const bits = [gbp(c.price), c.mileage != null ? `${n0(c.mileage)} miles` : "", c.realRange ? `${n0(c.realRange)} mi range` : "", c.town ?? ""].filter(Boolean).join(" · ");
  return `<li class="car"><a href="/cars/${c.id}">${c.mainImage && /^https:\/\//.test(c.mainImage) ? `<img src="${esc(c.mainImage)}" alt="${esc(carName(c))}" loading="lazy">` : ""}<strong>${esc(carName(c))}</strong><span>${esc(bits)}</span></a></li>`;
}

const STYLE = `<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:1100px;margin:0 auto;padding:20px;color:#1a1a1a;line-height:1.55}a{color:#2E8B57}.logo{height:36px}
.answer{background:#f4f8f3;border-radius:12px;padding:16px 20px;margin:16px 0;font-size:17px}.rule{color:#555;font-size:14px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}.stats div{border:1px solid #e4e4e4;border-radius:10px;padding:10px 14px}.stats b{display:block;font-size:22px}
table{border-collapse:collapse;width:100%;margin:8px 0 20px}td,th{text-align:left;padding:8px;border-bottom:1px solid #eee}
.cars{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px}
.car a{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:inherit;border:1px solid #e4e4e4;border-radius:10px;overflow:hidden;padding-bottom:10px;height:100%}
.car img{width:100%;aspect-ratio:4/3;object-fit:cover;background:#eee}.car strong,.car span{padding:0 10px}.car span{color:#555;font-size:14px}
.vs{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}.links{columns:2 260px;padding-left:18px}</style>`;

function head(title: string, desc: string, path: string, ld: unknown[]): string {
  const url = `${SITE}${path}`;
  return `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}"><link rel="icon" href="/eveevo-logo.png">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
${ld.map((x) => `<script type="application/ld+json">${jsonLd(x)}</script>`).join("\n")}
${STYLE}</head><body>
<p><a href="/"><img class="logo" src="/eveevo-logo.png" alt="EVEEVO"></a></p>`;
}

const crumbs = (items: Array<[string, string | null]>) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, ...(path ? { item: `${SITE}${path}` } : {}) })),
});
const faqLd = (faqs: Array<[string, string]>) => ({
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

export type GuideData = { stats: GuideStats; cars: GuideCar[]; popular: PopularModel[]; side?: Array<{ stats: GuideStats; cars: GuideCar[] }> };

export function guidePageHtml(gd: Guide, d: GuideData, related: Array<{ slug: string; title: string; n: number }>, today = new Date()): string {
  const path = `/guides/${gd.slug}`;
  const month = today.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const { stats } = d;
  const title = `${gd.title} (${month}) | EVEEVO`;
  const faqs: Array<[string, string]> = [];
  let answer: string;
  let body = "";
  if (gd.compare && d.side) {
    const [a, b] = gd.compare, [sa, sb] = d.side;
    const line = (l: string, s: GuideStats) => s.n
      ? `${n0(s.n)} ${l} for sale from ${gbp(s.minPrice)} (average ${gbp(s.avgPrice)}${s.avgMileage != null ? `, ${n0(s.avgMileage)} miles` : ""}${s.maxRange ? `, up to ${n0(s.maxRange)} miles of range` : ""})`
      : `no ${l} for sale right now`;
    answer = `On EVEEVO right now there are ${line(a.label, sa.stats)}, and ${line(b.label, sb.stats)}.`;
    if (sa.stats.minPrice && sb.stats.minPrice) {
      const cheaper = sa.stats.minPrice <= sb.stats.minPrice ? a.label : b.label;
      faqs.push([`Which is cheaper, the ${a.label} or the ${b.label}?`, `On EVEEVO today the ${cheaper} starts cheaper: ${a.label} from ${gbp(sa.stats.minPrice)}, ${b.label} from ${gbp(sb.stats.minPrice)}.`]);
    }
    if (sa.stats.maxRange && sb.stats.maxRange)
      faqs.push([`Which has the longer range?`, `The longest real-world range for sale here is ${n0(sa.stats.maxRange)} miles for the ${a.label} and ${n0(sb.stats.maxRange)} miles for the ${b.label}.`]);
    faqs.push([`How many are for sale?`, `${n0(sa.stats.n)} ${a.label} and ${n0(sb.stats.n)} ${b.label}, from UK dealers listed on EVEEVO.`]);
    if (/electric|hybrid|diesel/i.test(a.label + b.label) && !a.filter.make)
      body += `<p>To compare running costs for your own mileage, use the <a href="/compare">EVEEVO running cost calculator</a>.</p>`;
    body += `<div class="vs">${[a, b].map((s, i) => `<section><h2>${esc(s.label.charAt(0).toUpperCase() + s.label.slice(1))}</h2><p>${d.side![i].stats.n ? `${n0(d.side![i].stats.n)} for sale from ${esc(gbp(d.side![i].stats.minPrice))}` : "None for sale right now."}</p><ul class="cars">${d.side![i].cars.map(carCard).join("")}</ul></section>`).join("")}</div>`;
  } else {
    const pick = topPick(gd.sort, d.cars[0]);
    answer = stats.n
      ? `There ${stats.n === 1 ? "is 1 car" : `are ${n0(stats.n)} cars`} matching “${lc(gd.title)}” for sale on EVEEVO right now, from ${gbp(stats.minPrice)}. ${pick ?? ""}`
      : `There are no cars matching “${lc(gd.title)}” for sale on EVEEVO right now. New cars are added every day.`;
    if (stats.n) {
      faqs.push([`How many ${lc(gd.title.replace(/^(Best|Used|Cheapest) /, ""))} are for sale on EVEEVO?`, `${n0(stats.n)}, from ${gbp(stats.minPrice)}, with an average price of ${gbp(stats.avgPrice)}.`]);
      if (pick) faqs.push([gd.title.endsWith("?") ? gd.title : `${gd.title}: which is top right now?`, pick]);
      if (stats.maxRange && gd.filter.fuel === "electric") faqs.push([`What is the longest range?`, `Up to ${n0(stats.maxRange)} miles of real-world range among the cars listed here.`]);
      faqs.push([`Where can I buy one?`, `Every car here is for sale from a UK dealer listed on EVEEVO. Each car page shows the dealer, where they are and how to contact them.`]);
      body += `<div class="stats"><div><b>${n0(stats.n)}</b>for sale</div><div><b>${gbp(stats.minPrice)}</b>cheapest</div><div><b>${gbp(stats.avgPrice)}</b>average price</div>${stats.avgMileage != null ? `<div><b>${n0(stats.avgMileage)}</b>average miles</div>` : ""}${stats.maxRange && gd.filter.fuel === "electric" ? `<div><b>${n0(stats.maxRange)} mi</b>longest range</div>` : ""}</div>`;
    }
    if (d.popular.length > 1)
      body += `<h2>Most popular models</h2><table><thead><tr><th>Model</th><th>For sale</th><th>From</th></tr></thead><tbody>${d.popular.map((p) => `<tr><td>${esc(`${p.make} ${p.model}`)}</td><td>${n0(p.n)}</td><td>${esc(gbp(p.from))}</td></tr>`).join("")}</tbody></table>`;
    if (d.cars.length) body += `<h2>${esc(gd.title)}: cars for sale now</h2><ul class="cars">${d.cars.map(carCard).join("\n")}</ul>`;
  }
  const desc = answer.replace(/\s+/g, " ").slice(0, 300);
  const ld: unknown[] = [crumbs([["EVEEVO", "/"], ["Car guides", "/guides"], [gd.title, null]])];
  if (faqs.length) ld.push(faqLd(faqs));
  const listCars = d.side ? d.side.flatMap((s) => s.cars) : d.cars;
  if (listCars.length) ld.push({ "@context": "https://schema.org", "@type": "ItemList", name: gd.title, itemListElement: listCars.slice(0, 50).map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/cars/${c.id}`, name: carName(c) })) });
  return `${head(title, desc, path, ld)}
<p><a href="/">EVEEVO</a> › <a href="/guides">Car guides</a> › ${esc(gd.group)}</p>
<h1>${esc(gd.title)}</h1>
<p class="answer">${esc(answer)}</p>
${gd.rule ? `<p class="rule">How this list is ordered: ${esc(gd.rule)}</p>` : ""}
<p class="rule">Updated from the cars for sale on EVEEVO, ${esc(today.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }))}.</p>
${body}
${faqs.length ? `<h2>Common questions</h2>${faqs.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}` : ""}
${related.length ? `<h2>More ${esc(lc(gd.group))}</h2><ul class="links">${related.map((r) => `<li><a href="/guides/${esc(r.slug)}">${esc(r.title)}</a> (${n0(r.n)})</li>`).join("")}</ul>` : ""}
<p><a href="/guides">All car guides</a> · <a href="/dealer-cars">All car dealers</a> · <a href="/cars">Search all cars</a></p>
</body></html>`;
}

export function guideIndexHtml(live: Array<{ slug: string; title: string; group: string; n: number }>): string {
  const ld = [crumbs([["EVEEVO", "/"], ["Car guides", null]]),
    { "@context": "https://schema.org", "@type": "ItemList", name: "EVEEVO car guides", itemListElement: live.slice(0, 200).map((x, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/guides/${x.slug}`, name: x.title })) }];
  const groups = GUIDE_GROUPS.map((grp) => [grp, live.filter((x) => x.group === grp)] as const).filter(([, l]) => l.length);
  return `${head("Car buying guides: longest range EVs, best hybrids, cars under £10k | EVEEVO",
    `${live.length} guides answering common car searches from the cars for sale on EVEEVO right now: longest range electric cars, best hybrid SUVs, cars under £10k and more.`, "/guides", ld)}
<p><a href="/">EVEEVO</a> › Car guides</p>
<h1>Car buying guides</h1>
<p class="answer">Answers to common car searches, worked out from the ${"cars"} for sale on EVEEVO right now and updated as stock changes.</p>
${groups.map(([grp, l]) => `<h2>${esc(grp)}</h2><ul class="links">${l.map((x) => `<li><a href="/guides/${esc(x.slug)}">${esc(x.title)}</a> (${n0(x.n)})</li>`).join("")}</ul>`).join("\n")}
<p><a href="/dealer-cars">All car dealers</a> · <a href="/cars">Search all cars</a></p>
</body></html>`;
}

// ── Data with caching ────────────────────────────────────────────────────────
const TTL = 30 * 60 * 1000;
let countsCache: { at: number; v: Map<string, number> } | null = null;
let countsLoading: Promise<Map<string, number>> | null = null;

/** Number of cars for every guide (comparisons: the smaller side), cached for 30 minutes. */
export async function guideCounts(db: any): Promise<Map<string, number>> {
  if (countsCache && Date.now() - countsCache.at < TTL) return countsCache.v;
  if (countsLoading) return countsLoading;
  countsLoading = (async () => {
    const v = new Map<string, number>();
    for (const gd of GUIDES) {
      if (gd.compare) {
        const [a, b] = await Promise.all(gd.compare.map((s) => guideStats(db, s.filter, "price")));
        v.set(gd.slug, Math.min(a.n, b.n));
      } else v.set(gd.slug, (await guideStats(db, gd.filter, gd.sort)).n);
    }
    countsCache = { at: Date.now(), v };
    return v;
  })().finally(() => { countsLoading = null; });
  return countsLoading;
}

export async function liveGuides(db: any) {
  const counts = await guideCounts(db);
  return GUIDES.map((x) => ({ slug: x.slug, title: x.title, group: x.group, n: counts.get(x.slug) ?? 0 })).filter((x) => x.n >= MIN_GUIDE_CARS);
}

const pageCache = new Map<string, { at: number; html: string; n: number }>();
export async function renderGuide(db: any, slug: string): Promise<{ html: string; n: number } | null> {
  const gd = GUIDE_BY_SLUG.get(slug);
  if (!gd) return null;
  const hit = pageCache.get(slug);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit;
  let data: GuideData, n: number;
  if (gd.compare) {
    const side = await Promise.all(gd.compare.map(async (s) => ({ stats: await guideStats(db, s.filter, "price"), cars: await guideCars(db, s.filter, "price", 12) })));
    data = { stats: side[0].stats, cars: [], popular: [], side };
    n = Math.min(side[0].stats.n, side[1].stats.n);
  } else {
    const stats = await guideStats(db, gd.filter, gd.sort);
    data = { stats, cars: stats.n ? await guideCars(db, gd.filter, gd.sort, 36) : [], popular: gd.popular && stats.n ? await guidePopular(db, gd.filter, gd.sort) : [] };
    n = stats.n;
  }
  const counts = countsCache?.v;
  const related = GUIDES.filter((x) => x.group === gd.group && x.slug !== gd.slug)
    .map((x) => ({ slug: x.slug, title: x.title, n: counts?.get(x.slug) ?? MIN_GUIDE_CARS }))
    .filter((x) => x.n >= MIN_GUIDE_CARS).slice(0, 16);
  const out = { at: Date.now(), html: guidePageHtml(gd, data, related), n };
  pageCache.set(slug, out);
  return out;
}
