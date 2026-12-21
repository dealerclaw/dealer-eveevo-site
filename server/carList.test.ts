// Browse page's server-side filters, sort and paging (cars.list), checked as the SQL they produce.
import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/mysql-core";
import { cars, evVehicles } from "../drizzle/schema";
import { carListConditions, carListOrder, likeText, type CarListFilters, type CarSort } from "./db";

const qb = new QueryBuilder();
function where(filters?: CarListFilters) {
  return qb.select({ id: cars.id }).from(cars)
    .leftJoin(evVehicles, eq(cars.evdbVehicleId, evVehicles.id))
    .where(and(...carListConditions(filters))).toSQL();
}
function order(sort?: CarSort) {
  return qb.select({ id: cars.id }).from(cars).orderBy(...carListOrder(sort)).toSQL().sql.split(" order by ")[1];
}

describe("carListConditions", () => {
  it("public listing: available, consumer, app cars only", () => {
    const { sql } = where();
    expect(sql).toContain("`cars`.`isAvailable` = ?");
    expect(sql).toContain("`cars`.`marketplace` = ?");
    expect(sql).toContain("`cars`.`firebaseId` is not null");
  });

  it("search: every word must match make, model, body or fuel", () => {
    const { sql, params } = where({ search: "  tesla   model 3 " });
    expect(sql.match(/CONCAT_WS\(' ', `cars`.`make`, `cars`.`model`, `cars`.`bodyType`, `cars`.`fuelType`\) LIKE \?/g)).toHaveLength(3);
    expect(params).toEqual(expect.arrayContaining(["%tesla%", "%model%", "%3%"]));
  });

  it("search escapes LIKE wildcards and is a bound parameter", () => {
    expect(likeText("50%_off\\")).toBe("%50\\%\\_off\\\\%");
    const { sql, params } = where({ search: "'; drop table cars; --" });
    expect(sql).not.toContain("drop table");
    expect(params).toContain("%';%");
  });

  it("search caps at 6 words", () => {
    const { sql } = where({ search: "a b c d e f g h" });
    expect(sql.match(/LIKE \?/g)).toHaveLength(6);
  });

  it("BEV matches the EV database or, with no match, fuel Electric", () => {
    const { sql, params } = where({ drivetrainTypes: ["BEV"] });
    expect(sql).toContain("`evVehicles`.`drivetrain_type` in (?)");
    expect(sql).toContain("`evVehicles`.`drivetrain_type` IS NULL");
    expect(sql).toContain("`cars`.`fuelType` = ?");
    expect(params).toContain("Electric");
    expect(sql).not.toContain("%Hybrid%");
  });

  it("a hybrid drivetrain also finds hybrids with no EV-database match", () => {
    const { sql, params } = where({ drivetrainTypes: ["PHEV", "HEV"] });
    expect(sql).toContain("`evVehicles`.`drivetrain_type` in (?, ?)");
    expect(sql).toContain("`cars`.`fuelType` like ?");
    expect(params).toContain("%Hybrid%");
    expect(params).not.toContain("Electric");
  });

  it("ignores unknown drivetrain values", () => {
    expect(where({ drivetrainTypes: ["XYZ"] }).sql).not.toContain("drivetrain_type");
  });

  it("reviewed only", () => {
    expect(where({ reviewedOnly: true }).sql).toContain("`cars`.`rebeccaReview` IS NOT NULL AND `cars`.`rebeccaReview` <> ''");
  });

  it("existing filters still apply", () => {
    const { sql, params } = where({ make: "TESLA", minPrice: 10000, maxPrice: 20000, minMileage: 0, condition: "used" });
    expect(sql).toContain("`cars`.`make` = ?");
    expect(sql).toContain("`cars`.`price` >= ?");
    expect(sql).toContain("`cars`.`price` <= ?");
    expect(params).toEqual(expect.arrayContaining(["TESLA", "10000", "20000", "used"]));
  });

  it("fuel Electric is exact, so hybrids (\"Petrol Electric Hybrid\") don't match", () => {
    const { sql, params } = where({ fuelType: "electric" });
    expect(sql).toContain("`cars`.`fuelType` = ?");
    expect(params).toContain("Electric");
  });

  it("other fuels match part of the name, wildcards escaped", () => {
    const { sql, params } = where({ fuelType: "Hybrid" });
    expect(sql).toContain("`cars`.`fuelType` like ?");
    expect(params).toContain("%Hybrid%");
    expect(where({ fuelType: "50%" }).params).toContain("%50\\%%");
  });

  it("no range filter by default, so hybrids (no range) are not hidden", () => {
    expect(where({}).sql).not.toContain("realRange");
  });
});

describe("carListOrder", () => {
  it("newest first, id breaks ties", () => {
    expect(order()).toBe("`cars`.`createdAt` desc, `cars`.`id` desc");
    expect(order("newest")).toBe(order());
  });
  it("price low to high, unpriced last", () => {
    expect(order("price-low")).toBe("`cars`.`price` IS NULL, `cars`.`price` asc, `cars`.`id` desc");
  });
  it("price high to low, unpriced last", () => {
    expect(order("price-high")).toBe("`cars`.`price` IS NULL, `cars`.`price` desc, `cars`.`id` desc");
  });
  it("mileage low to high, unknown last", () => {
    expect(order("mileage-low")).toBe("`cars`.`mileage` IS NULL, `cars`.`mileage` asc, `cars`.`id` desc");
  });
  it("longest range first, no range (hybrids) last", () => {
    expect(order("range-high")).toBe("COALESCE(`cars`.`realRange`, `cars`.`range`) IS NULL, COALESCE(`cars`.`realRange`, `cars`.`range`) DESC, `cars`.`id` desc");
  });
});

describe("near a point", () => {
  it("no near filter: no location conditions, sorts unchanged", () => {
    expect(where({ make: "Tesla" }).sql).not.toContain("latitude");
    expect(order("nearest")).toBe(order("newest"));
  });

  it("bounding box on latitude/longitude plus exact haversine radius", () => {
    const { sql, params } = where({ nearLat: 51.6633, nearLng: -3.8049, radiusMiles: 25 });
    expect(sql).toContain("`cars`.`latitude` BETWEEN ? AND ?");
    expect(sql).toContain("`cars`.`longitude` BETWEEN ? AND ?");
    expect(sql).toMatch(/ASIN\(SQRT\(.*\) <= \?/);
    expect(params).toEqual(expect.arrayContaining([(51.6633 - 25 / 69).toFixed(7), (51.6633 + 25 / 69).toFixed(7), 25]));
  });

  it("radius defaults to 50 and is capped at 300", () => {
    expect(where({ nearLat: 52, nearLng: -1 }).params).toContain(50);
    expect(where({ nearLat: 52, nearLng: -1, radiusMiles: 1000 }).params).toContain(300);
  });

  it("needs both coordinates", () => {
    expect(where({ nearLat: 52 }).sql).not.toContain("latitude");
  });

  it("nearest sorts by distance when a point is given", () => {
    const sql = qb.select({ id: cars.id }).from(cars)
      .orderBy(...carListOrder("nearest", { nearLat: 52, nearLng: -1 })).toSQL().sql.split(" order by ")[1];
    expect(sql).toMatch(/^\(7917\.6 \* ASIN\(.*\) ASC, `cars`.`id` desc$/);
  });
});
