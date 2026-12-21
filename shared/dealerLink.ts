// Public link to a dealer's page of cars: /dealer-cars/<name-slug>-<sellerId>.
// sellerId is the app's dealer id (One Auto dealer id, or "dealerclaw_<id>").

export function validSellerId(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return /^[A-Za-z0-9_]{1,64}$/.test(s) ? s : null;
}

export function dealerSlug(name: string | null | undefined): string {
  return String(name ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "dealer";
}

export function dealerPath(name: string | null | undefined, sellerId: string | null | undefined): string | null {
  const id = validSellerId(sellerId);
  return id ? `/dealer-cars/${dealerSlug(name)}-${id}` : null;
}

/** The sellerId from a /dealer-cars/ key ("m-t-cars-10012345" -> "10012345"). */
export function sellerIdFromKey(key: string): string | null {
  const i = key.lastIndexOf("-");
  return validSellerId(i >= 0 ? key.slice(i + 1) : key);
}
