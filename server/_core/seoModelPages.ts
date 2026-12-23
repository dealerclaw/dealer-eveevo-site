// Server-rendered make and model landing pages:
//   /used-cars                      — every make with cars on EVEEVO
//   /used-cars/:make                — all cars of one make (e.g. /used-cars/tesla)
//   /used-cars/:make/:model         — one make + model (e.g. /used-cars/tesla/model-3)
//
// These are the pages that rank for "used Tesla Model 3 for sale" and give Google's
// AI (and ChatGPT) a single page with live stock, a price range and ItemList markup
// to quote — which the 95k individual /cars/:id pages don't provide on their own.
// Built only from stored data (no AI calls). Plain HTML so crawlers read it without JS.

import { esc, jsonLd, SITE } from "./seoCarPages";

export type ModelCar = {
  id: number; make: string; model: string; year: number | null; price: string | number | null;
  mileage: number | null; fuelType: string | null; transmission: string | null;
  mainImage: string | null; town: string | null; postcode: string | null;
};

// A make/model needs at least this many live cars to be worth indexing (thin or
// single-car pages just duplicate the car's own /cars/:id page).
export const MIN_MODEL_CARS = 2;
export const MAX_MODEL_CARS = 400;

export const slugify = (s: string): string =>
  (s ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const gbp = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? `£${Math.round(n).toLocaleString("en-GB")}` : ""; };
const num = (v: unknown): number | null => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
const title = (c: ModelCar) => `${c.year ?? ""} ${c.make} ${c.model}`.replace(/\s+/g, " ").trim();

// ── Facets: makes → models, with live counts (cached by the route) ──────────────

export type ModelEntry = { model: string; modelSlug: string; n: number };
export type MakeEntry = { make: string; makeSlug: string; n: number; models: Map<string, ModelEntry> };

/** Build the make→model map from GROUP BY rows. Slug clashes resolve to the larger. */
export function buildFacets(rows: Array<{ make: string | null; model: string | null; n: number | string }>): Map<string, MakeEntry> {
  const makes = new Map<string, MakeEntry>();
  for (const r of rows) {
    const make = (r.make ?? "").trim();
    if (!make) continue;
    const makeSlug = slugify(make);
    if (!makeSlug) continue;
    const n = Number(r.n) || 0;
    let m = makes.get(makeSlug);
    // On a slug clash keep the make spelling with more cars.
    if (!m) { m = { make, makeSlug, n: 0, models: new Map() }; makes.set(makeSlug, m); }
    m.n += n;
    const model = (r.model ?? "").trim();
    const modelSlug = slugify(model);
    if (!model || !modelSlug) continue;
    const prev = m.models.get(modelSlug);
    if (!prev) m.models.set(modelSlug, { model, modelSlug, n });
    else { prev.n += n; if (n > 0 && model < prev.model) prev.model = model; }
  }
  return makes;
}

// ── Page shells ─────────────────────────────────────────────────────────────────

const STYLE = `<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:1100px;margin:0 auto;padding:20px;color:#1a1a1a;line-height:1.5}a{color:#2E8B57}.logo{height:36px}
.box{background:#f4f8f3;border-radius:12px;padding:16px 20px;margin:16px 0}
.cars{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px}
.car a{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:inherit;border:1px solid #e4e4e4;border-radius:10px;overflow:hidden;padding-bottom:10px;height:100%}
.car img{width:100%;aspect-ratio:4/3;object-fit:cover;background:#eee}.car strong,.car span{padding:0 10px}.car span{color:#555;font-size:14px}
.tiles{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}
.tiles a{display:grid;grid-template-columns:1fr auto;gap:2px 10px;text-decoration:none;color:inherit;border:1px solid #e4e4e4;border-radius:10px;padding:12px 14px}
.tiles a:hover{border-color:#2E8B57}.tiles b{color:#2E8B57;white-space:nowrap}</style>`;

const head = (pageTitle: string, desc: string, url: string, ogImage: string | null, noindex: boolean, lds: object[]): string =>
  `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}"><link rel="icon" href="/eveevo-logo.png">${noindex ? `\n<meta name="robots" content="noindex,follow">` : ""}
<meta property="og:title" content="${esc(pageTitle)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">${ogImage ? `\n<meta property="og:image" content="${esc(ogImage)}">` : ""}
${lds.map(o => `<script type="application/ld+json">${jsonLd(o)}</script>`).join("\n")}
${STYLE}</head><body>
<p><a href="/"><img class="logo" src="/eveevo-logo.png" alt="EVEEVO"></a></p>`;

const card = (c: ModelCar) => `<li class="car"><a href="/cars/${c.id}">${c.mainImage && /^https:\/\//.test(c.mainImage) ? `<img src="${esc(c.mainImage)}" alt="${esc(title(c))}" loading="lazy">` : ""}<strong>${esc(title(c))}</strong><span>${esc([gbp(c.price), c.town ?? "", c.mileage != null ? `${c.mileage.toLocaleString("en-GB")} miles` : "", c.fuelType ?? "", c.transmission ?? ""].filter(Boolean).join(" · "))}</span></a></li>`;

/** Lowest live price among the listed cars (they arrive ordered by price ascending). */
function priceRange(cars: ModelCar[]): { from: number | null; to: number | null } {
  let from: number | null = null, to: number | null = null;
  for (const c of cars) { const p = num(c.price); if (p == null) continue; if (from == null || p < from) from = p; if (to == null || p > to) to = p; }
  return { from, to };
}

function fuelSummary(cars: ModelCar[]): string {
  const f = new Map<string, number>();
  for (const c of cars) if (c.fuelType) f.set(c.fuelType, (f.get(c.fuelType) ?? 0) + 1);
  return Array.from(f.entries()).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(", ");
}

/** /used-cars/:make  and  /used-cars/:make/:model */
export function listingPageHtml(opts: {
  make: string; makeSlug: string; model?: string; path: string; cars: ModelCar[]; total: number;
}): string {
  const { make, makeSlug, model, path, cars, total } = opts;
  const label = model ? `${make} ${model}` : make;
  const url = `${SITE}${path}`;
  const { from, to } = priceRange(cars);
  const priceBit = from != null ? (to != null && to !== from ? ` from ${gbp(from)} to ${gbp(to)}` : ` from ${gbp(from)}`) : "";
  const pageTitle = `Used ${label} for sale${total ? ` — ${total} in stock` : ""} | EVEEVO`;
  const desc = `Browse ${total} used ${label}${total === 1 ? "" : "s"} for sale across UK dealers on EVEEVO${priceBit}. Compare prices, mileage and specs, with photos and dealer contact details.`;
  const ogImage = cars.find(c => c.mainImage && /^https:\/\//.test(c.mainImage))?.mainImage ?? null;
  const noindex = total < MIN_MODEL_CARS;

  const itemList = {
    "@context": "https://schema.org", "@type": "ItemList", name: `Used ${label} for sale`, numberOfItems: total,
    itemListElement: cars.slice(0, 100).map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/cars/${c.id}`, name: title(c) })),
  };
  const breadcrumb = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "EVEEVO", item: SITE },
      { "@type": "ListItem", position: 2, name: "Used cars by make", item: `${SITE}/used-cars` },
      { "@type": "ListItem", position: 3, name: make, item: `${SITE}/used-cars/${makeSlug}` },
      ...(model ? [{ "@type": "ListItem", position: 4, name: model, item: url }] : []),
    ],
  };
  const crumbs = model
    ? `<a href="/">EVEEVO</a> › <a href="/used-cars">Used cars by make</a> › <a href="/used-cars/${esc(makeSlug)}">${esc(make)}</a> › ${esc(model)}`
    : `<a href="/">EVEEVO</a> › <a href="/used-cars">Used cars by make</a> › ${esc(make)}`;
  const fuels = fuelSummary(cars);
  return head(pageTitle, desc, url, ogImage, noindex, [itemList, breadcrumb]) +
`<p>${crumbs}</p>
<h1>Used ${esc(label)} for sale</h1>
<div class="box">
<p><strong>${total}</strong> used ${esc(label)}${total === 1 ? "" : "s"} for sale across UK dealers on EVEEVO${esc(priceBit)}.${fuels ? ` ${esc(fuels)}.` : ""}</p>
<p>Prices and photos come straight from the dealers. Mention you found the car on EVEEVO.</p>
</div>
<h2>${total} ${esc(label)}${total === 1 ? "" : "s"} in stock</h2>
<ul class="cars">${cars.map(card).join("\n")}</ul>
${total > cars.length ? `<p>Showing ${cars.length} of ${total}. <a href="/cars">Search all cars on EVEEVO</a></p>` : ""}
<p>${model ? `<a href="/used-cars/${esc(makeSlug)}">See all used ${esc(make)} for sale</a> · ` : ""}<a href="/cars">Browse all new and used cars on EVEEVO</a></p>
</body></html>`;
}

/** /used-cars — every make with live cars. */
export function makeIndexHtml(makes: MakeEntry[]): string {
  const list = [...makes].filter(m => m.n > 0).sort((a, b) => b.n - a.n || a.make.localeCompare(b.make));
  const n = (v: number) => v.toLocaleString("en-GB");
  const totalCars = list.reduce((s, m) => s + m.n, 0);
  const url = `${SITE}/used-cars`;
  const pageTitle = `Used cars by make — ${n(list.length)} brands on EVEEVO | EVEEVO`;
  const desc = `Browse ${n(totalCars)} used cars for sale across UK dealers on EVEEVO by make — ${list.slice(0, 8).map(m => m.make).join(", ")} and more. Electric, hybrid, petrol and diesel.`;
  const itemList = {
    "@context": "https://schema.org", "@type": "ItemList", name: "Used cars by make on EVEEVO", numberOfItems: list.length,
    itemListElement: list.slice(0, 200).map((m, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/used-cars/${m.makeSlug}`, name: m.make })),
  };
  const item = (m: MakeEntry) => `<li><a href="/used-cars/${esc(m.makeSlug)}"><strong>${esc(m.make)}</strong><b>${n(m.n)}</b></a></li>`;
  return head(pageTitle, desc, url, null, false, [itemList]) +
`<p><a href="/">EVEEVO</a> › Used cars by make</p>
<h1>Used cars by make</h1>
<p>${n(totalCars)} used cars for sale across UK dealers on EVEEVO. Pick a make to see every model in stock, with prices and photos.</p>
<ul class="tiles">
${list.map(item).join("\n")}
</ul>
<p><a href="/cars">Search all cars on EVEEVO</a> · <a href="/dealer-cars">Browse by dealer</a></p>
</body></html>`;
}

// ── Sitemap: indexable make + model pages ───────────────────────────────────────

/** URLs for /used-cars, each make, and each make/model with >= MIN_MODEL_CARS cars. */
export function modelSitemapUrls(makes: Map<string, MakeEntry>): string[] {
  const urls = [`${SITE}/used-cars`];
  for (const m of Array.from(makes.values())) {
    if (m.n >= MIN_MODEL_CARS) urls.push(`${SITE}/used-cars/${m.makeSlug}`);
    for (const md of Array.from(m.models.values())) if (md.n >= MIN_MODEL_CARS) urls.push(`${SITE}/used-cars/${m.makeSlug}/${md.modelSlug}`);
  }
  return urls;
}
