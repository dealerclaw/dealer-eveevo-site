/**
 * postcodeGeo.ts — UK postcode -> coordinates, via postcodes.io (free, no key),
 * cached in the `postcodeGeo` table. Only dealer (business) postcodes are sent.
 * Unknown postcodes are cached as null and re-asked after 30 days. Failures are
 * logged and give no coordinates; they never throw to the caller.
 */
import { inArray, sql } from "drizzle-orm";
import { postcodeGeo } from "../drizzle/schema";
import { normalisePostcode, type LatLng } from "./_core/carLocation";
import type { getDb } from "./db";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

const BULK_URL = "https://api.postcodes.io/postcodes";
const BATCH = 100;
const TIMEOUT_MS = 15_000;
const PAUSE_MS = 200;
const RETRY_NULL_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Asks postcodes.io for each postcode (100 per request, one request at a time).
 * Result has an entry for every postcode postcodes.io answered: coordinates, or
 * null when it doesn't know the postcode. Postcodes in a failed request are left out.
 */
export async function geocodePostcodes(postcodes: string[], fetchImpl: FetchLike = fetch as any, pauseMs = PAUSE_MS): Promise<Map<string, LatLng | null>> {
  const out = new Map<string, LatLng | null>();
  const list = Array.from(new Set(postcodes.map(normalisePostcode).filter((p): p is string => !!p)));
  for (let i = 0; i < list.length; i += BATCH) {
    if (i > 0 && pauseMs > 0) await sleep(pauseMs);
    const batch = list.slice(i, i + BATCH);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetchImpl(BULK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postcodes: batch }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      for (const item of Array.isArray(body?.result) ? body.result : []) {
        const pc = normalisePostcode(item?.query);
        if (!pc) continue;
        const lat = Number(item?.result?.latitude), lng = Number(item?.result?.longitude);
        out.set(pc, item?.result && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null);
      }
    } catch (err) {
      console.error("[PostcodeGeo] postcodes.io request failed:", (err as Error)?.message ?? err);
    } finally {
      clearTimeout(timer);
    }
  }
  return out;
}

/** Coordinates for each postcode, from the cache, asking postcodes.io for new (or stale unknown) ones. */
export async function lookupPostcodes(db: Db, postcodes: string[]): Promise<Map<string, LatLng | null>> {
  const wanted = Array.from(new Set(postcodes.map(normalisePostcode).filter((p): p is string => !!p)));
  const known = new Map<string, LatLng | null>();
  const stale: string[] = [];
  for (let i = 0; i < wanted.length; i += 500) {
    const rows = await db.select().from(postcodeGeo).where(inArray(postcodeGeo.postcode, wanted.slice(i, i + 500)));
    for (const r of rows) {
      if (r.latitude !== null && r.longitude !== null) {
        known.set(r.postcode, { lat: Number(r.latitude), lng: Number(r.longitude) });
      } else {
        known.set(r.postcode, null);
        if (Date.now() - new Date(r.updatedAt).getTime() > RETRY_NULL_AFTER_MS) stale.push(r.postcode);
      }
    }
  }
  const ask = wanted.filter((p) => !known.has(p)).concat(stale);
  if (!ask.length) return known;

  const found = await geocodePostcodes(ask);
  const rows = Array.from(found, ([postcode, ll]) => ({
    postcode,
    latitude: ll ? ll.lat.toFixed(7) : null,
    longitude: ll ? ll.lng.toFixed(7) : null,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    try {
      await db.insert(postcodeGeo).values(rows.slice(i, i + 500)).onDuplicateKeyUpdate({
        set: {
          latitude: sql.raw("VALUES(`latitude`)"),
          longitude: sql.raw("VALUES(`longitude`)"),
          updatedAt: sql`CURRENT_TIMESTAMP`,
        } as any,
      });
    } catch (err) {
      console.error("[PostcodeGeo] cache write failed:", (err as Error)?.message?.slice(0, 300));
    }
  }
  found.forEach((ll, pc) => known.set(pc, ll));
  return known;
}
