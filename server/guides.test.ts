import { describe, expect, it } from "vitest";
import { GUIDES, GUIDE_GROUPS, MIN_GUIDE_CARS } from "./_core/guideDefs";
import { guideIndexHtml, guidePageHtml, topPick, type GuideCar } from "./_core/seoGuides";

const car = (o: Partial<GuideCar> = {}): GuideCar => ({
  id: 7, make: "Tesla", model: "Model 3", year: 2022, price: "21995", mileage: 30100, fuelType: "Electric", bodyType: "Saloon",
  realRange: 310, acceleration: "4.4s 0-62mph", chargingTime: "27 min rapid charge (10-80%)", batteryCapacity: "75", mainImage: "https://x/y.jpg",
  town: "Leeds", sellerName: "M T Cars", ...o,
});

describe("guide definitions", () => {
  it("have unique slugs, known groups and URL-safe slugs", () => {
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length);
    for (const g of GUIDES) {
      expect(GUIDE_GROUPS).toContain(g.group);
      expect(g.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    expect(GUIDES.length).toBeGreaterThan(150);
  });
});

describe("top pick sentence", () => {
  it("names the car and the measure the guide is sorted by", () => {
    expect(topPick("range", car())).toBe("The longest range car here is the 2022 Tesla Model 3, with 310 miles of real-world range, at £21,995 from M T Cars in Leeds.");
    expect(topPick("accel", car())).toContain("0–62 mph in 4.4 seconds");
    expect(topPick("charge", car())).toContain("10–80% in about 27 minutes");
    expect(topPick("rangePerPound", car())).toContain("about £71 per mile of range");
    expect(topPick("price", car())).toBe("The cheapest is the 2022 Tesla Model 3, at £21,995 from M T Cars in Leeds.");
    expect(topPick("range", undefined)).toBeNull();
  });
});

describe("guide page", () => {
  const gd = GUIDES.find((g) => g.slug === "longest-range-electric-cars")!;
  const stats = { n: 37152, minPrice: 2499, avgPrice: 26216, maxRange: 445, avgMileage: 19267 };
  it("answers from the stock, lists the cars and marks up FAQs", () => {
    const html = guidePageHtml(gd, { stats, cars: [car({ make: "BMW <i>", model: "i3", realRange: 445 })], popular: [] },
      [{ slug: "cheapest-electric-cars", title: "Cheapest electric cars for sale", n: 37627 }], new Date("2026-12-21T12:00:00Z"));
    expect(html).toContain("<title>Longest range electric cars (December 2026) | EVEEVO</title>");
    expect(html).toContain("There are 37,152 cars matching");
    expect(html).toContain("445 miles of real-world range");
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('href="/cars/7"');
    expect(html).toContain('href="/guides/cheapest-electric-cars"');
    expect(html).toContain('<link rel="canonical" href="https://www.eveevo.co.uk/guides/longest-range-electric-cars">');
    expect(html).not.toContain("BMW <i>");
  });
  it("says so plainly when nothing matches", () => {
    const html = guidePageHtml(gd, { stats: { n: 0, minPrice: null, avgPrice: null, maxRange: null, avgMileage: null }, cars: [], popular: [] }, []);
    expect(html).toContain("There are no cars matching");
    expect(html).not.toContain("FAQPage");
  });
  it("compares two models side by side", () => {
    const vs = GUIDES.find((g) => g.slug === "tesla-model-3-vs-mg4")!;
    const html = guidePageHtml(vs, { stats, cars: [], popular: [], side: [
      { stats: { n: 839, minPrice: 11495, avgPrice: 21994, maxRange: 360, avgMileage: 43852 }, cars: [car()] },
      { stats: { n: 1336, minPrice: 9599, avgPrice: 16374, maxRange: 260, avgMileage: 18853 }, cars: [car({ id: 8, make: "MG", model: "MG4" })] },
    ] }, []);
    expect(html).toContain("839 Tesla Model 3 for sale from £11,495");
    expect(html).toContain("the MG4 starts cheaper");
    expect(html).toContain("360 miles for the Tesla Model 3 and 260 miles for the MG4");
  });
});

describe("guide index", () => {
  it("groups the live guides", () => {
    const html = guideIndexHtml([{ slug: "longest-range-electric-cars", title: "Longest range electric cars", group: "Electric cars", n: 100 }]);
    expect(html).toContain("<h2>Electric cars</h2>");
    expect(html).not.toContain("<h2>Diesel cars</h2>");
    expect(MIN_GUIDE_CARS).toBe(6);
  });
});
