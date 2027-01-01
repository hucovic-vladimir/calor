# Calor

A personal tracker for calories and macros, with foods sold in Czechia, for daily habits, and for workouts. It is a web app that runs on the phone and works offline. Only habit reminders need a server.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Run the app locally with live reload |
| `npm run build` | Production build in `dist/` |
| `npm test` | Unit tests |
| `npm run test:e2e` | Main flows in WebKit (iPhone size) and Chrome. First run `npx playwright install webkit chromium` |
| `npm run typecheck` | TypeScript check |
| `npm run build:foods` | Rebuild `public/data/foods.json` from the downloaded Open Food Facts export |
| `npm run build:foods -- --refresh` | The same, but download the export again first (about 1.6 GB) |
| `npm run build:sources` | Check `data/sources/` and rebuild the app's copies, see [Adding a source](#adding-a-source) |
| `npm run build:staples` | Rebuild the everyday foods after editing `data/staples-source.json` |
| `npm run build:typical` | Rebuild milk, cheese, bread and similar after editing `scripts/typical-foods.ts`. `build:foods` does this too |
| `npm run build:mcdonalds` | Rebuild the McDonald's foods from its pages. Add `-- --refresh` to download them again |
| `npm run build:kfc` | Rebuild the KFC foods from its table. Add `-- --refresh` to download it again |
| `npm run build:photos` | Download and shrink a front photo for each product. Normally run on GitHub, see [Photos](#photos) |
| `npm run upload:photos` | Upload new photos to Azure Storage. Needs an upload key, see `scripts/upload-photos.ts` |
| `npm run build:icons` | Rebuild the PNG icons after editing `public/icons/icon.svg` |

The data scripts need DuckDB and Poppler (`brew install duckdb poppler`) and run on a development machine only. Commit the files they write. Raw downloads go to `data/raw/`, which git ignores.

## Code layout

- `src/screens/`, `src/components/`: the interface.
- `src/storage/`: the only code that reads or writes user data. Nothing outside it may import Dexie.
- `src/foods/`: the shipped food lists, search, suggestions, and the online barcode lookup (`lookup.ts`).
- `src/goals/`: the goal calculator. `energy.ts` has the published formulas, `plan.ts` the rules and limits, each with its source.
- `src/habits/`: habits and their reminders. `habits.ts` has the rules (which days, and what counts as done, late or missed), `reminders.ts` the times and texts, and `push.ts` is the only code that talks to the reminder server.
- `src/workouts/`: workout plans and logging. `equipment.ts` and `exercises/` have the lists, `plan.ts` makes a plan, `cardio.ts` has the zones and suggestions for cardio, `progress.ts` suggests the next weight, `week.ts` says what is done or missed, and `log.ts` has the changes to a workout that is going on.
- `server/`: the reminder server, with its own dependencies.
- `src/scanner/`: the camera and the barcode reader. The reader and its WASM file load when the scanner opens, and are part of the offline copy.
- `src/nutrition.ts`, `src/history.ts`, `src/numbers.ts`, `src/dates.ts`: calculations, averages, number input and output, and calendar days.
- `src/router.ts`: screens and the back gesture.
- `src/offline.ts`: the service worker, the offline copy, and updates. It is not active in `npm run dev`; use `npm run build` and `npm run preview`.
- `src/backup.ts`: the export format and the checks on imported files.

A new version never takes over by itself. The app offers an update on the Food, Habits, Workouts, History and Settings screens, and a window with an open form reloads only after the form is closed.

## Deployment

A push to `main` runs all tests on GitHub Actions, then uploads the tested build to Azure Static Web Apps. If a test fails, nothing is deployed. Caching, app routes and the content security policy are in `public/staticwebapp.config.json`. Any new outside request has to be allowed there first.

## Food data

Nutrients are per 100 g or 100 ml. `null` means unknown, never zero. The formats of the files the app loads are in `src/foods/food-file.ts`.

**`foods.json`**: packaged products from Open Food Facts, by barcode. First those marked as sold in Czechia, then those marked for Slovakia, and those whose barcode was issued in Czechia (859) or Slovakia (858). Search shows the second group after equally good matches, because it includes products that are only made here and sold elsewhere. A barcode only tells where its owner registered it, so it never leaves a product out. Anything else is looked up online when it is scanned. The cleaning rules are in `src/foods/clean.ts`. Two are worth knowing:

- A calorie value that is clearly kilojoules is converted. This needs all three macros to agree, and no kJ value from the label that contradicts it.
- `energy_100g` in the export is calculated from kcal when only kcal was entered, so it can't be used to check kcal.

Package, piece and serving sizes are read from the label text in `src/foods/portions.ts`. A size in ml is only right if the calories are per 100 ml too. Ice cream often breaks that rule, so its volume is never used.

**`data/sources/base.json`**: everyday foods such as fruit, vegetables and meat. US carbs include fibre and EU ones don't, so the script subtracts it. Search shows them before products, in the order of `data/staples-source.json`, so raw comes before cooked. That file also has their other names, such as "vajíčka" and "egg". The main noun has to come first in those ("egg raw"), because a basic food only goes on top if that word was typed. Weights of pieces and spoons are USDA's too. Potatoes have none, because the US ones are about twice as big as ours.

**`data/sources/typical-cz.json`**: plain foods that USDA has no good match for, such as Czech milk, cheese, bread and ham. Each value is the median of the Czech products in `foods.json` that match a pattern in `scripts/typical-foods.ts`. Products far from the others are left out, and so are labels whose calories don't fit their macros. A food needs at least five different products, or three if there are few, such as rohlík, and they have to be close together. The script prints how many it used. 
### NutriDatabaze.cz

The Czech food composition database is the best source for plain foods, but its [terms](https://www.nutridatabaze.cz/licencni-podminky-a-zpracovani-osobnich-udaju/) forbid passing the data on. So it is never in this repository, on the site or in an export. Registered users can [download it](https://www.nutridatabaze.cz/data-ke-stazeni/) and add the CSV in Settings, and it stays on that device.

`src/foods/nutridatabaze.ts` reads the file. It only contains codes: which of the app's basic foods get their values from which entry. Those keep their name, other names and sizes. All other entries are added as basic foods too, and search shows them after the common ones. Tests use made-up values. If the real file is in `data/raw/nutridatabaze/`, which git ignores, a test also checks every code against it.

**`data/sources/mcdonalds-cz.json`**: the menu of McDonald's Czechia. Its pages show each value per portion and per 100 g but no weight, so `scripts/mcdonalds.ts` works the weight out from both. The script lists what it leaves out, and pages whose columns contradict each other.

**`data/sources/kfc-cz.json`**: everything in the nutrition table of KFC Czechia, a PDF that changes with its promotions. It has grams for every portion, but drinks are really measured in ml, except bubble tea. Menus and most buckets aren't in the table, only what's in them.

### Adding a source

Everything except Open Food Facts uses one format, with one file per source in `data/sources/`. Write it by hand or with a script, then run `npm run build:sources`. The app finds the new source by itself, including the credit in Settings.

```json
{
  "source": "bistro",
  "name": "Bistro",
  "url": "https://example.com/menu",
  "retrieved": "2026-12-30",
  "brand": "Bistro",
  "aliases": ["bistráč"],
  "foods": [
    { "id": "burger", "name": "Burger", "unit": "g", "per": 215, "kcal": 510, "protein": 24.7, "carbs": 40.4, "fat": 27.1,
      "portions": [{ "amount": 215 }] },
    { "id": "hranolky", "name": "Hranolky", "aliases": ["fries"], "unit": "g", "per": 100, "kcal": 286, "protein": 4, "carbs": 36, "fat": 14,
      "portions": [{ "name": "Malé", "amount": 80 }, { "name": "Velké", "amount": 150 }] }
  ]
}
```

- `per` is the amount the values are for, so they can be copied as published, per portion or per 100. A food whose portion has no known weight can't be added yet.
- `source` and `id` end up in saved log entries, so never change or reuse one. Entries keep their own copy of the values, so removing or correcting a food never changes past days.
- `aliases` are other names people may search for, of one food or of the whole brand. `brand`, `aliases` and `portions` are optional.
- A portion is shown as "1 serving", or as "1 piece" with `"kind": "piece"`. With several of a kind, each needs a `name`.
- `"basic": true` next to `source` is for plain foods without a brand. Search then shows them before products.
- The build stops at mistakes, such as a missing value, kilojoules instead of calories, or an id used twice. It only points out calories that don't fit the macros, because fibre and alcohol cause that too.
- Before publishing a source, check that its owner allows it. This repository is public. Keep sources in separate files: mixing one into `foods.json` would put it under the ODbL.

## Photos

Photos are in the Azure Storage account `calorphotos`, not in this repository, because there are too many for Azure Static Web Apps. Each product has a 144 px square and a copy of up to 400 px, named `<barcode>.<photo number>.webp`. A newer photo gets a new name, so phones can keep the old ones forever. `data/photos.json` holds the numbers, and `build:foods` copies them into `foods.json`.

Making and uploading them takes about 15 GB of traffic, so the "Photos" workflow does it on GitHub. After refreshing the food list, push a branch named `photos`, then merge it when the workflow has finished.

Upload before pushing a new `foods.json`, or the app will ask for photos that aren't there yet. It shows a placeholder for those.

## Goal calculator

Maintenance calories are the Mifflin-St Jeor equation times an activity level. Calories for a target weight and date come from the weight model behind the [NIH Body Weight Planner](https://www.niddk.nih.gov/bwp), written again here from its published equations. On 28 December 2026 it was compared with the planner for six made-up people: within 1% for keeping a weight, 1 to 4% for reaching one, and 5% for a target only 60 days away. The planner also counts the water lost in the first weeks, which this one leaves out.

Weigh-ins correct the maintenance calories. `src/goals/measure.ts` looks for the value that best explains the weigh-ins, given the logged food, with the same weight model. The formula counts as a first guess, and early water changes are estimated separately. This is close to [the NIH's own method](https://doi.org/10.3945/ajcn.111.014399), and `measure.test.ts` checks that both agree within 100 kcal. The same file simulates people with noisy scales and forgotten days: the typical error falls from about 310 kcal with the formula to 180 to 240 after 4 weeks and 80 to 120 after 8. Real people will be less exact, because the simulation uses the same model.

Protein amounts, the share of fat, and the limits on speed and calories are choices within published ranges. `src/goals/plan.ts` says which ones are our own.

## Habits

A habit keeps a list of its rules (days of the week and time), each with the day it starts. Changing a habit adds to that list, so past days are still judged by the rules they had. Times are saved as local times such as `07:42`, so travelling to another time zone doesn't make an old day late. A habit that is checked off on a later day has no time, and counts as done but not as on time.

## Reminders

An iPhone web app can't schedule its own notifications, so the Azure function app `calor-reminders` (Flex Consumption, Sweden Central) sends them.

- **What the phone sends:** its notification address, the times of the next 14 days, and the texts, encrypted as in [RFC 8291](https://www.rfc-editor.org/rfc/rfc8291). Only the phone has the key. It sends a new list after every change and when the app opens.
- **What the server does:** it saves the list as one file per device, and checks every minute what is due. A list is deleted when reminders are turned off, when the notification service says the phone is gone, or 30 days after its last reminder.
- **Who can use it:** there is no login. The random device id is the only key to a list, so it must never be logged. Request logging is off for that reason, see `server/host.json`. The server only sends to the notification services in `server/src/device.ts`, and takes at most 200 devices.

The signing key is the setting `PUSH_PRIVATE_KEY` in Azure and nowhere else. Its public half is `SERVER_KEY` in `src/habits/push.ts`. If the key is ever replaced, change both, and phones subscribe again by themselves the next time the app is open.

A push to `main` that changes `server/` runs its tests and deploys it. The app can't be tested against the real server from `localhost`, because the server only accepts requests from the live site.

## Workouts

`planWorkouts` in `src/workouts/plan.ts` turns the answers into a plan with fixed rules, so the same answers always give the same plan:

1. The number of days decides the split: full body, upper and lower body, or push, pull and legs.
2. Each day has a ranked list of movements. Each movement gets the best exercise for the equipment at that place, the user's experience, and what they want to go easy on.
3. The next set goes to the muscle furthest from its weekly target, until the targets or the minutes are reached.

The findings behind it, such as 10 weekly sets per muscle and half a set for muscles that only help, come from the studies named next to each number. The app lists them under "How this plan is made". No study gives an exact plan for one person, so the targets per goal, the ranking of exercises and the time estimates are our own choice, and the code says so.

Cardio is optional and has its own rules in `src/workouts/cardio.ts`: zones as shares of the highest heart rate (estimated from the age, or the user's own), intervals for the hard zones, and days without weights first. A change of cardio never changes the strength workouts. For "lose weight", `moreCardio` in `week.ts` offers 5 more minutes after each complete week, up to 150 a week.

- **Checks:** `plan.test.ts` tries a sample of all combinations of answers. `PLAN_TEST_STEP=1 npx vitest run src/workouts/plan.test.ts` tries all 43,200, which takes about 3 minutes.
- **Exercises:** the steps are written for this app. Never change or reuse an exercise id, because plans and past workouts refer to it.
- **Past workouts** keep their own copy of names, sets and weights, so a new plan or exercise list never changes them.
- **Nothing leaves the phone.** The video link is a plain link to a YouTube search, which sees the name of the exercise only when it's tapped.

## Data licences

- Packaged products: [Open Food Facts](https://world.openfoodfacts.org), under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). `foods.json` and the typical values made from it (`typical-cz.json`) are available under the same licence.
- Photos: Open Food Facts contributors, under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), resized. The licence covers the photo, not the brand or package design in it.
- McDonald's: names and values from [mcdonalds.cz](https://www.mcdonalds.cz/menu/). The site states no licence for reuse, so remove them if McDonald's objects.
- KFC: names and values from the table on [kfc.cz](https://kfc.cz/podminky). No licence for reuse is stated there either, so the same applies.
- Everyday foods: [USDA FoodData Central](https://fdc.nal.usda.gov), SR Legacy, public domain (CC0).
