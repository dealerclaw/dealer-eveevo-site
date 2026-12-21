/**
 * carLocation.ts — dealer location helpers for car listings.
 *
 * parseAddress: the app's dealer address ("Siding Terrace Skewen, Neath, Wales, SA10 6RF")
 * -> UK postcode and town. milesBetween: great-circle distance in miles.
 */

const NATIONS = new Set(["wales", "england", "scotland", "northern ireland", "united kingdom", "uk", "great britain", "gb"]);

// Outward code (A9, A99, A9A, AA9, AA99, AA9A) + inward code (9AA), at the end of the address.
const POSTCODE_AT_END = /(?:^|[^A-Z0-9])([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/i;

/** "sa106rf" / "SA10  6RF" -> "SA10 6RF"; null if it isn't a UK postcode. */
export function normalisePostcode(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const m = v.trim().toUpperCase().match(/^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/);
  return m ? `${m[1]} ${m[2]}` : null;
}

export function parseAddress(address: unknown): { postcode: string | null; town: string | null } {
  if (typeof address !== "string") return { postcode: null, town: null };
  let rest = address.trim().replace(/[\s,.;]+$/, "");
  let postcode: string | null = null;
  const m = rest.match(POSTCODE_AT_END);
  if (m) {
    postcode = `${m[1].toUpperCase()} ${m[2].toUpperCase()}`;
    rest = rest.slice(0, m.index); // drops the separator before the postcode too
  }
  const parts = rest.split(",").map((p) => p.trim()).filter((p) => p && !NATIONS.has(p.toLowerCase()));
  // Without a postcode a lone part is likely a street, not a town.
  const town = parts.length && (postcode || parts.length > 1) ? parts[parts.length - 1].slice(0, 100) : null;
  return { postcode, town };
}

export type LatLng = { lat: number; lng: number };

const EARTH_MILES = 3958.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Haversine distance in miles. */
export function milesBetween(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}
