/**
 * appCarSync.ts — keeps this website's car listings the same as the EVEEVO app's.
 *
 * Source: the app's Firestore `carAds` collection, every car the app lists
 * (adStatus "Live" = OneAuto stock, "DealerClaw" = DealerClaw dealers' stock,
 * any fuel type). Each car is upserted into `cars` by firebaseId with the app's
 * field names mapped correctly; cars the app no longer lists are marked
 * unavailable. DealerClaw cars already pushed here by DealerClaw are matched by
 * dealerClawCarId, so they are not duplicated.
 *
 * Runs at start-up and every APP_CAR_SYNC_MINUTES (default 120). Manual runs
 * (admin sync button) share the same lock and a 10-minute minimum gap.
 */
import {
  type Query, type QuerySnapshot,
  collection, getDocs, query, where, orderBy, limit, startAfter, documentId,
  type QueryDocumentSnapshot, type DocumentData,
} from "firebase/firestore";
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db as firestore } from "../client/src/lib/firebase";
import { getDb } from "./db";
import { cars } from "../drizzle/schema";
import { parseAddress } from "./_core/carLocation";
import { lookupPostcodes } from "./postcodeGeo";
import { cleanPhone, cleanWebsite, cleanWhatsapp } from "./_core/sellerContact";
import { validSellerId } from "../shared/dealerLink";
import { carUrl, changedCars, submitToIndexNow, submitMainPagesDaily } from "./_core/indexNow";

const LISTED = ["Live", "DealerClaw"];
const PAGE = 500;
const MIN_GAP_MS = 10 * 60 * 1000;

let running: Promise<SyncResult> | null = null;
let lastRun: { at: number; result: SyncResult } | null = null;

export type SyncResult = { listed: number; upserted: number; unlisted: number; errors: number; skipped?: string };

const str = (v: unknown, max = 255) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const int = (v: unknown) => { const n = num(v); return n === null ? null : Math.round(n); };
const https = (v: unknown) => (Array.isArray(v) ? v : []).filter((u) => typeof u === "string" && /^https:\/\//.test(u)).slice(0, 40) as string[];

/** "PORSCHE" -> "Porsche"; keeps short brand names such as BMW, MG, DS as they are. */
export function tidyMake(v: unknown): string {
  const s = str(v, 100) ?? "";
  if (s.length <= 3 || s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s-])[a-z]/g, (c) => c.toUpperCase()).replace(/\bAmg\b/g, "AMG");
}

/** Maps one app car (Firestore carAds document) to this site's `cars` row. */
export function toSiteCar(id: string, d: Record<string, any>) {
  const photos = https(d.photoURLs);
  const fuel = str(d.fuel, 50) ?? (d.Drivetrain_Type === "BEV" ? "Electric" : null);
  const electric = fuel === "Electric";
  const fastMins = int(d.Fastcharge_ChargeTime);
  const accel = num(d.Performance_Acceleration);
  const where = parseAddress(d.address);
  return {
    firebaseId: id,
    make: tidyMake(d.make ?? d.Vehicle_Make) || "Unknown",
    model: str(d.model, 100) ?? "",
    year: int(d.year),
    price: num(d.price) !== null ? String(num(d.price)) : null,
    mileage: int(d.mileage),
    condition: String(d.condition ?? "").toLowerCase() === "new" ? ("new" as const) : ("used" as const),
    bodyType: str(d.bodyType, 50),
    color: str(d.CarColour ?? d.carColour, 50),
    fuelType: fuel,
    transmission: str(d.trans, 50),
    batteryCapacity: electric && num(d.Battery_Capacity_Full) !== null ? String(num(d.Battery_Capacity_Full)) : null,
    range: electric ? int(d.Range_Real) : null,
    realRange: electric ? int(d.Range_Real) : null,
    chargingTime: electric && fastMins ? `${fastMins} min rapid charge (10-80%)` : null,
    acceleration: accel ? `${accel}s 0-62mph` : null,
    evdbVehicleId: electric ? int(d.Vehicle_ID) : null,
    images: photos,
    mainImage: photos[0] ?? null,
    description: typeof d.ad_desc === "string" ? d.ad_desc.slice(0, 20000) : null,
    features: (Array.isArray(d.additionalFeatures) ? d.additionalFeatures : []).filter((f: unknown) => typeof f === "string").slice(0, 60),
    registrationNumber: str(d.carReg, 20),
    isAvailable: true,
    isFeatured: d.adBoosted === true,
    marketplace: "consumer" as const,
    dealerClawCarId: Number.isInteger(d.dealerClawCarId) ? d.dealerClawCarId : null,
    dealerClawDealerId: Number.isInteger(d.dealerClawDealerId) ? d.dealerClawDealerId : null,
    rebeccaReview: typeof d.rebeccaReview === "string" ? d.rebeccaReview : null,
    postcode: where.postcode,
    town: where.town,
    // Selling dealer (only "Live" One Auto and "DealerClaw" stock is synced: trade sellers).
    sellerName: str(d.sellerName, 200),
    sellerPhone: cleanPhone(d.sellerPrimaryTel) ?? cleanPhone(d.sellerSecondTel),
    sellerWhatsapp: cleanWhatsapp(d.sellerWhatAppTel, d.dealerWhatsAppUrl),
    sellerWebsite: cleanWebsite(d.sellerWebsite),
    sellerId: validSellerId(String(d.sellerId ?? "")),
    sellerMobile: cleanPhone(d.sellerMobileTel),
    sellerAddress: str(d.address, 255),
    latitude: null as string | null,
    longitude: null as string | null,
  };
}

async function fetchListed(status: string): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const out: QueryDocumentSnapshot<DocumentData>[] = [];
  let last: QueryDocumentSnapshot<DocumentData> | null = null;
  for (;;) {
    const q: Query<DocumentData> = last
      ? query(collection(firestore, "carAds"), where("adStatus", "==", status), orderBy(documentId()), startAfter(last), limit(PAGE))
      : query(collection(firestore, "carAds"), where("adStatus", "==", status), orderBy(documentId()), limit(PAGE));
    const snap: QuerySnapshot<DocumentData> = await getDocs(q);
    out.push(...snap.docs);
    if (snap.docs.length < PAGE) return out;
    last = snap.docs[snap.docs.length - 1];
  }
}

async function runSync(): Promise<SyncResult> {
  const db = await getDb();
  if (!db) return { listed: 0, upserted: 0, unlisted: 0, errors: 0, skipped: "database unavailable" };

  const docs = (await Promise.all(LISTED.map(fetchListed))).flat();
  const rows = docs.map((d) => toSiteCar(d.id, d.data())).filter((r) => r.make && r.model);
  const listedIds = new Set(rows.map((r) => r.firebaseId));

  // DealerClaw cars DealerClaw already pushed here: adopt that row instead of duplicating it.
  const dcIds = rows.map((r) => r.dealerClawCarId).filter((n): n is number => Number.isInteger(n));
  for (let i = 0; i < dcIds.length; i += PAGE) {
    const pushed = await db.select({ id: cars.id, dc: cars.dealerClawCarId }).from(cars)
      .where(and(inArray(cars.dealerClawCarId, dcIds.slice(i, i + PAGE)), isNull(cars.firebaseId)));
    for (const p of pushed) {
      try {
        await db.update(cars).set({ firebaseId: `dc_${p.dc}` }).where(eq(cars.id, p.id));
      } catch {
        // a row with that firebaseId already exists: leave the old pushed row alone
      }
    }
  }

  // Dealer coordinates from the postcode (cached; a failure leaves them null, never fails the sync).
  try {
    const geo = await lookupPostcodes(db, rows.map((r) => r.postcode).filter((p): p is string => !!p));
    for (const r of rows) {
      const ll = r.postcode ? geo.get(r.postcode) : null;
      if (ll) { r.latitude = ll.lat.toFixed(7); r.longitude = ll.lng.toFixed(7); }
    }
  } catch (err) {
    console.error("[AppCarSync] postcode lookup failed:", (err as Error)?.message?.slice(0, 300));
  }

  // What the site had before this run, so only real changes are sent to IndexNow afterwards.
  const before = new Map<string, { price: unknown; mileage: unknown; isAvailable: unknown }>();
  try {
    const prev = await db.select({ fb: cars.firebaseId, price: cars.price, mileage: cars.mileage, isAvailable: cars.isAvailable })
      .from(cars).where(isNotNull(cars.firebaseId));
    for (const p of prev) if (p.fb) before.set(p.fb, p);
  } catch (err) {
    console.error("[AppCarSync] could not read current cars:", (err as Error)?.message?.slice(0, 300));
  }

  let upserted = 0, errors = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    try {
      await db.insert(cars).values(chunk as any).onDuplicateKeyUpdate({
        set: {
          make: sqlValues("make"), model: sqlValues("model"), year: sqlValues("year"), price: sqlValues("price"),
          mileage: sqlValues("mileage"), condition: sqlValues("condition"), bodyType: sqlValues("bodyType"),
          color: sqlValues("color"), fuelType: sqlValues("fuelType"), transmission: sqlValues("transmission"),
          batteryCapacity: sqlValues("batteryCapacity"), range: sqlValues("range"), realRange: sqlValues("realRange"),
          chargingTime: sqlValues("chargingTime"), acceleration: sqlValues("acceleration"), evdbVehicleId: sqlValues("evdbVehicleId"),
          images: sqlValues("images"), mainImage: sqlValues("mainImage"), description: sqlValues("description"),
          features: sqlValues("features"), registrationNumber: sqlValues("registrationNumber"), isAvailable: sqlValues("isAvailable"),
          isFeatured: sqlValues("isFeatured"),
          dealerClawCarId: sqlValues("dealerClawCarId"), dealerClawDealerId: sqlValues("dealerClawDealerId"),
          rebeccaReview: sqlValues("rebeccaReview"),
          // Keep a car's coordinates when this sync couldn't look them up but its postcode hasn't
          // changed. Set before postcode: MySQL applies these assignments left to right.
          latitude: keepCoord("latitude"), longitude: keepCoord("longitude"),
          postcode: sqlValues("postcode"), town: sqlValues("town"),
          sellerName: sqlValues("sellerName"), sellerPhone: sqlValues("sellerPhone"),
          sellerWhatsapp: sqlValues("sellerWhatsapp"), sellerWebsite: sqlValues("sellerWebsite"),
          sellerId: sqlValues("sellerId"), sellerMobile: sqlValues("sellerMobile"), sellerAddress: sqlValues("sellerAddress"),
        } as any,
      });
      upserted += chunk.length;
    } catch (err) {
      errors += chunk.length;
      console.error("[AppCarSync] upsert failed:", (err as Error).message.slice(0, 300));
    }
  }

  // Cars the app no longer lists (sold or removed) come off this site too.
  let unlisted = 0;
  if (rows.length > 0) {
    const current = await db.select({ id: cars.id, fb: cars.firebaseId }).from(cars)
      .where(and(isNotNull(cars.firebaseId), eq(cars.isAvailable, true)));
    const gone = current.filter((c) => c.fb && !listedIds.has(c.fb)).map((c) => c.id);
    for (let i = 0; i < gone.length; i += PAGE) {
      await db.update(cars).set({ isAvailable: false }).where(inArray(cars.id, gone.slice(i, i + PAGE)));
    }
    unlisted = gone.length;
    await tellSearchEngines(db, before.size ? changedCars(before, rows) : [], gone);
  }

  const result = { listed: rows.length, upserted, unlisted, errors };
  console.log("[AppCarSync] done", result);
  return result;
}

/** New, changed and sold cars go to IndexNow (Bing). Skipped on an empty site, where the sitemap does the job. */
async function tellSearchEngines(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, changedFb: string[], goneIds: number[]) {
  try {
    const ids = [...goneIds];
    for (let i = 0; i < changedFb.length; i += PAGE) {
      const found = await db.select({ id: cars.id }).from(cars).where(inArray(cars.firebaseId, changedFb.slice(i, i + PAGE)));
      ids.push(...found.map((f) => f.id));
    }
    await submitToIndexNow(ids.map(carUrl), `car sync (${changedFb.length} new or changed, ${goneIds.length} sold)`);
  } catch (err) {
    console.error("[AppCarSync] IndexNow:", (err as Error)?.message?.slice(0, 300));
  }
  await submitMainPagesDaily();
}

// latitude = IF(new is null and postcode unchanged, old, new)
function keepCoord(col: "latitude" | "longitude") {
  return sql.raw(`IF(VALUES(\`${col}\`) IS NULL AND \`postcode\` <=> VALUES(\`postcode\`), \`${col}\`, VALUES(\`${col}\`))`);
}

// MySQL: ON DUPLICATE KEY UPDATE col = VALUES(col)
function sqlValues(col: keyof typeof cars.$inferInsert) {
  return sql.raw(`VALUES(\`${String(col)}\`)`);
}

/** Runs the sync unless one is running or one finished under 10 minutes ago. */
export async function syncAppCars(opts: { force?: boolean } = {}): Promise<SyncResult> {
  if (running) return running;
  if (!opts.force && lastRun && Date.now() - lastRun.at < MIN_GAP_MS) {
    return { ...lastRun.result, skipped: "ran in the last 10 minutes" };
  }
  running = runSync()
    .then((result) => { lastRun = { at: Date.now(), result }; return result; })
    .finally(() => { running = null; });
  return running;
}

/** Start-up and periodic sync. APP_CAR_SYNC_MINUTES=0 turns it off. */
export function scheduleAppCarSync() {
  const minutes = Number(process.env.APP_CAR_SYNC_MINUTES ?? 120);
  if (!Number.isFinite(minutes) || minutes <= 0) return;
  const run = () => syncAppCars({ force: true }).catch((err) => console.error("[AppCarSync] failed:", err?.message ?? err));
  setTimeout(run, 60_000);
  setInterval(run, Math.max(15, minutes) * 60_000);
}
