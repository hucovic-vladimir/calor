import type { GoalPlan } from "../types.ts";

/**
 * How many calories a body needs, and how its weight follows what it eats.
 *
 * Resting energy is the Mifflin-St Jeor equation (1990, doi:10.1093/ajcn/51.2.241).
 * Weight change is the NIH model behind the Body Weight Planner: Hall et al., Lancet
 * 2011, doi:10.1016/S0140-6736(11)60812-X. Equation numbers refer to its web appendix.
 * Its water and glycogen changes (1 and 2) are left out: they come back when the diet ends.
 */
export type Body = Pick<GoalPlan, "sex" | "age" | "heightCm" | "weightKg">;

const KJ_PER_KCAL = 4.184;
const kcal = (kj: number) => kj / KJ_PER_KCAL;

/** Energy in a kg of tissue. */
const FAT_ENERGY = kcal(39_500);
const LEAN_ENERGY = kcal(7_600);
/** What a kg of tissue burns at rest in a day. */
const FAT_BURN = kcal(13);
const LEAN_BURN = kcal(92);
/** What it costs to build a kg of tissue. */
const FAT_COST = kcal(750);
const LEAN_COST = kcal(960);
/** The share of eaten energy that digesting it takes. */
const DIGESTION = 0.1;
/** The body burns less when it gets less: this share of the change, reached over some weeks. */
const ADAPTATION = 0.14;
const ADAPTATION_DAYS = 14;
/** Splits a change between fat and lean tissue. */
const PARTITION = (10.4 * LEAN_ENERGY) / FAT_ENERGY;

export function restingKcal({ sex, age, heightCm, weightKg }: Body): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
}

/** Equation 4. Very lean people can come out too low, so there is a minimum. */
function bodyFatKg({ sex, age, heightCm, weightKg }: Body): number {
  const logBmi = Math.log(weightKg / (heightCm / 100) ** 2);
  const percent = 0.14 * age + (sex === "male" ? 37.31 * logBmi - 103.94 : 39.96 * logBmi - 102.01);
  return (Math.max(percent, 3) / 100) * weightKg;
}

/** A body that can be fed one day at a time. `activity` is total energy divided by resting energy. */
function simulate(body: Body, activity: number) {
  const resting = restingKcal(body);
  const maintenance = resting * activity;
  let fat = bodyFatKg(body);
  let lean = body.weightKg - fat;
  let adaptation = 0;
  // Equation 8: what moving a kg of body weight around takes in a day.
  const movement = ((1 - DIGESTION) * maintenance - resting) / body.weightKg;
  const burn = () => FAT_BURN * fat + LEAN_BURN * lean + movement * (fat + lean);
  // The constant in equation 5. Makes the weight stable when eating at maintenance.
  const constant = (1 - DIGESTION) * maintenance - burn();

  return {
    weight: () => fat + lean,
    eat(intake: number) {
      adaptation += (ADAPTATION * (intake - maintenance) - adaptation) / ADAPTATION_DAYS;
      const leanShare = PARTITION / (PARTITION + fat);
      const buildCost = (FAT_COST * (1 - leanShare)) / FAT_ENERGY + (LEAN_COST * leanShare) / LEAN_ENERGY;
      // Equation 9: energy spent depends on the tissue change, which depends on the energy spent.
      const spent = (constant + burn() + DIGESTION * intake + adaptation + buildCost * intake) / (1 + buildCost);
      fat += ((1 - leanShare) * (intake - spent)) / FAT_ENERGY;
      lean += (leanShare * (intake - spent)) / LEAN_ENERGY;
    },
  };
}

/** The weight after eating the same amount every day. */
export function weightAfter(body: Body, activity: number, intake: number, days: number): number {
  const { eat, weight } = simulate(body, activity);
  for (let day = 0; day < days; day++) eat(intake);
  return weight();
}

/** The weight on the morning of each day, and on the morning after the last one. */
export function dailyWeights(body: Body, activity: number, intakes: readonly number[]): number[] {
  const { eat, weight } = simulate(body, activity);
  return [
    weight(),
    ...intakes.map((intake) => {
      eat(intake);
      return weight();
    }),
  ];
}

/** The daily calories that lead to a weight in a number of days. */
export function intakeForTarget(body: Body, activity: number, targetKg: number, days: number): number {
  let low = 0;
  let high = 10_000;
  while (high - low > 0.5) {
    const middle = (low + high) / 2;
    if (weightAfter(body, activity, middle, days) > targetKg) high = middle;
    else low = middle;
  }
  return (low + high) / 2;
}

/** The daily calories that keep a new weight once the body has settled there. */
export function intakeToStayAt(body: Body, activity: number, targetKg: number): number {
  return intakeForTarget(body, activity, targetKg, 15 * 365);
}
