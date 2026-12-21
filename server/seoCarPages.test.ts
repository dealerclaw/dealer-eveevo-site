import { describe, expect, it } from "vitest";
import { carFaqs, carUrlset, injectCar, jsonLd, sitemapIndex, type SeoCar } from "./_core/seoCarPages";

const base: SeoCar = {
  id: 42, make: "Kia", model: "EV6 GT-Line", year: 2023, price: "27995.00", mileage: 12000,
  condition: "used", bodyType: "SUV", color: "Grey", fuelType: "Electric", transmission: "Automatic",
  batteryCapacity: "77.40", range: 328, realRange: 270, chargingTime: "18 min 10-80% (rapid)",
  acceleration: "7.3s", power: 168, mainImage: "https://img.example/1.jpg", images: ["https://img.example/2.jpg"],
  description: "One owner.", isAvailable: true, marketplace: "consumer", postcode: "le5 5lb", town: "Leicester",
  updatedAt: new Date("2026-12-20T10:00:00Z"),
};
const dealer = { name: "Test Motors", city: "Leicester", postcode: "LE5 5LB" };
const HTML = '<html><head><title>EVEEVO - Smart, Easy, Electric EVs</title></head><body><div id="root"></div></body></html>';

describe("car SEO page", () => {
  it("renders title, content, canonical and markup", () => {
    const h = injectCar(HTML, base, dealer);
    expect(h).toContain("<title>2023 Kia EV6 GT-Line for sale at Test Motors | EVEEVO</title>");
    expect(h).toContain('<link rel="canonical" href="https://www.eveevo.co.uk/cars/42" />');
    expect(h).toContain("<h1>2023 Kia EV6 GT-Line for sale at Test Motors</h1>");
    expect(h).toContain('"@type":["Product","Car"]');
    expect(h).toContain('"price":27995');
    expect(h).toContain('"@type":"FAQPage"');
    expect(h).toContain("Leicester (LE5 5LB)");
    expect(h).not.toContain("noindex");
  });
  it("answers range and charging only for electric cars", () => {
    const ev = carFaqs(base, dealer).map(f => f.q).join("|");
    expect(ev).toMatch(/go on a charge/);
    expect(ev).toMatch(/take to charge/);
    const petrol = carFaqs({ ...base, fuelType: "Petrol" }, dealer).map(f => f.q).join("|");
    expect(petrol).not.toMatch(/charge/);
    const phev = carFaqs({ ...base, fuelType: "Plug-in Hybrid Electric" }, dealer).map(f => f.q).join("|");
    expect(phev).not.toMatch(/charge/);
  });
  it("escapes dealer data", () => {
    const h = injectCar(HTML, { ...base, model: 'X<script>alert(1)</script>' }, { ...dealer, name: 'A "B" & <C>' });
    expect(h).not.toContain("<script>alert(1)</script>");
    expect(h).toContain("A &quot;B&quot; &amp; &lt;C&gt;");
    expect(jsonLd({ a: "</script>" })).not.toContain("</script>");
  });
  it("marks unavailable cars noindex and sold out", () => {
    const h = injectCar(HTML, { ...base, isAvailable: false }, dealer);
    expect(h).toContain('<meta name="robots" content="noindex" />');
    expect(h).toContain("SoldOut");
    expect(h).toContain("no longer listed as available");
    expect(h).toContain("<title>2023 Kia EV6 GT-Line (no longer available) | EVEEVO</title>");
  });
  it("copes with missing data", () => {
    const h = injectCar(HTML, { ...base, price: null, mileage: null, mainImage: null, images: null, fuelType: null, transmission: null, town: null, postcode: null, description: null }, null);
    expect(h).toContain("<h1>2023 Kia EV6 GT-Line</h1>");
    expect(h).not.toContain('"offers"');
  });
  it("builds sitemaps", () => {
    const idx = sitemapIndex(25001, new Date("2026-12-21T00:00:00Z"));
    expect(idx).toContain("sitemap-cars-3.xml");
    expect(idx).not.toContain("sitemap-cars-4.xml");
    expect(idx).toContain("sitemap-pages.xml");
    expect(carUrlset([{ id: 7, updatedAt: "2026-12-01T00:00:00Z" }])).toContain("<url><loc>https://www.eveevo.co.uk/cars/7</loc><lastmod>2026-12-01</lastmod></url>");
  });
});
