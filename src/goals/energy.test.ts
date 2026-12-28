import { describe, expect, it } from "vitest";
import { intakeForTarget, intakeToStayAt, restingKcal, weightAfter, type Body } from "./energy.ts";

const man: Body = { sex: "male", age: 30, heightCm: 180, weightKg: 85 };
const woman: Body = { sex: "female", age: 30, heightCm: 167, weightKg: 70 };

describe("restingKcal", () => {
  it("is the Mifflin-St Jeor equation", () => {
    expect(restingKcal(man)).toBe(1830);
    expect(restingKcal(woman)).toBe(1432.75);
  });
});

describe("weightAfter", () => {
  it("stays the same at maintenance", () => {
    expect(weightAfter(man, 1.6, 1830 * 1.6, 1000)).toBeCloseTo(85, 6);
  });

  it("follows the paper's rule of thumb", () => {
    // 100 kJ a day less is about 1 kg in the end: half after 1 year, 95% after 3.
    const body: Body = { sex: "male", age: 35, heightCm: 178, weightKg: 100 };
    const lost = (years: number) => 100 - weightAfter(body, 1.5, restingKcal(body) * 1.5 - 1000 / 4.184, years * 365);
    expect(lost(20)).toBeGreaterThan(9);
    expect(lost(20)).toBeLessThan(12.5);
    expect(lost(1) / lost(20)).toBeCloseTo(0.5, 1);
    expect(lost(3) / lost(20)).toBeGreaterThan(0.88);
  });

  it("loses less than the 7,700 kcal rule says", () => {
    expect(85 - weightAfter(man, 1.6, 1830 * 1.6 - 500, 365)).toBeLessThan((500 * 365) / 7700);
  });
});

describe("intakeForTarget", () => {
  it("reaches the target, down or up", () => {
    for (const [body, target] of [[man, 78], [man, 88], [woman, 63]] as const) {
      expect(weightAfter(body, 1.6, intakeForTarget(body, 1.6, target, 140), 140)).toBeCloseTo(target, 1);
    }
    expect(intakeForTarget(man, 1.6, 78, 140)).toBeCloseTo(2399, -1);
  });

  it("needs less to stay at a lower weight than before, but more than while losing", () => {
    const stay = intakeToStayAt(man, 1.6, 78);
    expect(stay).toBeLessThan(1830 * 1.6);
    expect(stay).toBeGreaterThan(intakeForTarget(man, 1.6, 78, 140));
    expect(stay).toBeCloseTo(2745, -1);
  });
});
