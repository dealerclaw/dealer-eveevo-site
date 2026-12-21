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
<p><a href="/">EVEEVO</a> › <a href="/dealer-cars">Car dealers</a> › ${esc(name)}</p>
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

// ── /dealer-cars: every dealer with cars on EVEEVO ─────────────────────────────
export type DirectoryDealer = {
  path: string; name: string; town: string | null; postcode: string | null; cars: number; branches: number;
  phone: boolean; whatsapp: boolean; website: string | null; dealerclaw: boolean;
};

export function dealerDirectoryHtml(rows: DirectoryDealer[]): string {
  const list = [...rows].sort((a, b) => b.cars - a.cars || a.name.localeCompare(b.name));
  const totalCars = list.reduce((s, d) => s + d.cars, 0);
  const n = (v: number) => v.toLocaleString("en-GB");
  const pageTitle = `${n(list.length)} UK car dealers on EVEEVO | EVEEVO`;
  const desc = `Browse ${n(list.length)} UK car dealers with ${n(totalCars)} new and used cars for sale on EVEEVO. Search by name, town or postcode and see each dealer's cars, location and contact details.`;
  const url = `${SITE}/dealer-cars`;
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const listLd = {
    "@context": "https://schema.org", "@type": "ItemList", name: "Car dealers on EVEEVO", numberOfItems: list.length,
    itemListElement: list.slice(0, 200).map((d, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}${d.path}`, name: d.name })),
  };
  const item = (d: DirectoryDealer) => {
    const place = d.branches > 1 ? `${d.branches} branches` : [d.town, d.postcode].filter(Boolean).join(", ");
    const bits = [d.phone && "Phone", d.whatsapp && "WhatsApp", d.website && host(d.website)].filter(Boolean).join(" · ");
    return `<li data-s="${esc(`${d.name} ${d.town ?? ""} ${d.postcode ?? ""}`.toLowerCase())}" data-c="${d.cars}" data-n="${esc(d.name.toLowerCase())}" data-t="${esc((d.town ?? "~").toLowerCase())}" data-dc="${d.dealerclaw ? 1 : 0}"><a href="${esc(d.path)}"><strong>${esc(d.name)}</strong><b>${n(d.cars)} car${d.cars === 1 ? "" : "s"}</b><span>${esc(place)}</span>${bits ? `<small>${esc(bits)}</small>` : ""}</a></li>`;
  };
  return `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}"><link rel="icon" href="/eveevo-logo.png">
<meta property="og:title" content="${esc(pageTitle)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
<script type="application/ld+json">${jsonLd(listLd)}</script>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:1100px;margin:0 auto;padding:20px;color:#1a1a1a;line-height:1.5}a{color:#2E8B57}.logo{height:36px}
.tools{position:sticky;top:0;background:#fff;padding:10px 0;display:flex;flex-wrap:wrap;gap:8px;z-index:1;border-bottom:1px solid #eee}
.tools input,.tools select,.tools button{font:inherit;font-size:16px;min-height:44px;border:1px solid #d6d6d6;border-radius:10px;padding:6px 12px;background:#fff}
.tools input{flex:1 1 240px}.tools button[aria-pressed=true]{background:#2E8B57;color:#fff;border-color:#2E8B57}
.count{color:#555;font-size:14px}
.dealers{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.dealers a{display:grid;grid-template-columns:1fr auto;gap:2px 10px;text-decoration:none;color:inherit;border:1px solid #e4e4e4;border-radius:10px;padding:12px 14px;height:100%}
.dealers a:hover{border-color:#2E8B57}.dealers b{color:#2E8B57;white-space:nowrap}.dealers span,.dealers small{grid-column:1/-1;color:#555;font-size:14px}.dealers small{font-size:13px}</style></head><body>
<p><a href="/"><img class="logo" src="/eveevo-logo.png" alt="EVEEVO"></a></p>
<p><a href="/">EVEEVO</a> › Car dealers</p>
<h1>${n(list.length)} car dealers on EVEEVO</h1>
<p>${n(totalCars)} new and used cars for sale. Pick a dealer to see all their cars, where they are and how to contact them.</p>
<div class="tools"><input id="q" type="search" placeholder="Search name, town or postcode" aria-label="Search dealers">
<button id="dc" aria-pressed="false">DealerClaw dealers</button>
<select id="sort" aria-label="Sort"><option value="c">Most cars</option><option value="n">Name A–Z</option><option value="t">Town A–Z</option></select></div>
<p class="count" id="count">${n(list.length)} dealers</p>
<ul class="dealers" id="list">
${list.map(item).join("\n")}
</ul>
<p><a href="/cars">Browse all cars on EVEEVO</a></p>
<script>{const q=document.getElementById("q"),s=document.getElementById("sort"),b=document.getElementById("dc"),ul=document.getElementById("list"),ct=document.getElementById("count"),li=[...ul.children];
function run(){const t=q.value.trim().toLowerCase(),only=b.getAttribute("aria-pressed")=="true",k=s.value;let v=0;
li.sort(k=="n"?(x,y)=>x.dataset.n.localeCompare(y.dataset.n):k=="t"?(x,y)=>x.dataset.t.localeCompare(y.dataset.t)||x.dataset.n.localeCompare(y.dataset.n):(x,y)=>y.dataset.c-x.dataset.c);
for(const e of li){const show=(!t||e.dataset.s.includes(t))&&(!only||e.dataset.dc=="1");e.hidden=!show;if(show)v++;ul.appendChild(e)}
ct.textContent=v.toLocaleString("en-GB")+" dealer"+(v==1?"":"s")}
q.addEventListener("input",run);s.addEventListener("change",run);b.addEventListener("click",()=>{b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")!="true");run()})}</script>
</body></html>`;
}
