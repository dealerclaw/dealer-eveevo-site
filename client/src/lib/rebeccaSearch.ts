/**
 * Rebecca's smart search: turns plain English ("family SUV under £30k with 250 miles range")
 * into the browse page's filters. Runs in the browser, no AI key needed.
 */
const BODY: Record<string, string> = {
  suv: "SUV", crossover: "SUV", "4x4": "SUV", hatch: "Hatchback", hatchback: "Hatchback", saloon: "Saloon", sedan: "Saloon",
  estate: "Estate", wagon: "Estate", coupe: "Coupe", convertible: "Convertible", mpv: "MPV", "people carrier": "MPV", van: "Van",
};
const MAKES = ["Tesla", "BMW", "Audi", "Porsche", "Mercedes", "Ford", "Volkswagen", "VW", "Volvo", "Polestar", "Kia", "Hyundai", "Nissan", "MG", "Renault", "Peugeot", "Vauxhall", "Skoda", "Cupra", "BYD", "Fiat", "Mini", "Jaguar", "Lexus", "Toyota", "Honda", "Smart", "Citroen", "Jeep", "Genesis", "Lotus", "Xpeng", "Zeekr", "Omoda", "Dacia", "Mazda", "Land Rover", "Range Rover"];

export type RebeccaPlan = { href: string; summary: string[] };

const money = (s: string) => {
  const m = s.replace(/,/g, "").match(/£?\s*(\d+(?:\.\d+)?)\s*(k|grand|thousand)?/i);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (m[2] || n < 200) n *= 1000;
  return Math.round(n);
};

export function planSearch(input: string): RebeccaPlan {
  const q = input.trim();
  const low = q.toLowerCase();
  const p = new URLSearchParams();
  const summary: string[] = [];

  if (/\b(petrol|diesel)\b/.test(low)) {
    return { href: `/dealerclaw-cars${q ? `?search=${encodeURIComponent(q)}` : ""}`, summary: ["Petrol & diesel cars"] };
  }

  const under = low.match(/(?:under|below|less than|max(?:imum)?|up to|budget(?: of)?|for)\s*(£?\s*[\d,.]+\s*(?:k|grand|thousand)?)/);
  const over = low.match(/(?:over|above|more than|from|at least)\s*(£\s*[\d,.]+\s*(?:k|grand|thousand)?|[\d,.]+\s*(?:k|grand))/);
  const maxP = under ? money(under[1]) : (low.match(/£\s*[\d,.]+\s*k?/) ? money(low.match(/£\s*[\d,.]+\s*k?/)![0]) : null);
  if (maxP && maxP >= 1000) { p.set("maxPrice", String(maxP)); summary.push(`Up to £${maxP.toLocaleString()}`); }
  const minP = over ? money(over[1]) : null;
  if (minP && minP >= 1000 && (!maxP || minP < maxP)) { p.set("minPrice", String(minP)); summary.push(`From £${minP.toLocaleString()}`); }

  const range = low.match(/(\d{2,3})\s*(?:\+\s*)?(?:miles?|mi)\b(?!\s*(?:on the clock|mileage))/);
  if (range && !/mileage|on the clock|covered/.test(low.slice(Math.max(0, (range.index ?? 0) - 15), (range.index ?? 0) + 30))) {
    p.set("minRange", range[1]); summary.push(`${range[1]}+ miles of range`);
  } else if (/long range|road trip|motorway/.test(low)) { p.set("minRange", "250"); summary.push("Long range (250+ miles)"); }

  const make = MAKES.find((m) => new RegExp(`\\b${m.toLowerCase()}\\b`).test(low));
  const body = Object.keys(BODY).find((k) => new RegExp(`\\b${k}\\b`).test(low));
  const family = /\bfamily|kids|children|dog|school run|boot\b/.test(low);
  if (make) { p.set("search", make === "VW" ? "Volkswagen" : make); summary.push(make); }
  else if (body) { p.set("bodyType", BODY[body]); summary.push(BODY[body]); }
  else if (family) { p.set("bodyType", "SUV"); summary.push("Family-sized (SUV)"); }
  else if (q && !summary.length) { p.set("search", q); summary.push(`“${q}”`); }

  if (/\bhybrid\b/.test(low)) { p.set("fuelType", "Hybrid"); summary.push("Hybrid"); }
  const qs = p.toString();
  return { href: `/browse${qs ? `?${qs}` : ""}`, summary: summary.length ? summary : ["All electric cars"] };
}
