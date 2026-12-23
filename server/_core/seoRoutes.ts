import type { Express } from "express";
import { cleanPhone, cleanWebsite, cleanWhatsapp } from "./sellerContact";
import { dealerDirectoryHtml, dealerPageHtml, MAX_DEALER_CARS } from "./seoDealerPages";
import { guideIndexHtml, liveGuides, renderGuide } from "./seoGuides";
import { MIN_GUIDE_CARS } from "./guideDefs";
import { dealerPath, sellerIdFromKey } from "../../shared/dealerLink";
import { carUrlset, injectCar, isPublicCar, SITE, sitemapIndex, SITEMAP_CHUNK, STATIC_PAGES, urlset, type SeoCar } from "./seoCarPages";
import { buildFacets, listingPageHtml, makeIndexHtml, MAX_MODEL_CARS, MIN_MODEL_CARS, modelSitemapUrls, slugify, type MakeEntry, type ModelCar } from "./seoModelPages";

async function indexHtml(): Promise<string> {
  const fs = await import("fs");
  const path = await import("path");
  const htmlPath = process.env.NODE_ENV === "development"
    ? path.resolve(import.meta.dirname, "../..", "client", "index.html")
    : path.resolve(import.meta.dirname, "public", "index.html");
  return fs.promises.readFile(htmlPath, "utf-8");
}

/**
 * A dealer's contact value as most of their cars give it. A handful of cars can
 * carry another dealer's details (a car that moved dealer), so the most common
 * value wins over "latest" or "largest".
 */
export function mostCommon(rows: Array<{ k: string | null; v: string | null; n: number | string }>, totals?: Map<string, number>): Map<string, string> {
  const best = new Map<string, { v: string; n: number }>();
  for (const r of rows) {
    if (!r.k || !r.v) continue;
    const n = Number(r.n), b = best.get(r.k);
    if (!b || n > b.n || (n === b.n && r.v < b.v)) best.set(r.k, { v: r.v, n });
  }
  // With totals: only a value on at least half the dealer's cars counts as theirs.
  return new Map(Array.from(best.entries()).filter(([k, b]) => !totals || b.n * 2 >= (totals.get(k) ?? 0)).map(([k, b]) => [k, b.v]));
}

async function db() {
  const { getDb } = await import("../db");
  return getDb();
}

export function registerSeoRoutes(app: Express) {
  app.get("/cars/:id", async (req, res, next) => {
    // In development Vite must transform index.html itself; only render in production.
    if (process.env.NODE_ENV === "development") return next();
    try {
      const carId = Number(req.params.id);
      if (!Number.isInteger(carId) || carId <= 0) return next();
      const d = await db();
      if (!d) return next();
      const { cars, dealers } = await import("../../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      const rows = await d.select({
        id: cars.id, make: cars.make, model: cars.model, year: cars.year, price: cars.price,
        mileage: cars.mileage, condition: cars.condition, bodyType: cars.bodyType, color: cars.color,
        fuelType: cars.fuelType, transmission: cars.transmission, batteryCapacity: cars.batteryCapacity,
        range: cars.range, realRange: cars.realRange, chargingTime: cars.chargingTime,
        acceleration: cars.acceleration, power: cars.power, mainImage: cars.mainImage, images: cars.images,
        description: cars.description, isAvailable: cars.isAvailable, marketplace: cars.marketplace,
        postcode: cars.postcode, town: cars.town, updatedAt: cars.updatedAt,
        sellerName: cars.sellerName, sellerPhone: cars.sellerPhone,
        sellerWhatsapp: cars.sellerWhatsapp, sellerWebsite: cars.sellerWebsite,
        sellerId: cars.sellerId, sellerMobile: cars.sellerMobile, sellerAddress: cars.sellerAddress,
        dealerName: dealers.name, dealerCity: dealers.city, dealerPostcode: dealers.postcode,
        dealerPhone: dealers.phone, dealerWhatsapp: dealers.whatsappNumber, dealerWebsite: dealers.website,
      }).from(cars).leftJoin(dealers, eq(cars.dealerId, dealers.id)).where(eq(cars.id, carId)).limit(1);
      if (!rows.length) return next();
      const r = rows[0];
      // Dealer-only (trade) stock is never shown publicly.
      if ((r.marketplace ?? "consumer") !== "consumer") return next();
      // The dealer record if the car has one, else the seller details copied from the app.
      const dealer = {
        name: (r.dealerName || r.sellerName || "").trim() || null,
        city: r.dealerCity,
        postcode: r.dealerPostcode,
        phone: r.sellerPhone || cleanPhone(r.dealerPhone),
        whatsapp: r.sellerWhatsapp || cleanWhatsapp(r.dealerWhatsapp),
        website: r.sellerWebsite || cleanWebsite(r.dealerWebsite),
        mobile: r.sellerMobile,
        address: r.sellerAddress,
        path: dealerPath(r.dealerName || r.sellerName, r.sellerId),
      };
      const html = injectCar(await indexHtml(), r as SeoCar, dealer);
      res.status(200).set({
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      }).end(html);
    } catch (err) {
      console.error("[SEO] car page:", err);
      next();
    }
  });

  // A dealer's page: location, contact details and all their cars on EVEEVO.
  // Every dealer with cars on EVEEVO, biggest first.
  let directory: { at: number; html: string } | null = null;
  app.get("/dealer-cars", async (_req, res, next) => {
    try {
      if (!directory || Date.now() - directory.at > 10 * 60 * 1000) {
        const d = await db();
        if (!d) return next();
        const { cars } = await import("../../drizzle/schema");
        const { and, eq, isNotNull, sql, count } = await import("drizzle-orm");
        const rows = await d.select({
          id: cars.sellerId, name: sql<string>`MAX(${cars.sellerName})`, town: sql<string | null>`MAX(${cars.town})`,
          postcode: sql<string | null>`MAX(${cars.postcode})`, n: count(),
          branches: sql<number>`COUNT(DISTINCT UPPER(COALESCE(${cars.postcode}, ${cars.town})))`,
          phone: sql<string | null>`MAX(COALESCE(${cars.sellerPhone}, ${cars.sellerMobile}))`,
        }).from(cars)
          .where(and(isNotNull(cars.sellerId), eq(cars.isAvailable, true), eq(cars.marketplace, "consumer")))
          .groupBy(cars.sellerId);
        const live = and(isNotNull(cars.sellerId), eq(cars.isAvailable, true), eq(cars.marketplace, "consumer"));
        const siteRows = await d.select({ k: cars.sellerId, v: cars.sellerWebsite, n: count() }).from(cars)
          .where(and(live, isNotNull(cars.sellerWebsite))).groupBy(cars.sellerId, cars.sellerWebsite);
        const totals = new Map(rows.map((r) => [String(r.id), Number(r.n)]));
        const sites = mostCommon(siteRows, totals);
        const waRows = await d.select({ k: cars.sellerId, v: cars.sellerWhatsapp, n: count() }).from(cars)
          .where(and(live, isNotNull(cars.sellerWhatsapp))).groupBy(cars.sellerId, cars.sellerWhatsapp);
        const was = mostCommon(waRows, totals);
        const list = rows.map((r) => ({
          path: dealerPath(r.name, r.id) ?? "", name: r.name || "Car dealer", town: r.town, postcode: Number(r.branches) > 1 ? null : r.postcode,
          cars: Number(r.n), branches: Number(r.branches), phone: !!r.phone, whatsapp: was.has(String(r.id)), website: sites.get(String(r.id)) ?? null,
          dealerclaw: String(r.id).startsWith("dealerclaw_"),
        })).filter((r) => r.path && r.cars > 0);
        directory = { at: Date.now(), html: dealerDirectoryHtml(list) };
      }
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" }).end(directory.html);
    } catch (err) {
      console.error("[SEO] dealer directory:", err);
      next();
    }
  });

  app.get("/dealer-cars/:key", async (req, res, next) => {
    try {
      const sellerId = sellerIdFromKey(String(req.params.key));
      if (!sellerId) return next();
      const d = await db();
      if (!d) return next();
      const { cars } = await import("../../drizzle/schema");
      const { and, eq, asc, desc, count, isNotNull } = await import("drizzle-orm");
      const live = and(eq(cars.sellerId, sellerId), eq(cars.isAvailable, true), eq(cars.marketplace, "consumer"));
      const [info] = await d.select({
        name: cars.sellerName, phone: cars.sellerPhone, mobile: cars.sellerMobile, whatsapp: cars.sellerWhatsapp,
        website: cars.sellerWebsite, address: cars.sellerAddress, town: cars.town, postcode: cars.postcode,
      }).from(cars).where(eq(cars.sellerId, sellerId)).orderBy(desc(cars.updatedAt)).limit(1);
      if (!info) return next();
      const path = dealerPath(info.name, sellerId)!;
      // Old or mistyped name in the link: send to the current one.
      if (String(req.params.key) !== path.slice("/dealer-cars/".length)) return res.redirect(301, path);
      const [{ n }] = await d.select({ n: count() }).from(cars).where(live);
      const list = await d.select({
        id: cars.id, make: cars.make, model: cars.model, year: cars.year, price: cars.price, mileage: cars.mileage,
        fuelType: cars.fuelType, transmission: cars.transmission, mainImage: cars.mainImage, town: cars.town, postcode: cars.postcode,
      }).from(cars).where(live).orderBy(asc(cars.price)).limit(MAX_DEALER_CARS);
      const total = Number(n ?? 0);
      const [{ all }] = await d.select({ all: count() }).from(cars).where(eq(cars.sellerId, sellerId));
      const totals = new Map([[sellerId, Number(all ?? 0)]]);
      const common = async (col: any) => mostCommon(await d.select({ k: cars.sellerId, v: col, n: count() }).from(cars)
        .where(and(eq(cars.sellerId, sellerId), isNotNull(col))).groupBy(cars.sellerId, col), totals).get(sellerId) ?? null;
      const html = dealerPageHtml({
        name: info.name, city: info.town, town: info.town, postcode: info.postcode, phone: await common(cars.sellerPhone),
        mobile: await common(cars.sellerMobile), whatsapp: await common(cars.sellerWhatsapp), website: await common(cars.sellerWebsite), address: info.address,
      }, path, list, total);
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
      if (!total) res.set("X-Robots-Tag", "noindex");
      res.end(html);
    } catch (err) {
      console.error("[SEO] dealer page:", err);
      next();
    }
  });

  // ── Make & model landing pages: /used-cars, /used-cars/:make, /used-cars/:make/:model ──
  // The pages that rank for "used Tesla Model 3 for sale" and give AI a single page with
  // live stock + a price range to quote. Make→model facets are cached for 10 minutes.
  let facetCache: { at: number; makes: Map<string, MakeEntry> } | null = null;
  async function facets(): Promise<Map<string, MakeEntry> | null> {
    if (facetCache && Date.now() - facetCache.at < 10 * 60 * 1000) return facetCache.makes;
    const d = await db();
    if (!d) return null;
    const { cars } = await import("../../drizzle/schema");
    const { and, eq, isNotNull, ne, count } = await import("drizzle-orm");
    const rows = await d.select({ make: cars.make, model: cars.model, n: count() }).from(cars)
      .where(and(eq(cars.isAvailable, true), eq(cars.marketplace, "consumer"), isNotNull(cars.make), ne(cars.make, "")))
      .groupBy(cars.make, cars.model);
    const makes = buildFacets(rows);
    facetCache = { at: Date.now(), makes };
    return makes;
  }

  async function listCars(make: string, model: string | null): Promise<{ total: number; list: ModelCar[] } | null> {
    const d = await db();
    if (!d) return null;
    const { cars } = await import("../../drizzle/schema");
    const { and, eq, asc, count } = await import("drizzle-orm");
    const base = [eq(cars.isAvailable, true), eq(cars.marketplace, "consumer"), eq(cars.make, make)];
    const cond = model ? and(...base, eq(cars.model, model)) : and(...base);
    const [{ n }] = await d.select({ n: count() }).from(cars).where(cond);
    const list = await d.select({
      id: cars.id, make: cars.make, model: cars.model, year: cars.year, price: cars.price, mileage: cars.mileage,
      fuelType: cars.fuelType, transmission: cars.transmission, mainImage: cars.mainImage, town: cars.town, postcode: cars.postcode,
    }).from(cars).where(cond).orderBy(asc(cars.price)).limit(MAX_MODEL_CARS);
    return { total: Number(n ?? 0), list: list as ModelCar[] };
  }

  app.get("/used-cars", async (_req, res, next) => {
    try {
      const makes = await facets();
      if (!makes) return next();
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" }).end(makeIndexHtml(Array.from(makes.values())));
    } catch (err) { console.error("[SEO] used-cars index:", err); next(); }
  });

  app.get("/used-cars/:make", async (req, res, next) => {
    try {
      const makes = await facets();
      if (!makes) return next();
      const m = makes.get(slugify(String(req.params.make)));
      if (!m) return next();
      const data = await listCars(m.make, null);
      if (!data) return next();
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
      if (data.total < MIN_MODEL_CARS) res.set("X-Robots-Tag", "noindex");
      res.end(listingPageHtml({ make: m.make, makeSlug: m.makeSlug, path: `/used-cars/${m.makeSlug}`, cars: data.list, total: data.total }));
    } catch (err) { console.error("[SEO] make page:", err); next(); }
  });

  app.get("/used-cars/:make/:model", async (req, res, next) => {
    try {
      const makes = await facets();
      if (!makes) return next();
      const m = makes.get(slugify(String(req.params.make)));
      if (!m) return next();
      const md = m.models.get(slugify(String(req.params.model)));
      if (!md) return next();
      const data = await listCars(m.make, md.model);
      if (!data) return next();
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
      if (data.total < MIN_MODEL_CARS) res.set("X-Robots-Tag", "noindex");
      res.end(listingPageHtml({ make: m.make, makeSlug: m.makeSlug, model: md.model, path: `/used-cars/${m.makeSlug}/${md.modelSlug}`, cars: data.list, total: data.total }));
    } catch (err) { console.error("[SEO] model page:", err); next(); }
  });

  app.get("/sitemap-models.xml", async (_req, res) => {
    try {
      const makes = await facets();
      if (!makes) return res.status(503).end();
      res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(urlset(modelSitemapUrls(makes).map(loc => ({ loc }))));
    } catch (err) { console.error("[SEO] model sitemap:", err); res.status(500).end(); }
  });

  app.get("/sitemap-dealers.xml", async (_req, res) => {
    try {
      const d = await db();
      if (!d) return res.status(503).end();
      const { cars } = await import("../../drizzle/schema");
      const { and, eq, isNotNull, sql, max } = await import("drizzle-orm");
      const rows = await d.select({ id: cars.sellerId, name: sql<string>`MAX(${cars.sellerName})`, at: max(cars.updatedAt) }).from(cars)
        .where(and(isNotNull(cars.sellerId), eq(cars.isAvailable, true), eq(cars.marketplace, "consumer")))
        .groupBy(cars.sellerId);
      const entries = rows.map((r) => ({ path: dealerPath(r.name, r.id), at: r.at })).filter((e) => e.path)
        .map((e) => ({ loc: `${SITE}${e.path}`, lastmod: e.at ? new Date(e.at).toISOString().slice(0, 10) : null }));
      res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(urlset(entries));
    } catch (err) {
      console.error("[SEO] dealer sitemap:", err);
      res.status(500).end();
    }
  });

  // Car buying guides: one page per common search, answered from the cars for sale.
  app.get("/guides", async (_req, res, next) => {
    try {
      const d = await db();
      if (!d) return next();
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" }).end(guideIndexHtml(await liveGuides(d)));
    } catch (err) {
      console.error("[SEO] guide index:", err);
      next();
    }
  });
  app.get("/guides/:slug", async (req, res, next) => {
    try {
      const d = await db();
      if (!d) return next();
      const page = await renderGuide(d, String(req.params.slug));
      if (!page) return next();
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
      // Too few cars to be useful: still shown, but kept out of search engines until stock arrives.
      if (page.n < MIN_GUIDE_CARS) res.set("X-Robots-Tag", "noindex");
      res.end(page.html);
    } catch (err) {
      console.error("[SEO] guide:", err);
      next();
    }
  });
  app.get("/sitemap-guides.xml", async (_req, res) => {
    try {
      const d = await db();
      if (!d) return res.status(503).end();
      const today = new Date().toISOString().slice(0, 10);
      const entries = [{ loc: `${SITE}/guides`, lastmod: today }, ...(await liveGuides(d)).map((x) => ({ loc: `${SITE}/guides/${x.slug}`, lastmod: today }))];
      res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(urlset(entries));
    } catch (err) {
      console.error("[SEO] guide sitemap:", err);
      res.status(500).end();
    }
  });

  app.get("/sitemap.xml", async (_req, res) => {
    try {
      const d = await db();
      let n = 0;
      if (d) {
        const { cars } = await import("../../drizzle/schema");
        const { and, eq, count } = await import("drizzle-orm");
        const [row] = await d.select({ n: count() }).from(cars)
          .where(and(eq(cars.isAvailable, true), eq(cars.marketplace, "consumer")));
        n = Number(row?.n ?? 0);
      }
      res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(sitemapIndex(n));
    } catch (err) {
      console.error("[SEO] sitemap index:", err);
      res.status(500).end();
    }
  });

  app.get("/sitemap-pages.xml", (_req, res) => {
    res.type("application/xml").set("Cache-Control", "public, max-age=86400")
      .send(urlset(STATIC_PAGES.map(p => ({ loc: `${SITE}${p}` }))));
  });

  app.get(/^\/sitemap-cars-(\d+)\.xml$/, async (req, res) => {
    try {
      const part = Number((req.params as Record<string, string>)[0]);
      if (!Number.isInteger(part) || part < 1) return res.status(404).end();
      const d = await db();
      if (!d) return res.status(503).end();
      const { cars } = await import("../../drizzle/schema");
      const { and, eq, asc } = await import("drizzle-orm");
      const rows = await d.select({ id: cars.id, updatedAt: cars.updatedAt }).from(cars)
        .where(and(eq(cars.isAvailable, true), eq(cars.marketplace, "consumer")))
        .orderBy(asc(cars.id)).limit(SITEMAP_CHUNK).offset((part - 1) * SITEMAP_CHUNK);
      if (!rows.length && part > 1) return res.status(404).end();
      res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(carUrlset(rows));
    } catch (err) {
      console.error("[SEO] car sitemap:", err);
      res.status(500).end();
    }
  });
}
