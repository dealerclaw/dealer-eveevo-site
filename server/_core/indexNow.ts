/**
 * indexNow.ts — tells Bing (and the other IndexNow search engines) straight away when pages
 * change, instead of waiting for them to re-read the sitemap. ChatGPT search draws largely on
 * Bing, so this is how new cars reach it quickly.
 *
 * - The key is public by design: search engines fetch /<key>.txt to check we own the site.
 * - After each app car sync, the cars that are new, re-priced, re-mileaged or sold are sent.
 * - Once a day the main pages and the car buying guides are sent (their content follows stock).
 * - Only runs in production, and INDEXNOW_OFF=1 turns it off. A failure is logged, never thrown.
 */
import type { Express } from "express";
import { SITE, STATIC_PAGES } from "./seoCarPages";

export const INDEXNOW_KEY = process.env.INDEXNOW_KEY?.trim() || "b6e13b11c7db936151f87fc764d00133";
const ENDPOINT = "https://api.indexnow.org/indexnow";
const BATCH = 10_000; // IndexNow's limit per request
const MAX_PER_RUN = 20_000;
const PAGES_SETTING = "indexnow_pages_at";

export function indexNowEnabled(): boolean {
  return process.env.NODE_ENV === "production" && process.env.INDEXNOW_OFF !== "1";
}

export function registerIndexNowRoutes(app: Express) {
  app.get(`/${INDEXNOW_KEY}.txt`, (_req, res) => {
    res.status(200).set({ "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" }).send(INDEXNOW_KEY);
  });
}

export const carUrl = (id: number) => `${SITE}/cars/${id}`;

type CarState = { price: unknown; mileage: unknown; isAvailable: unknown };

const same = (a: unknown, b: unknown) => {
  if (a === null || a === undefined || a === "") return b === null || b === undefined || b === "";
  return Number(a) === Number(b);
};

/**
 * Which listed cars a search engine should hear about: ones the site didn't have yet (or had as
 * sold), and ones whose price or mileage moved. `before` is keyed by firebaseId.
 */
export function changedCars(before: Map<string, CarState>, rows: Array<{ firebaseId: string | null } & CarState>): string[] {
  const out: string[] = [];
  for (const r of rows) {
    if (!r.firebaseId) continue;
    const old = before.get(r.firebaseId);
    if (!old || !old.isAvailable || !same(old.price, r.price) || !same(old.mileage, r.mileage)) out.push(r.firebaseId);
  }
  return out;
}

/** Sends URLs to IndexNow. Returns how many were accepted (0 when off or on failure). */
export async function submitToIndexNow(urls: string[], why: string): Promise<number> {
  if (!indexNowEnabled()) return 0;
  const host = new URL(SITE).host;
  let list = Array.from(new Set(urls.filter((u) => u.startsWith(SITE))));
  if (!list.length) return 0;
  if (list.length > MAX_PER_RUN) {
    console.log(`[IndexNow] ${why}: ${list.length} URLs, sending the first ${MAX_PER_RUN}`);
    list = list.slice(0, MAX_PER_RUN);
  }
  let sent = 0;
  for (let i = 0; i < list.length; i += BATCH) {
    const urlList = list.slice(i, i + BATCH);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList }),
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 200 || res.status === 202) sent += urlList.length;
      else console.error(`[IndexNow] ${why}: HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
    } catch (err) {
      console.error(`[IndexNow] ${why}: ${(err as Error)?.message?.slice(0, 200)}`);
    }
  }
  console.log(`[IndexNow] ${why}: sent ${sent} of ${list.length}`);
  return sent;
}

/** The main pages and every live guide, at most once a day (deploys restart the server often). */
export async function submitMainPagesDaily(): Promise<void> {
  if (!indexNowEnabled()) return;
  try {
    const { getSiteSetting, setSiteSetting, getDb } = await import("../db");
    const last = Number(await getSiteSetting(PAGES_SETTING));
    if (Number.isFinite(last) && Date.now() - last < 23 * 3600_000) return;
    const db = await getDb();
    if (!db) return;
    const { liveGuides } = await import("./seoGuides");
    const guides = await liveGuides(db);
    // Make & model landing pages (/used-cars/...) follow stock, so send them daily too.
    const { buildFacets, modelSitemapUrls } = await import("./seoModelPages");
    const { cars } = await import("../../drizzle/schema");
    const { and, eq, isNotNull, ne, count } = await import("drizzle-orm");
    const facetRows = await db.select({ make: cars.make, model: cars.model, n: count() }).from(cars)
      .where(and(eq(cars.isAvailable, true), eq(cars.marketplace, "consumer"), isNotNull(cars.make), ne(cars.make, "")))
      .groupBy(cars.make, cars.model);
    const modelUrls = modelSitemapUrls(buildFacets(facetRows));
    const urls = [...STATIC_PAGES.map((p) => `${SITE}${p}`), ...guides.map((g) => `${SITE}/guides/${g.slug}`), ...modelUrls];
    if (await submitToIndexNow(urls, "main pages, guides and models")) await setSiteSetting(PAGES_SETTING, String(Date.now()));
  } catch (err) {
    console.error("[IndexNow] main pages:", (err as Error)?.message?.slice(0, 200));
  }
}
