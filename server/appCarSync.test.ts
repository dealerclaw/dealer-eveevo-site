import { describe, it, expect } from "vitest";
import { toSiteCar, tidyMake } from "./appCarSync";

describe("app car mapping", () => {
  it("maps a OneAuto EV with the app's field names", () => {
    const r = toSiteCar("abc", {
      make: "PORSCHE", model: "Taycan", year: 2021, price: 49990, mileage: 27500, condition: "Used",
      fuel: "Electric", trans: "Automatic", bodyType: "Estate", CarColour: "Black", Range_Real: 245,
      Battery_Capacity_Full: 93.4, Fastcharge_ChargeTime: 17, Performance_Acceleration: 2.8, Vehicle_ID: 1116,
      photoURLs: ["https://cdn.test/1.jpg", "http://insecure.test/2.jpg"], ad_desc: "Lovely car", adBoosted: true,
    });
    expect(r).toMatchObject({
      firebaseId: "abc", make: "Porsche", model: "Taycan", year: 2021, price: "49990", fuelType: "Electric",
      color: "Black", realRange: 245, batteryCapacity: "93.4", evdbVehicleId: 1116, isFeatured: true,
      images: ["https://cdn.test/1.jpg"], mainImage: "https://cdn.test/1.jpg", isAvailable: true, marketplace: "consumer",
    });
  });
  it("keeps petrol and diesel DealerClaw cars as they are", () => {
    const r = toSiteCar("dc_304", { make: "Volvo", model: "V60", fuel: "Diesel", carColour: "Grey", Range_Real: 300,
      dealerClawCarId: 304, dealerClawDealerId: 5, price: 5900, photoURLs: [] });
    expect(r).toMatchObject({ fuelType: "Diesel", color: "Grey", realRange: null, batteryCapacity: null, dealerClawCarId: 304, mainImage: null });
  });
  it("tidies shouted makes but keeps short brand names", () => {
    expect(tidyMake("LAND ROVER")).toBe("Land Rover");
    expect(tidyMake("BMW")).toBe("BMW");
    expect(tidyMake("Volkswagen")).toBe("Volkswagen");
  });
});

describe("app car location", () => {
  it("postcode and town from the dealer address; coordinates filled in later", () => {
    const r = toSiteCar("x", { make: "Kia", model: "EV6", address: "Siding Terrace Skewen, Neath, Wales, SA10 6RF" });
    expect(r).toMatchObject({ postcode: "SA10 6RF", town: "Neath", latitude: null, longitude: null });
  });
  it("no address: no location", () => {
    expect(toSiteCar("y", { make: "Kia", model: "EV6" })).toMatchObject({ postcode: null, town: null });
  });
});
