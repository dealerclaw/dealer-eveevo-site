import type { Express } from "express";
import { cleanPhone, cleanWebsite, cleanWhatsapp } from "./sellerContact";
import { carUrlset, injectCar, isPublicCar, SITE, sitemapIndex, SITEMAP_CHUNK, STATIC_PAGES, urlset, type SeoCar } from "./seoCarPages";

async function indexHtml(): Promise<string> {
  const fs = await import("fs");
  const path = await import("path");
  const htmlPath = process.env.NODE_ENV === "development"
    ? path.resolve(import.meta.dirname, "../..", "client", "index.html")
    : path.resolve(import.meta.dirname, "public", "index.html");
  return fs.promises.readFile(htmlPath, "utf-8");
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
