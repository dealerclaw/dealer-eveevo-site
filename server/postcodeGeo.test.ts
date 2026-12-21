import { describe, expect, it, vi } from "vitest";
import { geocodePostcodes } from "./postcodeGeo";

const ok = (result: any[]) => ({ ok: true, status: 200, json: async () => ({ status: 200, result }) });

describe("geocodePostcodes", () => {
  it("bulk asks postcodes.io, 100 per request, and keeps unknown postcodes as null", async () => {
    const pcs = Array.from({ length: 150 }, (_, i) => `SA${(i % 99) + 1} ${i % 10}AA`);
    const fetchImpl = vi.fn(async (_url: string, init: any) => {
      const { postcodes } = JSON.parse(init.body);
      return ok(postcodes.map((q: string, i: number) => ({ query: q, result: i === 0 ? null : { latitude: 51.6, longitude: -3.8 } })));
    });
    const out = await geocodePostcodes(pcs, fetchImpl as any, 0);
    const unique = new Set(pcs).size;
    expect(fetchImpl).toHaveBeenCalledTimes(Math.ceil(unique / 100));
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.postcodes.io/postcodes");
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).postcodes.length).toBeLessThanOrEqual(100);
    expect(out.size).toBe(unique);
    expect([...out.values()].filter((v) => v === null).length).toBe(Math.ceil(unique / 100));
  });

  it("normalises postcodes before asking", async () => {
    const fetchImpl = vi.fn(async () => ok([{ query: "SA10 6RF", result: { latitude: 51.66, longitude: -3.8 } }]));
    const out = await geocodePostcodes(["sa106rf", "SA10 6RF", "nonsense"], fetchImpl as any, 0);
    expect(JSON.parse((fetchImpl.mock.calls[0] as any)[1].body)).toEqual({ postcodes: ["SA10 6RF"] });
    expect(out.get("SA10 6RF")).toEqual({ lat: 51.66, lng: -3.8 });
  });

  it("a failed request is logged and leaves those postcodes out, never throws", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = vi.fn(async () => { throw new Error("network down"); });
    const out = await geocodePostcodes(["SA10 6RF"], fetchImpl as any, 0);
    expect(out.size).toBe(0);
    const bad = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    expect((await geocodePostcodes(["SA10 6RF"], bad as any, 0)).size).toBe(0);
    err.mockRestore();
  });
});
