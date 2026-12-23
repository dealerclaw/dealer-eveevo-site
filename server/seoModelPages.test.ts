import { describe, it, expect } from "vitest";
import { buildFacets, listingPageHtml, makeIndexHtml, modelSitemapUrls, slugify, MIN_MODEL_CARS, type ModelCar } from "./_core/seoModelPages";

describe("slugify", () => {
  it("handles real make/model names", () => {
    expect(slugify("Tesla")).toBe("tesla");
    expect(slugify("Model 3")).toBe("model-3");
    expect(slugify("Mercedes-Benz")).toBe("mercedes-benz");
    expect(slugify("ID. Buzz")).toBe("id-buzz");
    expect(slugify("  BMW i4  ")).toBe("bmw-i4");
  });
});

describe("buildFacets", () => {
  const rows = [
    { make: "Tesla", model: "Model 3", n: 12 },
    { make: "Tesla", model: "Model Y", n: 8 },
    { make: "BMW", model: "i4", n: 3 },
    { make: "", model: "X", n: 99 },      // blank make dropped
    { make: "Ford", model: null, n: 2 },  // null model counts to make only
  ];
  const f = buildFacets(rows);
  it("groups models under makes and sums make totals", () => {
    expect(f.get("tesla")!.n).toBe(20);
    expect(f.get("tesla")!.models.get("model-3")!.n).toBe(12);
    expect(f.get("tesla")!.models.get("model-y")!.model).toBe("Model Y");
    expect(f.get("ford")!.n).toBe(2);
    expect(f.get("ford")!.models.size).toBe(0); // null model → no model entry
  });
  it("drops blank makes", () => expect(f.has("")).toBe(false));
});

describe("modelSitemapUrls", () => {
  it("includes only makes/models with >= MIN_MODEL_CARS cars", () => {
    const f = buildFacets([
      { make: "Tesla", model: "Model 3", n: 12 },
      { make: "BMW", model: "i4", n: 1 },      // below threshold → excluded
    ]);
    const urls = modelSitemapUrls(f);
    expect(urls).toContain("https://www.eveevo.co.uk/used-cars");
    expect(urls).toContain("https://www.eveevo.co.uk/used-cars/tesla");
    expect(urls).toContain("https://www.eveevo.co.uk/used-cars/tesla/model-3");
    expect(urls.some(u => u.includes("/bmw/i4"))).toBe(MIN_MODEL_CARS <= 1);
  });
});

describe("listingPageHtml", () => {
  const cars: ModelCar[] = [
    { id: 1, make: "Tesla", model: "Model 3", year: 2022, price: 22995, mileage: 30000, fuelType: "Electric", transmission: "Automatic", mainImage: "https://img/x.jpg", town: "Leeds", postcode: "LS1" },
    { id: 2, make: "Tesla", model: "Model 3", year: 2023, price: 27995, mileage: 12000, fuelType: "Electric", transmission: "Automatic", mainImage: null, town: "Hull", postcode: "HU1" },
  ];
  const html = listingPageHtml({ make: "Tesla", makeSlug: "tesla", model: "Model 3", path: "/used-cars/tesla/model-3", cars, total: 14 });
  it("renders a canonical, title and price range", () => {
    expect(html).toContain('<link rel="canonical" href="https://www.eveevo.co.uk/used-cars/tesla/model-3">');
    expect(html).toContain("Used Tesla Model 3 for sale");
    expect(html).toContain("from £22,995 to £27,995");
    expect(html).toContain("14</strong>");
  });
  it("emits ItemList + BreadcrumbList structured data and links each car", () => {
    expect(html).toContain('"@type":"ItemList"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('href="/cars/1"');
  });
  it("noindexes a thin page (one car)", () => {
    const thin = listingPageHtml({ make: "Tesla", makeSlug: "tesla", model: "Model 3", path: "/used-cars/tesla/model-3", cars: cars.slice(0, 1), total: 1 });
    expect(thin).toContain('name="robots" content="noindex');
  });
});

describe("makeIndexHtml", () => {
  it("lists makes by count with links", () => {
    const f = buildFacets([{ make: "Tesla", model: "Model 3", n: 12 }, { make: "BMW", model: "i4", n: 3 }]);
    const html = makeIndexHtml(Array.from(f.values()));
    expect(html).toContain("Used cars by make");
    expect(html).toContain('href="/used-cars/tesla"');
    expect(html).toContain('"@type":"ItemList"');
  });
});
