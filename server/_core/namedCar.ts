/**
 * Ask Rebecca, strict: when the buyer names a make or model ("Tesla Model 3"), keep only that make
 * and model out of Rebecca's suggestions, not the similar cars she also suggests. Same rules as the
 * app (lib/features/search/named_car.dart) and its lifestyleSearch function (strict.js).
 */
export type Suggested = { make: string; model: string };

/** "ID.3" -> " id 3 ", "ioniq5" -> " ioniq 5 ", "e-Niro" -> " e niro ". */
export function norm(s: string | null | undefined): string {
  const t = String(s ?? "").toLowerCase()
    .replace(/([a-z])([0-9])/g, "$1 $2").replace(/([0-9])([a-z])/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ").trim();
  return ` ${t} `;
}

const MAKE_ALIASES: Record<string, string[]> = { volkswagen: ["vw"], "mercedes benz": ["mercedes", "merc"], "land rover": ["range rover"] };
const GENERIC = new Set(["model", "series", "class", "sport", "line", "plus", "pro", "max", "electric", "hybrid",
  "edition", "new", "the", "car", "cars", "long", "range", "performance", "standard", "van"]);

export function makeNamed(query: string, make: string): boolean {
  const q = norm(query), m = norm(make).trim();
  if (!m) return false;
  const keys = [m, ...(MAKE_ALIASES[m] ?? [])];
  const first = m.split(" ")[0];
  if (first.length >= 3 && !GENERIC.has(first)) keys.push(first);
  return keys.some((k) => q.includes(` ${k} `));
}

export function modelNamed(query: string, model: string): boolean {
  const q = norm(query), m = norm(model).trim();
  if (!m) return false;
  if (q.includes(` ${m} `)) return true;
  if (/[0-9]/.test(m)) return false;
  return m.split(" ").some((w) => w.length >= 4 && !GENERIC.has(w) && q.includes(` ${w} `));
}

/** Rebecca's suggestions the buyer actually named, or all of them if they named none. */
export function strictModels<T extends Suggested>(query: string, suggested: T[]): { named: boolean; models: T[] } {
  const all = suggested.filter((m) => m?.make);
  const byModel = all.filter((m) => modelNamed(query, m.model));
  if (byModel.length) return { named: true, models: byModel };
  const byMake = all.filter((m) => makeNamed(query, m.make));
  if (byMake.length) return { named: true, models: byMake };
  return { named: false, models: all };
}
