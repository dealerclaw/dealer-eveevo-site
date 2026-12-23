// Search-friendly car pages and sitemap.
//
// /cars/:id is a React page, so without JavaScript (Google's first pass, ChatGPT's
// browser, other AI crawlers) it is empty. Here the server puts the car's details,
// a few common questions answered from the car's own data, and schema.org markup
// into the HTML. React's createRoot replaces the content when the app loads, so
// visitors see the normal page. Everything is built from stored data: no AI calls.

import { whatsappLink } from "./sellerContact";

export const SITE = "https://www.eveevo.co.uk";

export type SeoCar = {
  id: number;
  make: string;
  model: string;
  year: number | null;
  price: string | number | null;
  mileage: number | null;
  condition: string | null;
  bodyType: string | null;
  color: string | null;
  fuelType: string | null;
  transmission: string | null;
  batteryCapacity: string | number | null;
  range: number | null;
  realRange: number | null;
  chargingTime: string | null;
  acceleration: string | null;
  power: number | null;
  mainImage: string | null;
  images: unknown;
  description: string | null;
  isAvailable: boolean | null;
  marketplace: string | null;
  postcode: string | null;
  town: string | null;
  updatedAt: Date | string | null;
};

export type SeoDealer = {
  name: string | null;
  city: string | null;
  postcode: string | null;
  phone?: string | null;    // for display, e.g. "0116 123 4567"
  whatsapp?: string | null; // international digits for wa.me
  website?: string | null;  // https URL
  mobile?: string | null;   // for display
  address?: string | null;  // full address, e.g. "Unit 3 Mill Lane, Leicester, LE5 5LB"
  path?: string | null;     // this dealer's page of cars, e.g. /dealer-cars/m-t-cars-10012345
} | null;

export const mapsLink = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** The dealer's address as one line, falling back to town and postcode. */
export function dealerAddress(d: SeoDealer, c?: Pick<SeoCar, "town" | "postcode"> | null): string | null {
  const a = (d?.address ?? "").replace(/\s+/g, " ").replace(/(,\s*)+/g, ", ").replace(/^,\s*|,\s*$/g, "").trim();
  if (a) return a;
  const town = (c?.town || d?.city || "").trim(), pc = (c?.postcode || d?.postcode || "").trim().toUpperCase();
  return [town, pc].filter(Boolean).join(", ") || null;
}

export const telHref = (phone: string) => {
  const d = phone.replace(/[^\d+]/g, "");
  return `tel:${d.startsWith("0") ? "+44" + d.slice(1) : d}`;
};

function contactParts(c: SeoCar, d: SeoDealer): string[] {
  if (!d) return [];
  const parts: string[] = [];
  if (d.phone) parts.push(`call ${d.phone}`);
  if (d.mobile && d.mobile !== d.phone) parts.push(`call or text ${d.mobile}`);
  if (d.whatsapp) parts.push("send a WhatsApp message");
  if (d.website) parts.push(`visit their website (${new URL(d.website).hostname.replace(/^www\./, "")})`);
  return parts;
}

export function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// JSON inside <script type="application/ld+json">: stop "</script>" breaking out.
export function jsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const gbp = (n: number) => `£${Math.round(n).toLocaleString("en-GB")}`;
const miles = (n: number) => `${Math.round(n).toLocaleString("en-GB")} miles`;
const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

export function isPublicCar(c: Pick<SeoCar, "isAvailable" | "marketplace">): boolean {
  return c.isAvailable !== false && (c.marketplace ?? "consumer") === "consumer";
}

export function isElectric(fuel: string | null): boolean {
  const f = (fuel ?? "").toLowerCase();
  return f.includes("electric") && !f.includes("hybrid");
}

export function carTitle(c: Pick<SeoCar, "year" | "make" | "model">): string {
  return clean(`${c.year ?? ""} ${c.make} ${c.model}`);
}

function where(c: SeoCar, d: SeoDealer): string | null {
  const town = clean(c.town) || clean(d?.city);
  const pc = clean(c.postcode) || clean(d?.postcode);
  if (town && pc) return `${town} (${pc.toUpperCase()})`;
  return town || (pc ? pc.toUpperCase() : null);
}

function imageList(c: SeoCar): string[] {
  const out: string[] = [];
  if (c.mainImage) out.push(c.mainImage);
  let imgs = c.images;
  if (typeof imgs === "string") { try { imgs = JSON.parse(imgs); } catch { imgs = []; } }
  if (Array.isArray(imgs)) for (const u of imgs) if (typeof u === "string" && !out.includes(u)) out.push(u);
  return out.filter(u => /^https:\/\//.test(u)).slice(0, 6);
}

export type Faq = { q: string; a: string };

export function carFaqs(c: SeoCar, d: SeoDealer): Faq[] {
  const t = carTitle(c);
  const price = num(c.price);
  const mi = c.mileage != null && c.mileage >= 0 ? c.mileage : null;
  const loc = where(c, d);
  const out: Faq[] = [];
  if (price) out.push({ q: `How much is this ${t}?`, a: `It's listed at ${gbp(price)}.` });
  if (mi != null) out.push({ q: `How many miles has this ${t} done?`, a: mi <= 100 ? `It has ${miles(mi)} on the clock, so it's new or nearly new.` : `It has done ${miles(mi)}.` });
  if (loc || d?.name) out.push({ q: `Where is this ${t}?`, a: [d?.name ? `It's for sale at ${d.name}` : "It's for sale", loc ? ` in ${loc}` : "", "."].join("") });
  if (isElectric(c.fuelType)) {
    const wltp = num(c.range), real = num(c.realRange);
    if (wltp || real) {
      const parts: string[] = [];
      if (wltp) parts.push(`The official (WLTP) range is ${miles(wltp)}`);
      if (real) parts.push(`${wltp ? "a" : "A"} typical real-world range is about ${miles(real)}`);
      out.push({ q: `How far can the ${t} go on a charge?`, a: `${parts.join(", and ")}. Real-world range is an estimate: it is lower in winter and at motorway speeds.` });
    }
    if (clean(c.chargingTime)) out.push({ q: `How long does the ${t} take to charge?`, a: `Charging time: ${clean(c.chargingTime)}. This is an estimate and depends on the charger.` });
  }
  const fuel = clean(c.fuelType), gear = clean(c.transmission);
  if (fuel || gear) out.push({ q: `What fuel and gearbox does it have?`, a: [fuel ? `Fuel: ${fuel}.` : "", gear ? `Gearbox: ${gear}.` : ""].filter(Boolean).join(" ") });
  const contact = contactParts(c, d);
  if (isPublicCar(c) && contact.length) {
    const who = d?.name ?? "the dealer";
    const list = contact.length > 1 ? `${contact.slice(0, -1).join(", ")} or ${contact[contact.length - 1]}` : contact[0];
    out.push({ q: `How do I contact the dealer about this ${t}?`, a: `You can ${list} to reach ${who}. Mention you found it on EVEEVO.` });
  }
  out.push({ q: `Is this ${t} still available?`, a: isPublicCar(c) ? "It's listed as available on EVEEVO. Dealer stock sells quickly, so check with the dealer before you travel." : "It's no longer listed as available on EVEEVO." });
  return out;
}

export function carDescription(c: SeoCar, d: SeoDealer): string {
  const t = carTitle(c);
  const bits: string[] = [];
  const price = num(c.price);
  if (price) bits.push(gbp(price));
  if (c.mileage != null) bits.push(miles(c.mileage));
  if (clean(c.fuelType)) bits.push(clean(c.fuelType).toLowerCase());
  if (clean(c.transmission)) bits.push(clean(c.transmission).toLowerCase());
  const loc = where(c, d);
  return `${c.condition === "new" ? "New" : "Used"} ${t} for sale${loc ? ` in ${loc}` : ""}${bits.length ? `: ${bits.join(", ")}` : ""}. See photos, specs and how to contact the dealer on EVEEVO.`;
}

export function carStructuredData(c: SeoCar, d: SeoDealer, faqs: Faq[]): object[] {
  const url = `${SITE}/cars/${c.id}`;
  const price = num(c.price);
  const car: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": ["Product", "Car"],
    name: carTitle(c),
    url,
    brand: { "@type": "Brand", name: c.make },
    model: c.model,
    itemCondition: c.condition === "new" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
  };
  const imgs = imageList(c);
  if (imgs.length) car.image = imgs;
  if (c.year) car.vehicleModelDate = String(c.year);
  if (c.mileage != null) car.mileageFromOdometer = { "@type": "QuantitativeValue", value: c.mileage, unitCode: "SMI" };
  if (clean(c.fuelType)) car.fuelType = clean(c.fuelType);
  if (clean(c.transmission)) car.vehicleTransmission = clean(c.transmission);
  if (clean(c.bodyType)) car.bodyType = clean(c.bodyType);
  if (clean(c.color)) car.color = clean(c.color);
  if (price) {
    const offer: Record<string, unknown> = {
      "@type": "Offer",
      price: Math.round(price),
      priceCurrency: "GBP",
      availability: isPublicCar(c) ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      url,
    };
    if (d?.name) {
      const addr: Record<string, unknown> = { "@type": "PostalAddress", addressCountry: "GB" };
      const town = clean(c.town) || clean(d.city); if (town) addr.addressLocality = town;
      const pc = clean(c.postcode) || clean(d.postcode); if (pc) addr.postalCode = pc.toUpperCase();
      const seller: Record<string, unknown> = { "@type": "AutoDealer", name: d.name, address: addr };
      if (d.phone) seller.telephone = d.phone;
      if (d.website) seller.url = d.website;
      offer.seller = seller;
    }
    car.offers = offer;
  }
  const out: object[] = [car];
  if (faqs.length) out.push({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  });
  return out;
}

function specRows(c: SeoCar): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  const add = (k: string, v: unknown) => { const s = clean(v == null ? "" : String(v)); if (s) rows.push([k, s]); };
  const price = num(c.price);
  if (price) add("Price", gbp(price));
  if (c.mileage != null) add("Mileage", miles(c.mileage));
  add("Year", c.year);
  add("Condition", c.condition === "new" ? "New" : "Used");
  add("Fuel", c.fuelType);
  add("Gearbox", c.transmission);
  add("Body", c.bodyType);
  add("Colour", c.color);
  if (num(c.batteryCapacity)) add("Battery", `${num(c.batteryCapacity)} kWh`);
  if (num(c.power)) add("Power", `${num(c.power)} kW`);
  add("0-62 mph", c.acceleration);
  return rows;
}

// HTML to inject before </head>.
export function carHead(c: SeoCar, d: SeoDealer): string {
  const t = carTitle(c);
  const desc = carDescription(c, d);
  const url = `${SITE}/cars/${c.id}`;
  const img = imageList(c)[0] ?? `${SITE}/eveevo-logo.png`;
  const faqs = carFaqs(c, d);
  const robots = isPublicCar(c) ? "" : `\n    <meta name="robots" content="noindex" />`;
  return `
    <meta name="description" content="${esc(desc)}" />
    <link rel="canonical" href="${url}" />${robots}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="EVEEVO" />
    <meta property="og:title" content="${esc(t)} | EVEEVO" />
    <meta property="og:description" content="${esc(desc)}" />
    <meta property="og:image" content="${esc(img)}" />
    <meta property="og:url" content="${url}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(t)} | EVEEVO" />
    <meta name="twitter:description" content="${esc(desc)}" />
    <meta name="twitter:image" content="${esc(img)}" />
${carStructuredData(c, d, faqs).map(o => `    <script type="application/ld+json">${jsonLd(o)}</script>`).join("\n")}`;
}

// HTML to put inside <div id="root"> (replaced when the app loads).
function heading(c: SeoCar, d: SeoDealer): string {
  const t = carTitle(c);
  if (!isPublicCar(c)) return `${t} (no longer available)`;
  return d?.name ? `${t} for sale at ${d.name}` : t;
}

export function contactList(d: NonNullable<SeoDealer>, carTitleText: string | null): string[] {
  const links: string[] = [];
  if (d.phone) links.push(`<li>Phone: <a href="${esc(telHref(d.phone))}">${esc(d.phone)}</a></li>`);
  if (d.mobile && d.mobile !== d.phone) links.push(`<li>Mobile: <a href="${esc(telHref(d.mobile))}">${esc(d.mobile)}</a></li>`);
  if (d.whatsapp) links.push(`<li><a href="${esc(carTitleText ? whatsappLink(d.whatsapp, carTitleText) : `https://wa.me/${d.whatsapp}`)}" rel="nofollow">WhatsApp the dealer</a></li>`);
  if (d.website) links.push(`<li>Website: <a href="${esc(d.website)}" rel="nofollow noopener">${esc(new URL(d.website).hostname.replace(/^www\./, ""))}</a></li>`);
  return links;
}

function contactBlock(c: SeoCar, d: SeoDealer): string {
  if (!d) return "";
  const addr = dealerAddress(d, c);
  const links = contactList(d, carTitle(c));
  if (!links.length && !addr && !d.path) return "";
  const parts = [`<h2>${esc(d.name ? `Sold by ${d.name}` : "The dealer")}</h2>`];
  if (addr) parts.push(`<p>${esc(addr)} · <a href="${esc(mapsLink(d.name ? `${d.name}, ${addr}` : addr))}" rel="nofollow noopener">Map</a></p>`);
  if (links.length) parts.push(`<ul>${links.join("")}</ul>`);
  if (d.path) parts.push(`<p><a href="${esc(d.path)}">See all cars from ${esc(d.name ?? "this dealer")}</a></p>`);
  return parts.join("\n");
}

export function carBody(c: SeoCar, d: SeoDealer): string {
  const t = carTitle(c);
  const img = imageList(c)[0];
  const faqs = carFaqs(c, d);
  const descr = clean(c.description).slice(0, 1200);
  return `<main style="max-width:860px;margin:0 auto;padding:24px 16px;font-family:system-ui,sans-serif;color:#1a1a1a">
<p><a href="/">EVEEVO</a> › <a href="/cars">Cars for sale</a></p>
<h1>${esc(heading(c, d))}</h1>
${img ? `<img src="${esc(img)}" alt="${esc(t)}" style="max-width:100%;height:auto;border-radius:8px" />` : ""}
<p>${esc(carDescription(c, d))}</p>
${isPublicCar(c) ? contactBlock(c, d) : (d?.path ? `<p><a href="${esc(d.path)}">See all cars from ${esc(d.name ?? "this dealer")}</a></p>` : "")}
<table>${specRows(c).map(([k, v]) => `<tr><th style="text-align:left;padding-right:16px">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
${descr ? `<h2>About this car</h2><p>${esc(descr)}</p>` : ""}
<h2>Common questions</h2>
${faqs.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("\n")}
<p><a href="/cars">Browse more new and used cars on EVEEVO</a></p>
</main>`;
}

export function injectCar(html: string, c: SeoCar, d: SeoDealer): string {
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(heading(c, d))} | EVEEVO</title>`)
    .replace("</head>", `${carHead(c, d)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${carBody(c, d)}</div>`);
}

// ---- Sitemaps ----

export const SITEMAP_CHUNK = 10000;

const isoDate = (v: Date | string | null | undefined) => {
  const d = v ? new Date(v) : null;
  return d && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null;
};

export function sitemapIndex(carCount: number, now = new Date()): string {
  const parts = Math.max(1, Math.ceil(carCount / SITEMAP_CHUNK));
  const today = now.toISOString().slice(0, 10);
  const maps = [`${SITE}/sitemap-pages.xml`, `${SITE}/sitemap-guides.xml`, `${SITE}/sitemap-dealers.xml`, `${SITE}/sitemap-models.xml`, ...Array.from({ length: parts }, (_, i) => `${SITE}/sitemap-cars-${i + 1}.xml`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${maps.map(u => `  <sitemap><loc>${u}</loc><lastmod>${today}</lastmod></sitemap>`).join("\n")}
</sitemapindex>`;
}

export const STATIC_PAGES = ["/", "/cars", "/used-cars", "/dealer-cars", "/guides", "/dealerclaw-cars", "/chatgpt/support", "/chatgpt/privacy", "/chatgpt/terms", "/chatgpt/demo", "/about", "/faq", "/terms", "/privacy", "/idd", "/complaints", "/regulatory"];

export function urlset(entries: Array<{ loc: string; lastmod?: string | null }>): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(e => `  <url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>`;
}

export function carUrlset(rows: Array<{ id: number; updatedAt: Date | string | null }>): string {
  return urlset(rows.map(r => ({ loc: `${SITE}/cars/${r.id}`, lastmod: isoDate(r.updatedAt) })));
}
