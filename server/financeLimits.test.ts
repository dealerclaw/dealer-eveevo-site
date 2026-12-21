import { describe, it, expect } from "vitest";
import { activeApplicationIds, applicationIdOf, canApplyForAnother, isRemoved, withdrawEmail, MAX_CARS } from "./_core/financeLimits";

const app = (id: number, removedAt?: string) => ({ responseData: { success: true, proposal: { applicationId: id }, ...(removedAt ? { removedAt } : {}) } });
const check = { responseData: { success: true, applicationReference: "123" } };

describe("one-click finance: 5-car limit and removal", () => {
  it("reads the application id, not a pre-approval check", () => {
    expect(applicationIdOf(app(42))).toBe(42);
    expect(applicationIdOf(check)).toBeNull();
    expect(applicationIdOf({ responseData: null })).toBeNull();
  });

  it("knows a removed application", () => {
    expect(isRemoved(app(1))).toBe(false);
    expect(isRemoved(app(1, "2026-12-20T10:00:00Z"))).toBe(true);
  });

  it("counts website and app applications once each, leaving out checks", () => {
    const ids = activeApplicationIds([check, app(1), app(2)], [{ applicationId: 2 }, { applicationId: 3 }]);
    expect(ids.sort()).toEqual([1, 2, 3]);
  });

  it("leaves out cars removed here or in the app", () => {
    const ids = activeApplicationIds([app(1, "2026-12-20"), app(2)], [{ applicationId: 1 }, { applicationId: 3 }, { applicationId: 4 }], [4]);
    expect(ids.sort()).toEqual([2, 3]);
  });

  it("allows up to five cars at once", () => {
    expect(MAX_CARS).toBe(5);
    expect(canApplyForAnother(4)).toBe(true);
    expect(canApplyForAnother(5)).toBe(false);
    const five = [1, 2, 3, 4, 5].map(i => app(i));
    expect(canApplyForAnother(activeApplicationIds(five).length)).toBe(false);
    // Removing one frees a place.
    five[0] = app(1, "2026-12-20");
    expect(canApplyForAnother(activeApplicationIds(five).length)).toBe(true);
  });

  it("writes the withdrawal email with the references", () => {
    const m = withdrawEmail({ applicationId: 987, name: "Mr Sam Test", email: "sam@example.com", car: "2022 Kia EV6", quoteId: "555" });
    expect(m.subject).toContain("987");
    expect(m.text).toContain("Application reference: 987");
    expect(m.text).toContain("Quote reference: 555");
    expect(m.text).toContain("2022 Kia EV6");
  });
});
