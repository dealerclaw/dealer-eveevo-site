/**
 * POST /api/finance/decisions {applicationIds:[...]} for the EVEEVO app's Firebase function
 * (Bearer FINANCE_SYNC_SECRET): the status of the app's applications, from Evolution.
 * Evolution's login stays here only; the app never needs it for this.
 */
import { Router } from "express";
import crypto from "crypto";
import { ENV } from "./_core/env";
import { getDecision } from "./_core/evolutionFunding";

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

export default router;
