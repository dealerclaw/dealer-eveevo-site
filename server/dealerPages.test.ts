import { describe, expect, it } from "vitest";
import { dealerPath, sellerIdFromKey, dealerSlug } from "../shared/dealerLink";
import { dealerPageHtml } from "./_core/seoDealerPages";
import { injectCar, type SeoCar } from "./_core/seoCarPages";
import { toSiteCar } from "./appCarSync";

describe("dealer links", () => {
  it("builds and reads keys", () => {
    expect(dealerPath("M T Cars", "10012345")).toBe("/dealer-cars/m-t-cars-10012345");
    expect(dealerPath("Euronet Motors", "dealerclaw_5")).toBe("/dealer-cars/euronet-motors-dealerclaw_5");
    expect(sellerIdFromKey("m-t-cars-10012345")).toBe("10012345");
    expect(sellerIdFromKey("euronet-motors-dealerclaw_5")).toBe("dealerclaw_5");
    expect(sellerIdFromKey("x-<script>")).toBeNull();
    expect(dealerPath("X", "")).toBeNull();
    expect(dealerSlug("Café & Co. Ltd")).toBe("cafe-co-ltd");
  });
  it("sync copies dealer id, mobile and address", () => {
    const r = toSiteCar("A", { make: "Kia", model: "EV6", sellerId: "10012345", sellerMobileTel: "07714690814", address: "1 Mill Lane, Leicester, England, LE5 5LB" });
    expect(r).toMatchObject({ sellerId: "10012345", sellerMobile: "07714 690814", sellerAddress: "1 Mill Lane, Leicester, England, LE5 5LB" });
  });
});

const car = (id: number, extra: Partial<any> = {}) => ({ id, make: "Kia", model: "EV6", year: 2023, price: "20000", mileage: 1000, fuelType: "Electric", transmission: "Automatic", mainImage: "https://img/x.jpg", town: "Leicester", postcode: "LE5 5LB", ...extra });

describe("dealer page", () => {
  const d = { name: "M T Cars", city: "Leicester", town: "Leicester", postcode: "LE5 5LB", phone: "01733 309782", mobile: "07714 690814", whatsapp: "447714690814", website: "https://mtcars.co.uk/", address: "1 Mill Lane, Leicester, LE5 5LB" };
  it("shows location, contacts and cars", () => {
    const h = dealerPageHtml(d, "/dealer-cars/m-t-cars-1", [car(1), car(2, { make: "Ford", model: "Focus", fuelType: "Petrol" })], 2);
    expect(h).toContain("<h1>M T Cars</h1>");
    expect(h).toContain("1 Mill Lane, Leicester, LE5 5LB");
    expect(h).toContain("Open in Google Maps");
    expect(h).toContain('href="tel:+441733309782"');
    expect(h).toContain("Mobile:");
    expect(h).toContain("WhatsApp the dealer");
    expect(h).toContain('href="/cars/1"');
    expect(h).toContain('"@type":"AutoDealer"');
    expect(h).toContain("2 cars for sale at M T Cars");
  });
  it("groups with several branches get no single address", () => {
    const h = dealerPageHtml(d, "/dealer-cars/x-1", [car(1), car(2, { town: "Derby", postcode: "DE1 1AA" })], 2);
    expect(h).not.toContain("1 Mill Lane");
    expect(h).toContain("cars at 2 branches");
    expect(h).toContain("Derby");
  });
  it("escapes dealer data", () => {
    const h = dealerPageHtml({ ...d, name: '<b>"X"</b>' }, "/dealer-cars/x-1", [], 0);
    expect(h).not.toContain("<b>");
  });
});

describe("car page dealer section", () => {
  const c: SeoCar = { id: 9, make: "Kia", model: "EV6", year: 2023, price: 20000, mileage: 1000, condition: "used", bodyType: null, color: null, fuelType: "Electric", transmission: null, batteryCapacity: null, range: null, realRange: null, chargingTime: null, acceleration: null, power: null, mainImage: null, images: null, description: null, isAvailable: true, marketplace: "consumer", postcode: "LE5 5LB", town: "Leicester", updatedAt: null };
  const HTML = '<html><head><title>x</title></head><body><div id="root"></div></body></html>';
  it("links to the dealer's other cars with location and mobile", () => {
    const h = injectCar(HTML, c, { name: "M T Cars", city: null, postcode: null, mobile: "07714 690814", address: "1 Mill Lane, Leicester, LE5 5LB", path: "/dealer-cars/m-t-cars-1" });
    expect(h).toContain("<h2>Sold by M T Cars</h2>");
    expect(h).toContain('<a href="/dealer-cars/m-t-cars-1">See all cars from M T Cars</a>');
    expect(h).toContain("1 Mill Lane, Leicester, LE5 5LB");
    expect(h).toContain("Mobile:");
  });
  it("sold cars keep the dealer link but no contacts", () => {
    const h = injectCar(HTML, { ...c, isAvailable: false }, { name: "M T Cars", city: null, postcode: null, mobile: "07714 690814", path: "/dealer-cars/m-t-cars-1" });
    expect(h).toContain("See all cars from M T Cars");
    expect(h).not.toContain("Mobile:");
  });
});

describe("dealer directory", () => {
  it("lists every dealer, biggest first, linking to their page", async () => {
    const { dealerDirectoryHtml } = await import("./_core/seoDealerPages");
    const html = dealerDirectoryHtml([
      { path: "/dealer-cars/small-motors-1", name: "Small Motors", town: "Leeds", postcode: "LS1 1AA", cars: 3, branches: 1, phone: true, whatsapp: false, website: null, dealerclaw: false },
      { path: "/dealer-cars/big-group-2", name: "Big <Group>", town: "Stoke", postcode: null, cars: 1200, branches: 14, phone: true, whatsapp: true, website: "https://www.biggroup.co.uk/", dealerclaw: false },
      { path: "/dealer-cars/dream-motors-dealerclaw_7", name: "Dream Motors", town: "Littlehampton", postcode: "BN17 5AA", cars: 34, branches: 1, phone: false, whatsapp: true, website: null, dealerclaw: true },
    ]);
    expect(html).toContain("<title>3 UK car dealers on EVEEVO | EVEEVO</title>");
    expect(html).toContain("1,237 new and used cars");
    expect(html.indexOf("big-group-2")).toBeLessThan(html.indexOf("dream-motors-dealerclaw_7"));
    expect(html.indexOf("dream-motors-dealerclaw_7")).toBeLessThan(html.indexOf("small-motors-1"));
    expect(html).toContain("Big &lt;Group&gt;");
    expect(html).not.toContain("Big <Group>");
    expect(html).toContain("14 branches");
    expect(html).toContain("Phone · WhatsApp · biggroup.co.uk");
    expect(html).toContain('data-dc="1"');
    expect(html).toContain('"@type":"ItemList"');
  });
});

describe("dealer contact details", () => {
  it("use the value most of the dealer's cars give", async () => {
    const { mostCommon } = await import("./_core/seoRoutes");
    const m = mostCommon([
      { k: "10038395", v: "https://arnoldclark.com/", n: 8290 },
      { k: "10038395", v: "https://parks.uk.com/", n: 3 },
      { k: "10039194", v: "https://stoneacre.co.uk/", n: "1" },
      { k: "10039194", v: "https://bigmotoringworld.co.uk/", n: "4650" },
      { k: "1", v: null, n: 5 },
    ]);
    expect(m.get("10038395")).toBe("https://arnoldclark.com/");
    expect(m.get("10039194")).toBe("https://bigmotoringworld.co.uk/");
    expect(m.has("1")).toBe(false);
  });
});

describe("dealer contact details from a few stray cars", () => {
  it("are ignored when most of the dealer's cars don't have them", async () => {
    const { mostCommon } = await import("./_core/seoRoutes");
    const totals = new Map([["10038395", 8300], ["10021916", 12]]);
    const m = mostCommon([
      { k: "10038395", v: "447700900555", n: 2 },
      { k: "10021916", v: "447700900999", n: 12 },
    ], totals);
    expect(m.has("10038395")).toBe(false);
    expect(m.get("10021916")).toBe("447700900999");
  });
});
