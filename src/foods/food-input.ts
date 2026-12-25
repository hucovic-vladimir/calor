import { parseAmount, parseDecimal } from "../numbers.ts";
import { MACROS, MAX_KCAL, MAX_MACRO, type Macro } from "../nutrition.ts";
import type { Nutrients } from "../types.ts";

export type FoodFields = Record<"name" | "brand" | "package" | "kcal" | Macro, string>;
export type FoodErrors = Partial<Record<keyof FoodFields, string>>;
export type ParsedFood = { name: string; brand: string | null; packageSize: number | null; per100: Nutrients };

/** Checks the "add manually" form. An empty macro stays unknown; it never becomes 0. */
export function parseFoodFields(fields: FoodFields): { food: ParsedFood } | { errors: FoodErrors } {
  const errors: FoodErrors = {};
  const name = fields.name.trim();
  if (!name) errors.name = "Enter a name.";

  const packageSize = parseAmount(fields.package);
  if (packageSize === null && fields.package.trim() !== "") errors.package = "Enter a number above 0, or leave empty.";

  const kcal = parseDecimal(fields.kcal);
  if (fields.kcal.trim() === "") errors.kcal = "Enter the calories.";
  else if (kcal === null) errors.kcal = "Enter a number, such as 250 or 62,5.";
  else if (kcal > MAX_KCAL) errors.kcal = `No food has over ${MAX_KCAL} kcal. Did you enter the kJ value?`;

  const macros: Record<Macro, number | null> = { protein: null, carbs: null, fat: null };
  for (const macro of MACROS) {
    if (fields[macro].trim() === "") continue;
    const value = parseDecimal(fields[macro]);
    if (value === null) errors[macro] = "Enter a number, or leave empty.";
    else if (value > MAX_MACRO) errors[macro] = `Can't be over ${MAX_MACRO} g.`;
    else macros[macro] = value;
  }

  if (kcal === null || Object.keys(errors).length > 0) return { errors };
  return { food: { name, brand: fields.brand.trim() || null, packageSize, per100: { kcal, ...macros } } };
}
