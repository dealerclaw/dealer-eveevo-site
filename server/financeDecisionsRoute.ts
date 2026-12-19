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

export default router;
