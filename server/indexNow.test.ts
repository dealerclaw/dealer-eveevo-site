import { afterEach, describe, expect, it, vi } from "vitest";
import { changedCars, INDEXNOW_KEY, submitToIndexNow } from "./_core/indexNow";

describe("changedCars", () => {
  const before = new Map<string, any>([
    ["a", { price: "20000.00", mileage: 1000, isAvailable: true }],
    ["b", { price: "15000.00", mileage: 5000, isAvailable: true }],
    ["c", { price: "9000.00", mileage: null, isAvailable: false }],
  ]);

  it("finds new, re-listed, re-priced and re-mileaged cars only", () => {
    const rows = [
      { firebaseId: "a", price: "20000", mileage: 1000, isAvailable: true }, // same (decimal vs plain)
      { firebaseId: "b", price: "14500", mileage: 5000, isAvailable: true }, // price cut
      { firebaseId: "c", price: "9000", mileage: null, isAvailable: true }, // back on sale
      { firebaseId: "d", price: "30000", mileage: 10, isAvailable: true }, // new
      { firebaseId: "e", price: null, mileage: 2, isAvailable: true }, // new, no price
    ];
    expect(changedCars(before, rows)).toEqual(["b", "c", "d", "e"]);
    expect(changedCars(before, [{ firebaseId: "a", price: "20000", mileage: 1200, isAvailable: true }])).toEqual(["a"]);
  });
});

describe("submitToIndexNow", () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; vi.unstubAllGlobals(); });

  it("does nothing outside production", async () => {
    process.env.NODE_ENV = "test";
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await submitToIndexNow(["https://www.eveevo.co.uk/cars/1"], "t")).toBe(0);
    expect(f).not.toHaveBeenCalled();
  });

  it("posts our own URLs once each, in batches, with the key", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.INDEXNOW_OFF;
    const f = vi.fn(async () => new Response("", { status: 202 }));
    vi.stubGlobal("fetch", f);
    const urls = Array.from({ length: 10_005 }, (_, i) => `https://www.eveevo.co.uk/cars/${i}`);
    const sent = await submitToIndexNow([...urls, urls[0], "https://evil.example/x"], "t");
    expect(sent).toBe(10_005);
    expect(f).toHaveBeenCalledTimes(2);
    const body = JSON.parse((f.mock.calls[0] as any)[1].body);
    expect(body.host).toBe("www.eveevo.co.uk");
    expect(body.key).toBe(INDEXNOW_KEY);
    expect(body.keyLocation).toBe(`https://www.eveevo.co.uk/${INDEXNOW_KEY}.txt`);
    expect(body.urlList).toHaveLength(10_000);
  });

  it("survives an error from the search engine", async () => {
    process.env.NODE_ENV = "production";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad key", { status: 403 })));
    expect(await submitToIndexNow(["https://www.eveevo.co.uk/cars/1"], "t")).toBe(0);
  });
});
