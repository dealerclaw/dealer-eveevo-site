// The /guides pages: one page per common car search ("longest range electric cars",
// "used hybrid cars under £15k", "Tesla Model 3 vs MG4" ...). Each is a filter and a
// sort over the cars actually for sale; the page text is filled in from that stock.
// No AI calls. A page is only listed and indexed when it has at least MIN_GUIDE_CARS cars.

export type Fuel = "electric" | "hybrid" | "petrol" | "diesel";
export type GuideSort =
  | "price" | "priceDesc" | "range" | "accel" | "charge" | "battery" | "rangePerPound" | "mileage" | "newest";

export type GuideFilter = {
  fuel?: Fuel;
  minPrice?: number;
  maxPrice?: number;
  bodies?: string[];          // matched against bodyType
  make?: string;              // exact (case-insensitive)
  makes?: string[];
  model?: string;             // prefix match, e.g. "Model 3" or "3 Series"
  modelExact?: boolean;
  models?: Array<[string, string]>; // [make, model prefix] pairs
  minYear?: number;
  maxMileage?: number;
  minRange?: number;
  maxAccel?: number;          // seconds 0-62
  maxChargeMins?: number;
  towns?: string[];
};

export type Guide = {
  slug: string;
  group: string;
  title: string;      // page heading, phrased as people search
  sort: GuideSort;
  filter: GuideFilter;
  rule?: string;      // how "best" is decided, shown on the page
  compare?: [{ label: string; filter: GuideFilter }, { label: string; filter: GuideFilter }];
  popular?: boolean;  // list the most-stocked models rather than single cars first
};

export const MIN_GUIDE_CARS = 6;

const SUV = ["SUV", "Suv Coupe"];
const FAMILY = ["SUV", "Suv Coupe", "Estate", "MPV"];
const LUXURY = ["Porsche", "BMW", "Mercedes-Benz", "Audi", "Lexus", "Jaguar", "Land Rover", "Volvo", "Polestar", "Genesis", "Maserati", "Bentley"];
const SMALL_EV: Array<[string, string]> = [["MINI", "Hatch"], ["MINI", "Cooper"], ["Fiat", "500"], ["Peugeot", "208"], ["Vauxhall", "Corsa"], ["Renault", "Zoe"], ["Renault", "5"], ["Dacia", "Spring"], ["Honda", "e"], ["Volkswagen", "e-Up"], ["Volkswagen", "ID.3"], ["Cupra", "Born"], ["MG", "MG4"], ["Citroen", "e-C3"], ["Citroen", "C3"], ["Hyundai", "Inster"], ["Smart", "#1"], ["BYD", "Dolphin"], ["Volvo", "EX30"], ["Kia", "EV3"], ["Leapmotor", "T03"]];
const SMALL_HYBRID: Array<[string, string]> = [["Toyota", "Yaris"], ["Toyota", "Aygo"], ["Honda", "Jazz"], ["Renault", "Clio"], ["MG", "MG3"], ["Mazda", "Mazda2"], ["Suzuki", "Swift"], ["Hyundai", "i20"], ["Kia", "Rio"], ["Ford", "Fiesta"], ["Fiat", "500"], ["Fiat", "Panda"], ["Lexus", "LBX"]];
const SMALL_PETROL: Array<[string, string]> = [["Ford", "Fiesta"], ["Volkswagen", "Polo"], ["Volkswagen", "Up"], ["Vauxhall", "Corsa"], ["Toyota", "Aygo"], ["Kia", "Picanto"], ["Hyundai", "i10"], ["Fiat", "500"], ["Fiat", "Panda"], ["MINI", "Hatch"], ["Peugeot", "208"], ["Skoda", "Fabia"], ["Seat", "Ibiza"], ["Renault", "Clio"], ["Suzuki", "Swift"], ["Citroen", "C1"], ["Peugeot", "108"], ["Dacia", "Sandero"]];

const g = (slug: string, group: string, title: string, sort: GuideSort, filter: GuideFilter, extra: Partial<Guide> = {}): Guide =>
  ({ slug, group, title, sort, filter, ...extra });
const k = (n: number) => `£${n / 1000}k`;
const kSlug = (n: number) => `${n / 1000}k`;

const EV = "Electric cars";
const HY = "Hybrid cars";
const PE = "Petrol cars";
const DI = "Diesel cars";
const ALL = "All used cars";
const CITY = "Cars near you";

const guides: Guide[] = [];
const add = (...x: Guide[]) => guides.push(...x);

// ── Electric: range and charging ─────────────────────────────────────────────
add(
  g("longest-range-electric-cars", EV, "Longest range electric cars", "range", { fuel: "electric" }),
  g("electric-cars-300-mile-range", EV, "Electric cars with 300+ miles range", "range", { fuel: "electric", minRange: 300 }),
  g("electric-cars-250-mile-range", EV, "Electric cars with 250+ miles range", "price", { fuel: "electric", minRange: 250 }),
  g("longest-range-electric-car-under-30k", EV, "Longest range electric car under £30k", "range", { fuel: "electric", maxPrice: 30000 }),
  g("longest-range-electric-car-under-20k", EV, "Longest range electric car under £20k", "range", { fuel: "electric", maxPrice: 20000 }),
  g("fastest-charging-electric-cars", EV, "Fastest charging electric cars", "charge", { fuel: "electric" }),
  g("electric-cars-biggest-battery", EV, "Electric cars with the biggest battery", "battery", { fuel: "electric" }),
  g("best-value-electric-cars-range-per-pound", EV, "Best value electric cars: most miles of range per £", "rangePerPound", { fuel: "electric", minRange: 100 },
    { rule: "Ranked by price divided by real-world range: the fewer pounds per mile of range, the higher the car." }),
  g("best-electric-car-for-long-journeys", EV, "Best electric car for long motorway journeys", "range", { fuel: "electric", minRange: 250, maxChargeMins: 35 },
    { rule: "Cars with at least 250 miles of real-world range that rapid charge from 10% to 80% in 35 minutes or less, longest range first." }),
  g("electric-cars-200-miles-range-under-15k", EV, "Electric cars that go 200+ miles for under £15k", "price", { fuel: "electric", minRange: 200, maxPrice: 15000 }),
);
// ── Electric: price ──────────────────────────────────────────────────────────
add(g("cheapest-electric-cars", EV, "Cheapest electric cars for sale", "price", { fuel: "electric" }));
for (const p of [10000, 15000, 20000, 25000, 30000, 40000, 50000])
  add(g(`used-electric-cars-under-${kSlug(p)}`, EV, `Used electric cars under ${k(p)}`, "range", { fuel: "electric", maxPrice: p },
    { rule: "Longest real-world range first." }));
add(g("nearly-new-electric-cars", EV, "Nearly new electric cars", "price", { fuel: "electric", minYear: 2025, maxMileage: 10000 },
  { rule: "Registered in 2025 or later with under 10,000 miles, cheapest first." }));
// ── Electric: type ───────────────────────────────────────────────────────────
add(
  g("best-electric-suv", EV, "Best electric SUV", "rangePerPound", { fuel: "electric", bodies: SUV, minRange: 150 },
    { rule: "Ranked by miles of real-world range per £.", popular: true }),
  g("electric-suv-under-30k", EV, "Electric SUVs under £30k", "range", { fuel: "electric", bodies: SUV, maxPrice: 30000 }),
  g("small-electric-cars", EV, "Best small electric car", "price", { fuel: "electric", models: SMALL_EV }, { popular: true }),
  g("best-electric-family-car", EV, "Best electric family car", "rangePerPound", { fuel: "electric", bodies: FAMILY, minRange: 200 },
    { rule: "SUVs, estates and MPVs with at least 200 miles of real-world range, ranked by range per £.", popular: true }),
  g("electric-estate-cars", EV, "Electric estate cars", "range", { fuel: "electric", bodies: ["Estate"] }),
  g("fastest-electric-cars", EV, "Fastest electric cars, by 0–62", "accel", { fuel: "electric" }),
  g("best-electric-sports-car-under-50k", EV, "Best EV sports car under £50k", "accel", { fuel: "electric", maxPrice: 50000, maxAccel: 5.5 },
    { rule: "Electric cars under £50k that do 0–62 in 5.5 seconds or less, quickest first." }),
  g("luxury-electric-cars", EV, "Luxury electric cars", "range", { fuel: "electric", makes: LUXURY, minPrice: 30000 }, { popular: true }),
  g("electric-hatchbacks-under-20k", EV, "Electric hatchbacks under £20k", "range", { fuel: "electric", bodies: ["Hatchback"], maxPrice: 20000 }),
  g("electric-city-cars-for-new-drivers", EV, "Automatic electric city cars for new drivers", "price", { fuel: "electric", models: SMALL_EV, maxPrice: 15000 }),
);
// ── Electric: models ─────────────────────────────────────────────────────────
const evModels: Array<[string, string, string, string?]> = [
  ["used-tesla-model-3", "Tesla", "Model 3"], ["used-tesla-model-y", "Tesla", "Model Y"],
  ["used-kia-ev6", "Kia", "EV6"], ["used-kia-niro-ev", "Kia", "Niro", "Used Kia Niro EV"],
  ["used-hyundai-ioniq-5", "Hyundai", "IONIQ 5", "Used Hyundai Ioniq 5"], ["used-hyundai-kona-electric", "Hyundai", "Kona", "Used Hyundai Kona Electric"],
  ["used-mg4", "MG", "MG4", "Used MG4"], ["used-mg-zs-ev", "MG", "ZS", "Used MG ZS EV"],
  ["used-vw-id3", "Volkswagen", "ID.3", "Used VW ID.3"], ["used-vw-id4", "Volkswagen", "ID.4", "Used VW ID.4"],
  ["used-bmw-i4", "BMW", "i4"], ["used-bmw-ix", "BMW", "iX", "Used BMW iX"],
  ["used-audi-q4-e-tron", "Audi", "Q4 e-tron"], ["used-polestar-2", "Polestar", "2"],
  ["used-nissan-leaf", "Nissan", "Leaf"], ["used-renault-zoe", "Renault", "Zoe"],
  ["used-peugeot-e-208", "Peugeot", "208", "Used Peugeot e-208"], ["used-vauxhall-corsa-electric", "Vauxhall", "Corsa", "Used Vauxhall Corsa Electric"],
  ["used-byd-atto-3", "BYD", "Atto 3"], ["used-skoda-enyaq", "Skoda", "Enyaq"], ["used-volvo-ex30", "Volvo", "EX30"],
  ["used-cupra-born", "Cupra", "Born"],
];
for (const [slug, make, model, title] of evModels)
  add(g(slug, EV, title ?? `Used ${make} ${model}`, "price", { fuel: "electric", make, model, modelExact: ["iX", "2", "ZS"].includes(model) }));
add(g("cheapest-tesla", EV, "Cheapest Tesla for sale", "price", { fuel: "electric", make: "Tesla" }));
// ── Electric: head-to-heads ──────────────────────────────────────────────────
const vs = (slug: string, group: string, a: [string, GuideFilter], b: [string, GuideFilter], title?: string): Guide =>
  g(slug, group, title ?? `${a[0]} vs ${b[0]}`, "price", {}, { compare: [{ label: a[0], filter: a[1] }, { label: b[0], filter: b[1] }] });
const ev = (make: string, model: string, modelExact = false): GuideFilter => ({ fuel: "electric", make, model, modelExact });
const hy = (make: string, model: string, modelExact = false): GuideFilter => ({ fuel: "hybrid", make, model, modelExact });
add(
  vs("tesla-model-3-vs-mg4", EV, ["Tesla Model 3", ev("Tesla", "Model 3")], ["MG4", ev("MG", "MG4")]),
  vs("tesla-model-y-vs-kia-ev6", EV, ["Tesla Model Y", ev("Tesla", "Model Y")], ["Kia EV6", ev("Kia", "EV6")]),
  vs("hyundai-ioniq-5-vs-kia-ev6", EV, ["Hyundai Ioniq 5", ev("Hyundai", "IONIQ 5")], ["Kia EV6", ev("Kia", "EV6")]),
  vs("vw-id3-vs-mg4", EV, ["VW ID.3", ev("Volkswagen", "ID.3")], ["MG4", ev("MG", "MG4")]),
  vs("nissan-leaf-vs-renault-zoe", EV, ["Nissan Leaf", ev("Nissan", "Leaf")], ["Renault Zoe", ev("Renault", "Zoe")]),
  vs("electric-vs-hybrid", EV, ["electric cars", { fuel: "electric" }], ["hybrid cars", { fuel: "hybrid" }], "Electric vs hybrid: prices and stock compared"),
);

// ── Hybrid ───────────────────────────────────────────────────────────────────
for (const p of [8000, 10000, 15000, 20000, 30000])
  add(g(`used-hybrid-cars-under-${kSlug(p)}`, HY, `Used hybrid cars under ${k(p)}`, "newest", { fuel: "hybrid", maxPrice: p },
    { rule: "Newest first." }));
add(
  g("best-hybrid-cars", HY, "Best hybrid cars", "newest", { fuel: "hybrid" }, { popular: true }),
  g("nearly-new-hybrid-cars", HY, "Nearly new hybrid cars", "price", { fuel: "hybrid", minYear: 2025, maxMileage: 10000 },
    { rule: "Registered in 2025 or later with under 10,000 miles, cheapest first." }),
  g("low-mileage-hybrid-cars", HY, "Low mileage hybrid cars", "mileage", { fuel: "hybrid" }),
  g("small-hybrid-cars", HY, "Small hybrid cars", "price", { fuel: "hybrid", models: SMALL_HYBRID }, { popular: true }),
  g("hybrid-hatchbacks", HY, "Hybrid hatchbacks", "newest", { fuel: "hybrid", bodies: ["Hatchback"] }, { popular: true }),
  g("hybrid-suvs", HY, "Hybrid SUVs", "newest", { fuel: "hybrid", bodies: SUV }, { popular: true }),
  g("hybrid-suv-under-20k", HY, "Hybrid SUVs under £20k", "newest", { fuel: "hybrid", bodies: SUV, maxPrice: 20000 }),
  g("hybrid-estate-cars", HY, "Hybrid estate cars", "newest", { fuel: "hybrid", bodies: ["Estate"] }, { popular: true }),
  g("hybrid-family-cars", HY, "Hybrid family cars", "newest", { fuel: "hybrid", bodies: FAMILY }, { popular: true }),
  g("luxury-hybrid-cars", HY, "Luxury hybrid cars", "newest", { fuel: "hybrid", makes: LUXURY, minPrice: 30000 }, { popular: true }),
);
const hyModels: Array<[string, string, string, string?, boolean?]> = [
  ["used-toyota-yaris-hybrid", "Toyota", "Yaris", "Used Toyota Yaris Hybrid", true], ["used-toyota-yaris-cross-hybrid", "Toyota", "Yaris Cross", "Used Toyota Yaris Cross Hybrid"],
  ["used-toyota-corolla-hybrid", "Toyota", "Corolla", "Used Toyota Corolla Hybrid"], ["used-toyota-c-hr-hybrid", "Toyota", "C-HR", "Used Toyota C-HR Hybrid"],
  ["used-toyota-rav4-hybrid", "Toyota", "RAV4", "Used Toyota RAV4 Hybrid"], ["used-toyota-prius", "Toyota", "Prius"],
  ["used-honda-jazz-hybrid", "Honda", "Jazz", "Used Honda Jazz Hybrid"], ["used-lexus-nx", "Lexus", "NX", "Used Lexus NX", true],
  ["used-kia-niro-hybrid", "Kia", "Niro", "Used Kia Niro Hybrid"], ["used-hyundai-tucson-hybrid", "Hyundai", "Tucson", "Used Hyundai Tucson Hybrid"],
  ["used-renault-clio-e-tech", "Renault", "Clio", "Used Renault Clio E-Tech"], ["used-ford-kuga-hybrid", "Ford", "Kuga", "Used Ford Kuga Hybrid"],
  ["used-suzuki-vitara-hybrid", "Suzuki", "Vitara", "Used Suzuki Vitara Hybrid"], ["used-kia-sportage-hybrid", "Kia", "Sportage", "Used Kia Sportage Hybrid"],
  ["used-nissan-qashqai-hybrid", "Nissan", "Qashqai", "Used Nissan Qashqai e-Power and hybrid"],
];
for (const [slug, make, model, title, exact] of hyModels)
  add(g(slug, HY, title ?? `Used ${make} ${model}`, "price", { fuel: "hybrid", make, model, modelExact: !!exact }));
add(
  vs("toyota-corolla-vs-honda-civic-hybrid", HY, ["Toyota Corolla Hybrid", hy("Toyota", "Corolla")], ["Honda Civic Hybrid", hy("Honda", "Civic")]),
  vs("toyota-yaris-hybrid-vs-honda-jazz", HY, ["Toyota Yaris Hybrid", hy("Toyota", "Yaris", true)], ["Honda Jazz Hybrid", hy("Honda", "Jazz")]),
  vs("hybrid-vs-diesel", HY, ["hybrid cars", { fuel: "hybrid" }], ["diesel cars", { fuel: "diesel" }], "Hybrid vs diesel: prices and stock compared"),
  vs("hybrid-vs-electric", HY, ["hybrid cars", { fuel: "hybrid" }], ["electric cars", { fuel: "electric" }], "Hybrid vs electric: which suits you?"),
);

// ── Petrol ───────────────────────────────────────────────────────────────────
for (const p of [3000, 5000, 10000, 15000, 20000])
  add(g(`used-petrol-cars-under-${p >= 10000 ? kSlug(p) : p}`, PE, `Used petrol cars under £${p.toLocaleString("en-GB")}`, "newest", { fuel: "petrol", maxPrice: p }, { rule: "Newest first." }));
add(
  g("nearly-new-petrol-cars", PE, "Nearly new petrol cars", "price", { fuel: "petrol", minYear: 2025 }),
  g("low-mileage-petrol-cars", PE, "Low mileage petrol cars", "mileage", { fuel: "petrol" }),
  g("automatic-petrol-cars-under-10k", PE, "Automatic petrol cars under £10k", "newest", { fuel: "petrol", maxPrice: 10000 }),
  g("small-petrol-cars-for-new-drivers", PE, "Small petrol cars for new drivers", "price", { fuel: "petrol", models: SMALL_PETROL }),
  g("petrol-hatchbacks-under-8k", PE, "Petrol hatchbacks under £8k", "newest", { fuel: "petrol", bodies: ["Hatchback"], maxPrice: 8000 }),
  g("petrol-suvs-under-15k", PE, "Petrol SUVs under £15k", "newest", { fuel: "petrol", bodies: SUV, maxPrice: 15000 }),
  g("petrol-estate-cars", PE, "Petrol estate cars", "newest", { fuel: "petrol", bodies: ["Estate"] }),
  g("petrol-convertibles", PE, "Petrol convertibles", "newest", { fuel: "petrol", bodies: ["Convertible"] }),
  g("petrol-coupes-and-sports-cars", PE, "Petrol coupés and sports cars", "newest", { fuel: "petrol", bodies: ["Coupe", "Convertible"] }),
);
const peModels: Array<[string, string, boolean?]> = [
  ["Ford", "Fiesta"], ["Ford", "Focus"], ["Ford", "Puma"], ["Volkswagen", "Polo"], ["Volkswagen", "Golf"], ["Vauxhall", "Corsa"],
  ["Toyota", "Aygo"], ["Kia", "Picanto"], ["Hyundai", "i10"], ["Fiat", "500", true], ["MINI", "Hatch"], ["Nissan", "Juke"],
  ["Mazda", "MX-5"], ["Audi", "A3"], ["BMW", "1 Series"], ["Mercedes-Benz", "A-Class"],
];
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
for (const [make, model, exact] of peModels)
  add(g(`used-${slugify(make === "Volkswagen" ? "VW" : make)}-${slugify(model)}-petrol`, PE, `Used ${make === "Volkswagen" ? "VW" : make} ${model} petrol`, "price", { fuel: "petrol", make, model, modelExact: !!exact }));
add(
  vs("ford-fiesta-vs-vw-polo", PE, ["Ford Fiesta", { fuel: "petrol", make: "Ford", model: "Fiesta" }], ["VW Polo", { fuel: "petrol", make: "Volkswagen", model: "Polo" }]),
  vs("vw-golf-vs-ford-focus", PE, ["VW Golf", { fuel: "petrol", make: "Volkswagen", model: "Golf" }], ["Ford Focus", { fuel: "petrol", make: "Ford", model: "Focus" }]),
);

// ── Diesel ───────────────────────────────────────────────────────────────────
for (const p of [5000, 10000, 15000, 20000])
  add(g(`used-diesel-cars-under-${p >= 10000 ? kSlug(p) : p}`, DI, `Used diesel cars under £${p.toLocaleString("en-GB")}`, "newest", { fuel: "diesel", maxPrice: p }, { rule: "Newest first." }));
add(
  g("low-mileage-diesel-cars", DI, "Low mileage diesel cars", "mileage", { fuel: "diesel" }),
  g("automatic-diesel-cars", DI, "Automatic diesel cars", "newest", { fuel: "diesel" }),
  g("diesel-estate-cars", DI, "Diesel estate cars", "newest", { fuel: "diesel", bodies: ["Estate"] }),
  g("diesel-suvs-under-15k", DI, "Diesel SUVs under £15k", "newest", { fuel: "diesel", bodies: SUV, maxPrice: 15000 }),
  g("diesel-suvs-under-25k", DI, "Diesel SUVs under £25k", "newest", { fuel: "diesel", bodies: SUV, maxPrice: 25000 }),
  g("diesel-family-cars", DI, "Diesel family cars", "newest", { fuel: "diesel", bodies: FAMILY }),
);
const diModels: Array<[string, string]> = [
  ["BMW", "3 Series"], ["BMW", "5 Series"], ["Audi", "A4"], ["Audi", "A6"], ["Mercedes-Benz", "C-Class"], ["Mercedes-Benz", "E-Class"],
  ["Skoda", "Octavia"], ["Skoda", "Superb"], ["Volkswagen", "Passat"], ["Nissan", "Qashqai"], ["Land Rover", "Discovery Sport"],
  ["Land Rover", "Range Rover Evoque"], ["Volvo", "XC60"], ["Kia", "Sportage"],
];
for (const [make, model] of diModels)
  add(g(`used-${slugify(make)}-${slugify(model)}-diesel`, DI, `Used ${make} ${model} diesel`, "price", { fuel: "diesel", make, model }));
add(
  vs("skoda-octavia-vs-vw-golf-estate", DI, ["Skoda Octavia Estate", { fuel: "diesel", make: "Skoda", model: "Octavia", bodies: ["Estate"] }], ["VW Golf Estate", { fuel: "diesel", make: "Volkswagen", model: "Golf", bodies: ["Estate"] }]),
  vs("bmw-3-series-vs-audi-a4", DI, ["BMW 3 Series", { fuel: "diesel", make: "BMW", model: "3 Series" }], ["Audi A4", { fuel: "diesel", make: "Audi", model: "A4" }]),
);

// ── All fuels ────────────────────────────────────────────────────────────────
add(
  g("cheap-used-cars-under-3000", ALL, "Cheap used cars under £3,000", "newest", { maxPrice: 3000 }),
  g("used-cars-under-5000", ALL, "Used cars under £5,000", "newest", { maxPrice: 5000 }),
  g("used-cars-under-10000", ALL, "Used cars under £10,000", "newest", { maxPrice: 10000 }),
  g("best-used-family-car", ALL, "Best used family car", "newest", { bodies: FAMILY }, { popular: true }),
  g("used-suvs-under-15k", ALL, "Used SUVs under £15k", "newest", { bodies: SUV, maxPrice: 15000 }),
  g("automatic-cars-under-10k", ALL, "Automatic cars under £10k", "newest", { maxPrice: 10000 }),
  g("low-mileage-used-cars", ALL, "Low mileage used cars", "mileage", {}),
  g("nearly-new-cars-under-20k", ALL, "Nearly new cars under £20k", "price", { minYear: 2025, maxPrice: 20000 }),
  g("convertibles-under-10k", ALL, "Convertibles under £10k", "newest", { bodies: ["Convertible"], maxPrice: 10000 }),
);
const allModels: Array<[string, string, string, string?]> = [
  ["used-ford-puma", "Ford", "Puma"], ["used-vw-golf", "Volkswagen", "Golf"], ["used-ford-fiesta", "Ford", "Fiesta"],
  ["used-nissan-qashqai", "Nissan", "Qashqai"], ["used-range-rover-evoque", "Land Rover", "Range Rover Evoque", "Used Range Rover Evoque"],
  ["used-mercedes-a-class", "Mercedes-Benz", "A-Class"], ["used-bmw-3-series", "BMW", "3 Series"],
];
for (const [slug, make, model, title] of allModels)
  add(g(slug, ALL, title ?? `Used ${make === "Volkswagen" ? "VW" : make === "Mercedes-Benz" ? "Mercedes" : make} ${model}`, "price", { make, model }));

// ── Near you ─────────────────────────────────────────────────────────────────
const CITIES: Record<string, string[]> = {
  London: ["London"], Manchester: ["Manchester", "Salford", "Stockport", "Trafford", "Oldham", "Bolton", "Bury", "Rochdale", "Wigan", "Altrincham"],
  Birmingham: ["Birmingham", "Solihull", "Sutton Coldfield", "West Bromwich", "Walsall", "Wolverhampton", "Dudley"],
  Glasgow: ["Glasgow", "Paisley", "East Kilbride", "Motherwell", "Hamilton", "Clydebank"], Leeds: ["Leeds", "Wakefield", "Bradford"],
  Bristol: ["Bristol"], Liverpool: ["Liverpool", "Birkenhead", "Wirral", "St Helens", "Bootle"],
  Newcastle: ["Newcastle", "Newcastle upon Tyne", "Gateshead", "Sunderland"], Sheffield: ["Sheffield", "Rotherham"],
  Edinburgh: ["Edinburgh", "Livingston", "Broxburn", "Musselburgh"],
};
for (const c of ["London", "Manchester", "Birmingham", "Glasgow", "Leeds"])
  add(g(`used-electric-cars-${slugify(c)}`, CITY, `Used electric cars in ${c}`, "price", { fuel: "electric", towns: CITIES[c] }));
for (const c of ["Bristol", "Liverpool", "Newcastle", "Sheffield", "Edinburgh"])
  add(g(`used-cars-${slugify(c)}`, CITY, `Used cars in ${c}`, "price", { towns: CITIES[c] }));

export const GUIDES: readonly Guide[] = guides;
export const GUIDE_BY_SLUG = new Map(guides.map((x) => [x.slug, x]));
export const GUIDE_GROUPS = [EV, HY, PE, DI, ALL, CITY];
