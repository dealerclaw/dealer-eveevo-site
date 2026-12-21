// Server-rendered dealer pages: /dealer-cars/<name-slug>-<sellerId>.
// The dealer's location, contact details and every car of theirs listed on EVEEVO.
// Built only from stored data (no AI). Plain HTML so search engines and AI tools can read it.
import { contactList, dealerAddress, esc, jsonLd, mapsLink, SITE, type SeoDealer } from "./seoCarPages";

export type DealerCar = {
  id: number; make: string; model: string; year: number | null; price: string | number | null;
  mileage: number | null; fuelType: string | null; transmission: string | null; mainImage: string | null;
  town?: string | null; postcode?: string | null;
};

const gbp = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? `£${Math.round(n).toLocaleString("en-GB")}` : ""; };
const title = (c: DealerCar) => `${c.year ?? ""} ${c.make} ${c.model}`.replace(/\s+/g, " ").trim();

export const MAX_DEALER_CARS = 400;

export function dealerPageHtml(d: NonNullable<SeoDealer> & { town?: string | null }, path: string, cars: DealerCar[], total: number): string {
  const name = d.name ?? "Car dealer";
  // Groups list cars at several branches: then no single address, and each car shows its town.
  const places = new Set(cars.map((c) => (c.postcode || c.town || "").toUpperCase()).filter(Boolean));
  const multi = places.size > 1;
  const addr = multi ? null : dealerAddress(d, { town: d.town ?? d.city, postcode: d.postcode });
  const place = multi ? "" : d.town || d.city || "";
  const pageTitle = `${name}${place ? `, ${place}` : ""}: ${total} car${total === 1 ? "" : "s"} for sale | EVEEVO`;
  const desc = `${total} new and used car${total === 1 ? "" : "s"} for sale at ${name}${addr ? `, ${addr}` : ""}. See prices, photos and how to contact the dealer on EVEEVO.`;
  const url = `${SITE}${path}`;
  const contacts = contactList(d, null);
  const fuels = new Map<string, number>();
  for (const c of cars) if (c.fuelType) fuels.set(c.fuelType, (fuels.get(c.fuelType) ?? 0) + 1);
  const dealerLd: Record<string, unknown> = { "@context": "https://schema.org", "@type": "AutoDealer", name, url };
  if (d.phone || d.mobile) dealerLd.telephone = d.phone || d.mobile;
  if (d.website) dealerLd.sameAs = [d.website];
  if (addr) dealerLd.address = { "@type": "PostalAddress", streetAddress: addr, ...(place ? { addressLocality: place } : {}), ...(d.postcode ? { postalCode: d.postcode } : {}), addressCountry: "GB" };
  const listLd = {
    "@context": "https://schema.org", "@type": "ItemList", name: `Cars for sale at ${name}`, numberOfItems: total,
    itemListElement: cars.slice(0, 100).map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/cars/${c.id}`, name: title(c) })),
  };
  const card = (c: DealerCar) => `<li class="car"><a href="/cars/${c.id}">${c.mainImage && /^https:\/\//.test(c.mainImage) ? `<img src="${esc(c.mainImage)}" alt="${esc(title(c))}" loading="lazy">` : ""}<strong>${esc(title(c))}</strong><span>${esc([gbp(c.price), multi ? c.town ?? "" : "", c.mileage != null ? `${c.mileage.toLocaleString("en-GB")} miles` : "", c.fuelType ?? "", c.transmission ?? ""].filter(Boolean).join(" · "))}</span></a></li>`;
  return `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}"><link rel="icon" href="/eveevo-logo.png">
<meta property="og:title" content="${esc(pageTitle)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
${cars[0]?.mainImage ? `<meta property="og:image" content="${esc(cars[0].mainImage)}">` : ""}
<script type="application/ld+json">${jsonLd(dealerLd)}</script>
<script type="application/ld+json">${jsonLd(listLd)}</script>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:1100px;margin:0 auto;padding:20px;color:#1a1a1a;line-height:1.5}a{color:#2E8B57}.logo{height:36px}
.box{background:#f4f8f3;border-radius:12px;padding:16px 20px;margin:16px 0}.box ul{margin:8px 0;padding-left:18px}
.cars{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px}
.car a{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:inherit;border:1px solid #e4e4e4;border-radius:10px;overflow:hidden;padding-bottom:10px;height:100%}
.car img{width:100%;aspect-ratio:4/3;object-fit:cover;background:#eee}.car strong,.car span{padding:0 10px}.car span{color:#555;font-size:14px}</style></head><body>
<p><a href="/"><img class="logo" src="/eveevo-logo.png" alt="EVEEVO"></a></p>
<p><a href="/">EVEEVO</a> › <a href="/cars">Cars for sale</a> › ${esc(name)}</p>
<h1>${esc(name)}</h1>
<div class="box">
${addr ? `<p><strong>Location:</strong> ${esc(addr)} · <a href="${esc(mapsLink(`${name}, ${addr}`))}" rel="nofollow noopener">Open in Google Maps</a></p>` : ""}
${multi ? `<p><strong>Locations:</strong> cars at ${places.size} branches; each car shows its town.</p>` : ""}
${contacts.length ? `<ul>${contacts.join("")}</ul>` : ""}
<p>Mention you found the car on EVEEVO.</p>
</div>
<h2>${total} car${total === 1 ? "" : "s"} for sale at ${esc(name)}</h2>
${fuels.size > 1 ? `<p>${esc(Array.from(fuels.entries()).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${n} ${f.toLowerCase()}`).join(", "))}</p>` : ""}
<ul class="cars">${cars.map(card).join("\n")}</ul>
${total > cars.length ? `<p>Showing ${cars.length} of ${total}. <a href="/cars">Search all cars on EVEEVO</a></p>` : ""}
<p><a href="/cars">Browse more new and used cars on EVEEVO</a></p>
</body></html>`;
}
