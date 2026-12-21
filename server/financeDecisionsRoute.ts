/**
 * POST /api/finance/decisions {applicationIds:[...]} for the EVEEVO app's Firebase function
 * (Bearer FINANCE_SYNC_SECRET): the status of the app's applications, from Evolution.
 * Evolution's login stays here only; the app never needs it for this.
 */
import { Router } from "express";
import crypto from "crypto";
import { ENV } from "./_core/env";
import { getDecision } from "./_core/evolutionFunding";
import { getUserById } from "./db";
import { exportToApp } from "./financeRouter";

const router = Router();
const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

router.post("/finance/decisions", async (req, res) => {
  const secret = ENV.FINANCE_SYNC_SECRET;
  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!secret || !same(given, secret)) return res.status(401).json({ ok: false });
  const ids: number[] = Array.isArray(req.body?.applicationIds)
    ? Array.from(new Set<number>(req.body.applicationIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0))).slice(0, 20)
    : [];
  const decisions = (await Promise.all(ids.map(getDecision))).filter(Boolean);
  res.json({ ok: true, decisions });
});

/**
 * POST /api/finance/app-sync {webUserId} (Bearer FINANCE_SYNC_SECRET): the app asks for anything
 * done on the website that it hasn't got yet (check, details, budget, applications).
 */
router.post("/finance/app-sync", async (req, res) => {
  const secret = ENV.FINANCE_SYNC_SECRET;
  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!secret || !same(given, secret)) return res.status(401).json({ ok: false });
  const id = Number(req.body?.webUserId);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false });
  try {
    const user = await getUserById(id);
    if (!user) return res.json({ ok: true, synced: false });
    await exportToApp(user, true);
    res.json({ ok: true, synced: true });
  } catch (e) {
    console.error("App sync", e instanceof Error ? e.message : e);
    res.status(500).json({ ok: false });
  }
});

/**
 * POST /api/finance/evolution {path, body} (Bearer FINANCE_SYNC_SECRET): the EVEEVO app's Evolution
 * Funding calls, made here with the login that only this server holds. The app's Firebase function
 * checks who the user is, and applies the 5-car limit, before it forwards anything.
 */
export const EVOLUTION_PASSTHROUGH = new Set(["mccs", "mccs_additional", "hp_nf", "pcp", "proposal"]);
router.post("/finance/evolution", async (req, res) => {
  const secret = ENV.FINANCE_SYNC_SECRET;
  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!secret || !same(given, secret)) return res.status(401).json({ ok: false });
  const path = String(req.body?.path || "");
  const body = req.body?.body;
  if (!EVOLUTION_PASSTHROUGH.has(path) || !body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ ok: false, message: "Not an allowed finance call." });
  }
  try {
    // Evolution's own answer, errors included (the app shows its messages), at the HTTP status it gave.
    if (!ENV.EVOLUTION_FUNDING_API_ID || !ENV.EVOLUTION_FUNDING_API_PASSWORD) throw new Error("Evolution Funding login not set");
    const base = (ENV.EVOLUTION_FUNDING_API_URL || "https://www.evolutionfunding.com/api/v3").replace(/\/$/, "");
    const r = await fetch(`${base}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", id: ENV.EVOLUTION_FUNDING_API_ID, password: ENV.EVOLUTION_FUNDING_API_PASSWORD },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(path === "proposal" ? 45000 : 20000),
    });
    const result = await r.json().catch(() => null);
    if (result == null) throw new Error(`no JSON (${r.status})`);
    res.json({ ok: true, status: r.status, result });
  } catch (e) {
    console.error(`App Evolution ${path}:`, e instanceof Error ? e.message : e);
    res.status(502).json({ ok: false, message: "Our finance partner is temporarily unavailable. Please try again shortly." });
  }
});

export default router;
