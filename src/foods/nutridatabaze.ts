/**
 * The export file of NutriDatabaze.cz, the Czech food composition database.
 *
 * Its terms forbid passing the data on, so it must never be in this repository, on the
 * site or in an export. The user adds the file in Settings, and it stays on that device.
 * Only the codes of its foods are here.
 */
import type { Food, FoodRef, Nutrients } from "../types.ts";

export type FoodTable = {
  /** Such as "11.26", from the file name. */
  version: string | null;
  /** ISO timestamp. */
  addedAt: string;
  foods: TableFood[];
};
type TableFood = { code: string; name: string; english: string; per100: Nutrients };

/** The message is for the user. */
export class FoodTableError extends Error {}

const COLUMNS = {
  code: "OrigFdCd",
  name: "OrigFdNm",
  english: "EngFdNam",
  kcal: "ENERC [kcal]",
  protein: "PROT [g]",
  /** Without fibre, like on EU labels. "CHOT" includes it. */
  carbs: "CHO [g]",
  fat: "FAT [g]",
};
type Column = keyof typeof COLUMNS;

/** The file is in Windows-1250, but a spreadsheet may have saved it again as UTF-8. */
function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1250").decode(bytes);
  }
}

const tidy = (text: string): string => text.replace(/\s+/g, " ").replace(/,?\s*$/, "").trim();
const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** `null` for "-", which means unknown. A few numbers have a decimal comma. */
function readNumber(text: string): number | null {
  return /^\d+([.,]\d+)?$/.test(text) ? Number(text.replace(",", ".")) : null;
}

export function parseFoodTable(bytes: ArrayBuffer, fileName: string, now: Date): FoodTable {
  const [header = "", ...lines] = decode(bytes).split(/\r?\n/);
  const titles = header.split(";").map(tidy);
  const places = Object.fromEntries(Object.entries(COLUMNS).map(([key, title]) => [key, titles.indexOf(title)])) as Record<Column, number>;
  if (Object.values(places).includes(-1)) {
    throw new FoodTableError("This isn't the export file of NutriDatabaze.cz. Nothing was changed.");
  }

  const rows = lines.filter((line) => line.trim() !== "");
  const foods = rows.flatMap((line): TableFood[] => {
    const cells = line.split(";").map(tidy);
    const cell = (column: Column): string => cells[places[column]] ?? "";
    const kcal = readNumber(cell("kcal"));
    if (cells.length !== titles.length || !/^\d+$/.test(cell("code")) || cell("name") === "" || kcal === null) return [];
    const [protein, carbs, fat] = [readNumber(cell("protein")), readNumber(cell("carbs")), readNumber(cell("fat"))];
    return [{ code: cell("code"), name: capitalize(cell("name")), english: cell("english"), per100: { kcal, protein, carbs, fat } }];
  });
  if (foods.length === 0 || foods.length < rows.length * 0.95) {
    throw new FoodTableError("This file is damaged or incomplete. Nothing was changed.");
  }
  return { version: /v(\d+(?:\.\d+)*)/i.exec(fileName)?.[1] ?? null, addedAt: now.toISOString(), foods };
}

/**
 * Which of the app's basic foods gets its values from which code. The app's own names, other
 * names and sizes stay. Only for the same food in the same state: raw, dry or cooked, and
 * with about the same fat.
 */
const REPLACED: Record<FoodRef, string> = {
  // Fruit
  "base:jablko": "0037",
  "base:banan": "0032",
  "base:pomeranc": "0041",
  "base:mandarinka": "0485",
  "base:citron": "0035",
  "base:grapefruit": "0361",
  "base:hruska": "0036",
  "base:broskev": "0034",
  "base:nektarinka": "0360",
  "base:merunka": "0040",
  "base:svestka": "0044",
  "base:tresne": "0045",
  "base:hrozny": "0373",
  "base:jahody": "0038",
  "base:maliny": "0333",
  "base:boruvky": "0033",
  "base:ostruziny": "0334",
  "base:rybiz-cerveny": "0043",
  "base:angrest": "0366",
  "base:kiwi": "0039",
  "base:ananas": "0332",
  "base:mango": "0365",
  "base:avokado": "0486",
  "base:rozinky": "0047",
  "base:datle": "0364",
  "base:svestky-susene": "0484",
  "base:fiky-susene": "0363",
  // Vegetables
  "base:cibule": "0051",
  "base:cesnek": "0053",
  "base:rajce": "0070",
  "base:okurka": "0063",
  "base:paprika-cervena": "0065",
  "base:paprika-zelena": "0064",
  "base:mrkev": "0062",
  "base:brambory-syrove": "0194",
  "base:brambory-varene": "0506",
  "base:bataty": "0619",
  "base:brokolice": "0049",
  "base:kvetak": "0061",
  "base:zeli-bile": "0076",
  "base:zeli-cervene": "0077",
  "base:zeli-pekingske": "0075",
  "base:kapusta": "0056",
  "base:kedlubna": "0058",
  "base:salat-hlavkovy": "0073",
  "base:spenat": "0074",
  "base:cuketa": "0052",
  "base:lilek": "0466",
  "base:dyne": "0492",
  "base:zampiony": "0246",
  "base:redkvicky": "0071",
  "base:repa-cervena": "0072",
  "base:celer-bulvovy": "0050",
  "base:celer-rapikaty": "0620",
  "base:pastinak": "0642",
  "base:porek": "0069",
  "base:hrasek": "0055",
  "base:fazolky-zelene": "0054",
  // Grains, pulses, nuts and seeds
  "base:ryze-bila-syrova": "0181",
  "base:ryze-bila-varena": "0504",
  "base:ryze-natural-syrova": "0182",
  "base:ryze-natural-varena": "0505",
  "base:testoviny-suche": "0202",
  "base:testoviny-varene": "0501",
  "base:vlocky-ovesne": "0188",
  "base:pohanka-sucha": "1000",
  "base:kuskus-suchy": "0488",
  "base:bulgur-suchy": "1008",
  "base:quinoa-sucha": "0668",
  "base:jahly-suche": "0581",
  "base:kroupy-suche": "0177",
  "base:mouka-psenicna": "0146",
  "base:mouka-celozrnna": "0150",
  "base:mouka-zitna": "0339",
  "base:krupice": "0149",
  "base:skrob-kukuricny": "0183",
  "base:cocka-sucha": "0092",
  "base:cocka-varena": "0495",
  "base:cizrna-sucha": "0582",
  "base:fazole-cervene-suche": "0654",
  "base:fazole-bile-suche": "0090",
  "base:fazole-bile-varene": "0496",
  "base:hrach-suchy": "0091",
  "base:hrach-vareny": "0497",
  "base:mandle": "0087",
  "base:orechy-vlasske": "0088",
  "base:orechy-liskove": "0335",
  "base:kesu": "0370",
  "base:arasidy": "0367",
  "base:pistacie": "0368",
  "base:seminka-slunecnicova": "0371",
  "base:seminka-dynova": "0369",
  "base:seminka-lnena": "0617",
  "base:seminka-sezamova": "0894",
  "base:kokos-strouhany": "0089",
  // Eggs, meat and fish
  "base:vejce-syrove": "0078",
  "base:bilek": "0079",
  "base:zloutek": "0080",
  "base:kureci-prsa-syrova": "0230",
  "base:kureci-stehno-syrove": "0229",
  "base:kureci-jatra": "0226",
  "base:kruti-prsa-syrova": "0452",
  "base:veprova-panenka-syrova": "1143",
  "base:veprova-pecene-syrova": "1144",
  "base:veprova-plec-syrova": "1142",
  "base:veprova-plec-pecena": "0271",
  "base:veprova-kyta-syrova": "1136",
  "base:veprovy-bucek-syrovy": "0287",
  "base:veprova-jatra": "0204",
  "base:hovezi-zadni-syrove": "1110",
  "base:hovezi-svickova-syrova": "1120",
  "base:losos-syrovy": "0389",
  "base:pstruh-syrovy": "0329",
  "base:kapr-syrovy": "0239",
  "base:kapr-peceny": "0326",
  "base:treska-syrova": "0242",
  "base:krevety-syrove": "0806",
  // Fats, sugar and drinks
  "base:olej-olivovy": "0382",
  "base:olej-slunecnicovy": "0086",
  "base:olej-repkovy": "0084",
  "base:sadlo": "0082",
  "base:cukr": "0190",
  "base:med": "0192",
  "base:kakao": "0345",
  "base:pivo-svetle": "0425",
  "base:vino-cervene": "0378",
  "base:vino-bile": "0379",
  // Milk and cheese
  "typical-cz:mleko-polotucne": "0113",
  "typical-cz:mleko-plnotucne": "0112",
  "typical-cz:kefir": "0121",
  "typical-cz:podmasli": "0447",
  "typical-cz:smetana-na-vareni": "0117",
  "typical-cz:smetana-ke-slehani": "0119",
  "typical-cz:smetana-ke-slehani-30": "0118",
  "typical-cz:smetana-zakysana": "0123",
  "typical-cz:maslo": "0128",
  "typical-cz:jogurt-bily": "0126",
  "typical-cz:tvaroh-odtucneny": "0130",
  "typical-cz:tvaroh-polotucny": "0132",
  "typical-cz:tvaroh-tucny": "0133",
  "typical-cz:eidam-30": "0135",
  "typical-cz:hermelin": "0099",
  "typical-cz:niva": "0104",
  "typical-cz:balkansky-syr": "0096",
  "typical-cz:tvaruzky": "0105",
  // Bread and the rest
  "typical-cz:chleb": "0195",
  "typical-cz:rohlik": "1196",
  "typical-cz:veka": "0201",
  "typical-cz:vanocka": "0792",
  "typical-cz:knedlik-houskovy": "0157",
  "typical-cz:kecup": "0395",
  "typical-cz:horcice": "0264",
  "typical-cz:majoneza": "0081",
  "typical-cz:arasidove-maslo": "0464",
  "typical-cz:cokolada-mlecna": "0347",
  "typical-cz:cokolada-horka": "0349",
};

/**
 * Not worth finding: meat for factories, the same cut listed for each fat content, and old
 * values of restaurants that have their own source here.
 */
const HIDDEN = /výrobní|strojně oddělen|separovatelný tuk|ořez|\(firma /i;
/** A roll with as little water as a dried one, so its calories are too high for a fresh one. */
const HIDDEN_CODES = ["0196"];

/** In "Maso kuřecí, prsa", people search for the second word, not for "maso". */
const GROUP = /^(?:Maso|Sýr|Koření|Houby|Semena|Ořechy?|Salám|Omáčka),? (.+)$/;

/** The table is per 100 g. Only milk drinks are in ml here, and all of them weigh about this much. */
const GRAMS_PER_ML = 1.03;

function per100Of({ kcal, protein, carbs, fat }: Nutrients, unit: Food["unit"]): Nutrients {
  if (unit !== "ml") return { kcal, protein, carbs, fat };
  const convert = (value: number): number => Math.round(value * GRAMS_PER_ML * 10) / 10;
  const orNull = (value: number | null) => (value === null ? null : convert(value));
  return { kcal: convert(kcal), protein: orNull(protein), carbs: orNull(carbs), fat: orNull(fat) };
}

/** Uses the table's values for the foods it has too, and adds the rest of it after them. */
export function withFoodTable(foods: Food[], table: FoodTable): Food[] {
  const byCode = new Map(table.foods.map((food) => [food.code, food]));
  const used = new Set(HIDDEN_CODES);
  const own = foods.map((food) => {
    const code = REPLACED[food.ref];
    const found = code === undefined ? undefined : byCode.get(code);
    if (!found) return food;
    used.add(found.code);
    return { ...food, per100: per100Of(found.per100, food.unit), origin: `NutriDatabaze.cz: ${found.name}` };
  });
  const added = table.foods
    .filter(({ code, name }) => !used.has(code) && !HIDDEN.test(name))
    .map(({ code, name, english, per100 }): Food => {
      const inGroup = GROUP.exec(name)?.[1];
      return {
        ref: `nutridatabaze:${code}`,
        name,
        brand: null,
        per100,
        unit: "g",
        basic: "less common",
        origin: "NutriDatabaze.cz",
        aliases: [...(english ? [english] : []), ...(inGroup ? [inGroup] : [])],
      };
    });
  return [...own, ...added];
}

/** How many of the app's own foods get their values from the table, for Settings. */
export const isReplaced = ({ ref, origin }: Food): boolean => origin !== undefined && !ref.startsWith("nutridatabaze:");
