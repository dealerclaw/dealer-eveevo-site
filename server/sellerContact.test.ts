import { describe, expect, it } from "vitest";
import { cleanPhone, cleanWebsite, cleanWhatsapp } from "./_core/sellerContact";
import { toSiteCar } from "./appCarSync";
import { injectCar, carFaqs, type SeoCar } from "./_core/seoCarPages";

describe("seller contact clean-up", () => {
  it("phones", () => {
    expect(cleanPhone("0116 123 4567")).toBe("0116 123 4567");
    expect(cleanPhone("123")).toBeNull();
    expect(cleanPhone("")).toBeNull();
  });
  it("whatsapp", () => {
    expect(cleanWhatsapp("07711 900123")).toBe("447711900123");
    expect(cleanWhatsapp("+44 7711 900123")).toBe("447711900123");
    expect(cleanWhatsapp("", "https://wa.me/447711900123?text=hi")).toBe("447711900123");
    expect(cleanWhatsapp("447904604258")).toBeNull(); // DealerClaw's shared line, not the dealer's
    expect(cleanWhatsapp("", "https://wa.me/447904604258?text=x")).toBeNull();
    expect(cleanWhatsapp("12345")).toBeNull();
  });
  it("websites", () => {
    expect(cleanWebsite("www.testmotors.co.uk")).toBe("https://www.testmotors.co.uk/");
    expect(cleanWebsite("http://testmotors.co.uk/cars")).toBe("http://testmotors.co.uk/cars");
    expect(cleanWebsite("javascript:alert(1)")).toBeNull();
    expect(cleanWebsite("not a site")).toBeNull();
  });
  it("sync copies the seller from the app's car", () => {
    const r = toSiteCar("abc", { make: "Kia", model: "EV6", sellerName: "Test Motors", sellerPrimaryTel: "0116 123 4567", sellerWhatAppTel: "07711900123", sellerWebsite: "testmotors.co.uk" });
    expect(r).toMatchObject({ sellerName: "Test Motors", sellerPhone: "0116 123 4567", sellerWhatsapp: "447711900123", sellerWebsite: "https://testmotors.co.uk/" });
    const dc = toSiteCar("dc_1", { make: "Kia", model: "EV6", dealerWhatsAppUrl: "https://wa.me/447904604258?text=x" });
    expect(dc.sellerWhatsapp).toBeNull();
  });
});

describe("car page contact details", () => {
  const car: SeoCar = {
    id: 9, make: "Kia", model: "EV6", year: 2023, price: 20000, mileage: 1000, condition: "used", bodyType: null, color: null,
    fuelType: "Electric", transmission: null, batteryCapacity: null, range: null, realRange: null, chargingTime: null,
    acceleration: null, power: null, mainImage: null, images: null, description: null, isAvailable: true,
    marketplace: "consumer", postcode: "LE5 5LB", town: "Leicester", updatedAt: null,
  };
  const dealer = { name: "Test Motors", city: null, postcode: null, phone: "0116 123 4567", whatsapp: "447711900123", website: "https://www.testmotors.co.uk/" };
  const HTML = '<html><head><title>x</title></head><body><div id="root"></div></body></html>';
  it("shows name, phone, WhatsApp and website", () => {
    const h = injectCar(HTML, car, dealer);
    expect(h).toContain("<title>2023 Kia EV6 for sale at Test Motors | EVEEVO</title>");
    expect(h).toContain('<a href="tel:+441161234567">0116 123 4567</a>');
    expect(h).toContain("https://wa.me/447711900123?text=Hi%2C%20I%20found%20the%202023%20Kia%20EV6%20on%20EVEEVO.");
    expect(h).toContain(">testmotors.co.uk</a>");
    expect(h).toContain('"telephone":"0116 123 4567"');
    expect(carFaqs(car, dealer).some(f => f.q.startsWith("How do I contact the dealer"))).toBe(true);
  });
  it("hides contact details for sold cars", () => {
    const h = injectCar(HTML, { ...car, isAvailable: false }, dealer);
    expect(h).not.toContain("tel:");
    expect(h).not.toContain("wa.me");
  });
  it("no contact section without details", () => {
    const h = injectCar(HTML, car, { name: "Test Motors", city: null, postcode: null });
    expect(h).not.toContain("Contact Test Motors");
    expect(h).toContain("for sale at Test Motors");
  });
});
