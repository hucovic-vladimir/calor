import { EVERY_DAY } from "../habits/habits.ts";
import type { CardioKind, Intervals, LoggedCardio, Place, PlanAnswers, Zone } from "../types.ts";
import type { EquipmentId } from "./equipment.ts";
import type { Joint } from "./exercise.ts";

type Activity = {
  id: string;
  label: string;
  /** Any one of these. Without it, no equipment is needed. */
  needs?: EquipmentId[];
  /** Joints it loads a lot. */
  hardOn?: Joint[];
  /** Hard to get out of breath with, so it isn't suggested for intervals. */
  isGentle?: true;
};

/** Never change or reuse an id, because plans and past workouts refer to it. */
export const ACTIVITIES: Activity[] = [
  { id: "walking", label: "Brisk walking", isGentle: true },
  { id: "running", label: "Running", hardOn: ["knees"] },
  { id: "cycling", label: "Cycling", needs: ["exercise-bike", "bike"] },
  { id: "elliptical", label: "Elliptical", needs: ["elliptical"] },
  { id: "rowing", label: "Rowing", needs: ["rower"], hardOn: ["lowerBack"] },
  { id: "swimming", label: "Swimming", needs: ["pool"], hardOn: ["shoulders"] },
  { id: "stairs", label: "Stair climber", needs: ["stair-climber"], hardOn: ["knees"] },
  { id: "ski-machine", label: "Ski machine", needs: ["ski-erg"], hardOn: ["shoulders", "lowerBack"] },
  { id: "air-bike", label: "Air bike", needs: ["air-bike"] },
  { id: "jump-rope", label: "Jump rope", needs: ["jump-rope"], hardOn: ["knees"] },
  { id: "hiking", label: "Hiking", isGentle: true },
  { id: "other", label: "Other cardio", isGentle: true },
];

export const activityName = (id: string): string => ACTIVITIES.find((activity) => activity.id === id)?.label ?? "Cardio";

/**
 * Zones as shares of the maximum heart rate, as Garmin uses them. How each one feels follows the talk test of the CDC:
 * at a moderate pace you can talk but not sing, at a hard one you can say only a few words. The texts for the zones
 * in between are our own.
 */
export const ZONES: Record<Zone, { label: string; feel: string; share: [from: number, to: number] }> = {
  1: { label: "Very easy", feel: "You could sing.", share: [0.5, 0.6] },
  2: { label: "Easy", feel: "You can talk in full sentences.", share: [0.6, 0.7] },
  3: { label: "Moderate", feel: "You can talk, but not sing.", share: [0.7, 0.8] },
  4: { label: "Hard", feel: "You can only say a few words.", share: [0.8, 0.9] },
  5: { label: "Very hard", feel: "You can't talk, and can't keep it up for long.", share: [0.9, 1] },
};
export const ALL_ZONES: Zone[] = [1, 2, 3, 4, 5];

/** Hard zones are done in parts, because few people can stay there for a whole session. */
export const isHard = (zone: Zone): boolean => zone >= 4;

export const AGE: [number, number] = [18, 100];
export const MAX_HEART_RATE: [number, number] = [120, 230];

/** The user's own maximum, or the estimate for their age (Tanaka 2001, 10.1016/s0735-1097(00)01054-8). */
export function maxHeartRate({ age, maxHeartRate: own }: Pick<PlanAnswers, "age" | "maxHeartRate">): number | null {
  if (own !== undefined) return own;
  return age === undefined ? null : Math.round(208 - 0.7 * age);
}

/** Beats per minute, or `null` if neither the age nor the maximum is known. */
export function heartRange(zone: Zone, answers: Pick<PlanAnswers, "age" | "maxHeartRate">): [number, number] | null {
  const max = maxHeartRate(answers);
  const [from, to] = ZONES[zone].share;
  return max === null ? null : [Math.round(max * from), Math.round(max * to)];
}

/** Our own choice. */
export const WARM_UP_MINUTES = 10;
export const COOL_DOWN_MINUTES = 5;

/**
 * 4 × 4 minutes with 3 easy ones in between is from Helgerud 2007 (10.1249/mss.0b013e3180304570), at 90 to 95% of
 * the maximum heart rate. The others are our own, to have something shorter and something in zone 4.
 */
export const INTERVALS: Record<4 | 5, Intervals[]> = {
  4: [
    { count: 3, workMinutes: 5, restMinutes: 2 },
    { count: 4, workMinutes: 5, restMinutes: 2 },
    { count: 4, workMinutes: 8, restMinutes: 2 },
  ],
  5: [
    { count: 8, workMinutes: 1, restMinutes: 1 },
    { count: 3, workMinutes: 4, restMinutes: 3 },
    { count: 4, workMinutes: 4, restMinutes: 3 },
  ],
};

/** With warming up and cooling down. The last hard part needs no easy one after it. */
export const intervalMinutes = ({ count, workMinutes, restMinutes }: Intervals): number =>
  WARM_UP_MINUTES + count * workMinutes + (count - 1) * restMinutes + COOL_DOWN_MINUTES;

export const CARDIO_MINUTES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120];

/** What a zone starts with when the user chooses it. */
export function withZone<T extends LoggedCardio>(kind: T, zone: Zone): T {
  if (zone < 4) return { ...kind, zone, intervals: null, ...(kind.intervals && { minutes: 30 }) };
  const intervals = INTERVALS[zone as 4 | 5].at(-1)!;
  return { ...kind, zone, intervals, minutes: intervalMinutes(intervals) };
}

export const weeklyMinutes = (kinds: CardioKind[]): number =>
  kinds.reduce((sum, { minutes, weekdays }) => sum + minutes * weekdays.length, 0);

type Suggested = { zone: Zone; minutes: number; times: number };

/**
 * Our own choice, within what the studies allow: cardio doesn't hold back muscle or strength (Schumann 2022,
 * 10.1007/s40279-021-01587-7), takes off clearly more weight from about 150 minutes a week (Jayedi 2024,
 * 10.1001/jamanetworkopen.2024.52185), and 150 minutes at a moderate pace are what the WHO advises for health
 * (10.1136/bjsports-2020-102955). "Lose weight" starts lower and builds up, see `moreCardio`.
 */
const SUGGESTED: Record<PlanAnswers["goal"], Suggested[]> = {
  lose: [{ zone: 2, minutes: 30, times: 3 }],
  gain: [{ zone: 2, minutes: 20, times: 2 }],
  recomposition: [{ zone: 2, minutes: 30, times: 2 }],
  strength: [{ zone: 2, minutes: 20, times: 2 }],
  fit: [
    { zone: 2, minutes: 45, times: 2 },
    { zone: 3, minutes: 30, times: 2 },
  ],
};

type Situation = {
  goal: PlanAnswers["goal"];
  experience: PlanAnswers["experience"];
  easyOn: string[];
  /** Weekdays with strength training. */
  strengthDays: number[];
  places: Place[];
};

export const suggestCardio = (situation: Situation): CardioKind[] =>
  SUGGESTED[situation.goal].reduce<CardioKind[]>(
    (kinds, { zone, minutes, times }) => [
      ...kinds,
      {
        ...{ activity: suggestActivity(zone, situation), zone, minutes, intervals: null },
        weekdays: suggestDays(times, situation.strengthDays, usedDays(kinds)),
      },
    ],
    [],
  );

/** One session of intervals improves fitness more than an easy one of the same work (Helgerud 2007). */
export function suggestShortCardio(situation: Situation): CardioKind[] {
  const kind = { activity: suggestActivity(5, situation), zone: 2 as Zone, minutes: 0, intervals: null };
  return [{ ...withZone(kind, 5), weekdays: suggestDays(1, situation.strengthDays, []) }];
}

const usedDays = (kinds: CardioKind[]): number[] => kinds.flatMap(({ weekdays }) => weekdays);

const has = ({ needs }: Activity, places: Place[]): boolean =>
  !needs || needs.some((id) => places.some(({ equipment }) => equipment.includes(id)));
const isHardOn = ({ hardOn }: Activity, easyOn: string[]): boolean => hardOn?.some((joint) => easyOn.includes(joint)) ?? false;

/** All activities, the ones that suit the user first. The others can still be done somewhere else. */
export function sortActivities({ places, easyOn }: Pick<Situation, "places" | "easyOn">): Activity[] {
  const order = (activity: Activity) => (has(activity, places) ? 0 : 1) + (isHardOn(activity, easyOn) ? 2 : 0);
  return ACTIVITIES.toSorted((a, b) => order(a) - order(b));
}

/** What to go easy on, if the activity loads it a lot. */
export const loadsJoint = (id: string, easyOn: string[]): Joint | undefined =>
  ACTIVITIES.find((activity) => activity.id === id)?.hardOn?.find((joint) => easyOn.includes(joint));

function suggestActivity(zone: Zone, situation: Situation): string {
  const fits = (id: string) => {
    const activity = ACTIVITIES.find((item) => item.id === id)!;
    return has(activity, situation.places) && !isHardOn(activity, situation.easyOn);
  };
  const machine = ["cycling", "elliptical", "rowing", "air-bike"].find(fits);
  // Nearly everyone can walk, but for hard intervals it takes a steep hill.
  const onFoot = zone < 3 || (zone === 3 && situation.experience === "new") ? "walking" : "running";
  return machine ?? (fits(onFoot) ? onFoot : zone < 4 ? "walking" : "cycling");
}

/**
 * Days without strength training first, then after the weights. They are spread over the week, with one day off if
 * possible. Our own choice: right before strength training, cardio tires the legs (Markov 2022,
 * 10.1007/s40279-021-01615-6).
 */
export function suggestDays(count: number, strengthDays: number[], taken: number[]): number[] {
  const free = EVERY_DAY.filter((weekday) => !taken.includes(weekday));
  const cost = (weekdays: number[]): number => {
    const busy = new Set([...strengthDays, ...taken, ...weekdays]);
    const shared = weekdays.filter((weekday) => strengthDays.includes(weekday)).length;
    return shared * 100 + (busy.size === 7 ? 150 : 0) + crowding([...taken, ...weekdays]);
  };
  return combinations(free, Math.min(count, free.length)).reduce((best, next) => (cost(next) < cost(best) ? next : best));
}

/** Higher the closer days are to each other, also from Sunday to Monday. */
function crowding(weekdays: number[]): number {
  const sorted = weekdays.toSorted((a, b) => a - b);
  return sorted.reduce((sum, weekday, index) => {
    const gap = (sorted[(index + 1) % sorted.length]! - weekday + 7) % 7 || 7;
    return sum + gap ** 2;
  }, 0);
}

function combinations(items: number[], count: number): number[][] {
  if (count === 0) return [[]];
  return items.flatMap((item, index) => combinations(items.slice(index + 1), count - 1).map((rest) => [item, ...rest]));
}

/** Above this, more minutes need no more suggestions. */
const BUILD_UP_TO_MINUTES = 150;
const BUILD_UP_MINUTES = 5;

/** A bit more of the easy kinds, for losing weight. `null` once there is enough, or if only intervals are left. */
export function withMoreMinutes(kinds: CardioKind[]): CardioKind[] | null {
  if (weeklyMinutes(kinds) >= BUILD_UP_TO_MINUTES || kinds.every(({ intervals }) => intervals)) return null;
  return kinds.map((kind) => (kind.intervals ? kind : { ...kind, minutes: kind.minutes + BUILD_UP_MINUTES }));
}
