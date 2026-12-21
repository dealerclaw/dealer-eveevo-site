import { describe, expect, it } from "vitest";
import { milesBetween, normalisePostcode, parseAddress } from "./_core/carLocation";

describe("parseAddress", () => {
  it("app address: town before the nation, postcode at the end", () => {
    expect(parseAddress("Siding Terrace Skewen, Neath, Wales, SA10 6RF")).toEqual({ postcode: "SA10 6RF", town: "Neath" });
  });
  it("lowercase and no space", () => {
    expect(parseAddress("12 High Street, Bristol, england, bs16qa")).toEqual({ postcode: "BS1 6QA", town: "Bristol" });
  });
  it("extra commas and spaces", () => {
    expect(parseAddress(" Unit 4, , Leeds,,  United Kingdom ,  LS1  4AP , ")).toEqual({ postcode: "LS1 4AP", town: "Leeds" });
  });
  it("postcode in the same part as the town", () => {
    expect(parseAddress("1 Main Road, Glasgow G1 1XQ")).toEqual({ postcode: "G1 1XQ", town: "Glasgow" });
  });
  it("London style outward code (EC1A, W1D)", () => {
    expect(parseAddress("Car Yard, London, EC1A 1BB").postcode).toBe("EC1A 1BB");
    expect(parseAddress("Soho, London, W1D 3QU")).toEqual({ postcode: "W1D 3QU", town: "London" });
  });
  it("Northern Ireland and UK are not towns", () => {
    expect(parseAddress("Boucher Road, Belfast, Northern Ireland, UK, BT12 6HR")).toEqual({ postcode: "BT12 6HR", town: "Belfast" });
  });
  it("missing postcode", () => {
    expect(parseAddress("Skewen, Neath, Wales")).toEqual({ postcode: null, town: "Neath" });
    expect(parseAddress("Siding Terrace")).toEqual({ postcode: null, town: null });
  });
  it("only a postcode, empty, or not a string", () => {
    expect(parseAddress("SA10 6RF")).toEqual({ postcode: "SA10 6RF", town: null });
    expect(parseAddress("")).toEqual({ postcode: null, town: null });
    expect(parseAddress(undefined)).toEqual({ postcode: null, town: null });
    expect(parseAddress(42)).toEqual({ postcode: null, town: null });
  });
  it("a number at the end is not a postcode", () => {
    expect(parseAddress("Neath, Wales, 12345").postcode).toBeNull();
  });
});

describe("normalisePostcode", () => {
  it("normalises spacing and case", () => {
    expect(normalisePostcode(" sa106rf ")).toBe("SA10 6RF");
    expect(normalisePostcode("SW1A   1AA")).toBe("SW1A 1AA");
    expect(normalisePostcode("not a postcode")).toBeNull();
  });
});

describe("milesBetween", () => {
  it("zero for the same point", () => {
    expect(milesBetween({ lat: 51.5, lng: -0.12 }, { lat: 51.5, lng: -0.12 })).toBe(0);
  });
  it("London to Manchester is about 163 miles", () => {
    const d = milesBetween({ lat: 51.5074, lng: -0.1278 }, { lat: 53.4808, lng: -2.2426 });
    expect(d).toBeGreaterThan(160);
    expect(d).toBeLessThan(166);
  });
  it("Cardiff to Neath is about 30 miles", () => {
    const d = milesBetween({ lat: 51.4816, lng: -3.1791 }, { lat: 51.6633, lng: -3.8049 });
    expect(d).toBeGreaterThan(25);
    expect(d).toBeLessThan(35);
  });
});
