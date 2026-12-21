// Dealer contact details copied from the app's cars, tidied for display and links.

// DealerClaw's shared WhatsApp line, used as a default for dealers who haven't set
// their own number. It is not the dealer's number, so it is never shown as theirs.
export const SHARED_WHATSAPP_DEFAULTS = new Set(["447904604258"]);

const digitsOf = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/** A UK phone number for display, or null. */
export function cleanPhone(v: unknown): string | null {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  const d = digitsOf(s).replace(/^0044/, "44");
  if (d.length < 10 || d.length > 13) return null;
  // A plain UK number, however it was spaced ("07714690814", "01412 373484",
  // "+44 (0)141 237 3484"), gets the usual UK spacing. Anything else (extensions,
  // words, foreign numbers) is kept as given.
  let uk = "";
  if (/^[\d\s()+\-.]+$/.test(s)) {
    const n = d.replace(/^440/, "44");
    if (/^0\d{10}$/.test(n)) uk = n;
    else if (/^44\d{10}$/.test(n)) uk = "0" + n.slice(2);
  }
  if (uk) {
    const sp = (...n: number[]) => { let i = 0; return n.map((k) => uk.slice(i, (i += k))).join(" "); };
    if (/^07/.test(uk)) return sp(5, 6);                 // mobile 07714 690814
    if (/^02/.test(uk)) return sp(3, 4, 4);              // 020 8022 5372
    if (/^0[389]/.test(uk)) return sp(4, 3, 4);          // 0330 012 3211
    if (/^011\d|^01\d1/.test(uk)) return sp(4, 3, 4);   // 0116 496 0000, 0161 ...
    return sp(5, 6);                                    // 01733 309782
  }
  return s.slice(0, 30);
}

/** International digits for wa.me (UK 07… → 447…), or null. */
export function cleanWhatsapp(v: unknown, urlFallback?: unknown): string | null {
  let d = digitsOf(v);
  if (!d && typeof urlFallback === "string") d = urlFallback.match(/wa\.me\/(\d+)/)?.[1] ?? "";
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "44" + d.slice(1);
  if (d.length < 11 || d.length > 15) return null;
  if (SHARED_WHATSAPP_DEFAULTS.has(d)) return null;
  return d;
}

/** The dealer's own website as an https/http URL, or null. */
export function cleanWebsite(v: unknown): string | null {
  let s = typeof v === "string" ? v.trim() : "";
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s.replace(/^\/+/, "");
  try {
    const u = new URL(s);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || /\s/.test(u.hostname)) return null;
    return u.toString().slice(0, 500);
  } catch {
    return null;
  }
}

export function whatsappLink(digits: string, carTitle: string): string {
  const text = `Hi, I found the ${carTitle} on EVEEVO. Is it still available?`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
