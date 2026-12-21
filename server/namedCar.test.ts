import { describe, expect, it } from "vitest";
import { strictModels } from "./_core/namedCar";

const sug = [{ make: "Tesla", model: "Model 3" }, { make: "Kia", model: "Niro" }, { make: "Volkswagen", model: "ID.3" }];

describe("strictModels", () => {
  it("a named model keeps only that model", () => {
    expect(strictModels("tesla model 3", sug)).toEqual({ named: true, models: [sug[0]] });
    expect(strictModels("vw id3 under 20k", sug).models).toEqual([sug[2]]);
    expect(strictModels("tesla model y", [{ make: "Tesla", model: "Model 3" }, { make: "Tesla", model: "Model Y" }]).models).toEqual([{ make: "Tesla", model: "Model Y" }]);
  });
  it("a named make keeps that make", () => {
    expect(strictModels("a used kia please", sug).models).toEqual([sug[1]]);
    expect(strictModels("mercedes eqa", [{ make: "Mercedes-Benz", model: "EQA" }, sug[1]]).models).toHaveLength(1);
  });
  it("a lifestyle request keeps all", () => {
    expect(strictModels("family SUV under £30k with 250 miles range", sug)).toEqual({ named: false, models: sug });
  });
});
