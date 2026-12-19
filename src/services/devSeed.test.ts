import { DAY_PREFIX } from "@/constants";
import { guessTag } from "@/helpers/tagGuess";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { seedLegacyGuessDemo } from "./devSeed";
import { getLastMonth, keyForDate } from "./storage";

jest.mock("expo-notifications", () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(),
}));

const MINUTES_PER_DAY = 24 * 60;
const minuteOfDay = (ts: number) => {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
};
const circularMinutes = (a: number, b: number) => {
  const diff = Math.abs(a - b) % MINUTES_PER_DAY;
  return Math.min(diff, MINUTES_PER_DAY - diff);
};

/** Every raw stored day, parsed only as plain JSON (no normalisation). */
const rawDays = async (): Promise<
  Record<string, Record<string, unknown>[]>
> => {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
    k.startsWith(DAY_PREFIX),
  );
  const pairs = await AsyncStorage.multiGet(keys);
  return Object.fromEntries(
    pairs.map(([k, v]) => [k, JSON.parse(v as string)]),
  );
};

// Morning, lunch and night clusters, and both sides of midnight (a ±40 min log crosses the day).
const NOWS = [
  "2026-12-19T08:10:00",
  "2026-12-19T13:00:00",
  "2026-12-19T21:30:00",
  "2026-12-19T00:15:00",
  "2026-12-19T23:50:00",
];

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("seedLegacyGuessDemo", () => {
  it.each(NOWS)(
    "at %s, the normal read path gives a COFFEE guess",
    async (iso) => {
      const now = new Date(iso);
      jest.setSystemTime(now);
      for (let run = 0; run < 5; run++) {
        await seedLegacyGuessDemo();
        const entries = Object.values(await getLastMonth()).flat();
        expect(guessTag(entries, now)).toBe("COFFEE");
      }
    },
  );

  it.each(NOWS)(
    "at %s, writes the old { id, ts, tag } shape with the agreed data",
    async (iso) => {
      const now = new Date(iso);
      jest.setSystemTime(now);
      await seedLegacyGuessDemo();
      const days = await rawDays();
      const all = Object.values(days).flat();

      for (const e of all) {
        expect(Object.keys(e).sort()).toEqual(
          e.tag === undefined ? ["id", "ts"] : ["id", "tag", "ts"],
        );
        expect(typeof e.tag === "undefined" || typeof e.tag === "string").toBe(
          true,
        );
        expect(e.ts as number).toBeLessThan(now.getTime());
        expect(e.ts as number).toBeGreaterThan(
          now.getTime() - 28 * 24 * 60 * 60 * 1000,
        );
      }
      // Each entry sits under the day key it falls on.
      for (const [key, entries] of Object.entries(days)) {
        for (const e of entries)
          expect(keyForDate(new Date(e.ts as number))).toBe(key);
      }

      const nowMinute = minuteOfDay(now.getTime());
      const coffee = all.filter((e) => e.tag === "COFFEE");
      const others = all.filter((e) => e.tag !== "COFFEE");
      expect(coffee).toHaveLength(28 * 2);
      for (const e of coffee)
        expect(
          circularMinutes(minuteOfDay(e.ts as number), nowMinute),
        ).toBeLessThanOrEqual(40);
      for (const e of others)
        expect(
          circularMinutes(minuteOfDay(e.ts as number), nowMinute),
        ).toBeGreaterThan(70);
      expect(new Set(others.map((e) => e.tag))).toEqual(
        new Set(["AFTER_MEAL", "DRINKING", undefined]),
      );
      // 8–12 others a day on past days (today only has the ones already in the past).
      expect(others.length).toBeGreaterThanOrEqual(27 * 8);
      expect(others.length).toBeLessThanOrEqual(28 * 12);
      expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    },
  );

  it("History and stats see the old tags through the normal read path", async () => {
    jest.setSystemTime(new Date("2026-12-19T08:10:00"));
    await seedLegacyGuessDemo();
    const tags = new Set(
      Object.values(await getLastMonth())
        .flat()
        .flatMap((e) => e.tags ?? []),
    );
    expect(tags).toEqual(new Set(["COFFEE", "AFTER_MEAL", "DRINKING"]));
  });

  it("clears existing logs first and records the seeded days as demo data", async () => {
    const now = new Date("2026-12-19T08:10:00");
    jest.setSystemTime(now);
    const oldKey = keyForDate(new Date("2026-11-01T12:00:00")); // outside the seeded range
    await AsyncStorage.setItem(
      oldKey,
      JSON.stringify([{ id: "x", ts: 1, tags: ["STRESSED"] }]),
    );
    await AsyncStorage.setItem(
      keyForDate(now),
      JSON.stringify([
        { id: "y", ts: now.getTime() - 1000, tags: ["STRESSED"] },
      ]),
    );

    const written = await seedLegacyGuessDemo();

    expect(await AsyncStorage.getItem(oldKey)).toBeNull();
    const all = Object.values(await rawDays()).flat();
    expect(all.some((e) => e.id === "x" || e.id === "y")).toBe(false);
    const demoKeys = JSON.parse(
      (await AsyncStorage.getItem("demo_seeded_days")) as string,
    );
    expect(demoKeys.sort()).toEqual(Object.keys(await rawDays()).sort());
    expect(written).toBe(demoKeys.length);
  });

  it("does nothing outside __DEV__", async () => {
    const g = globalThis as unknown as { __DEV__: boolean };
    const dev = g.__DEV__;
    g.__DEV__ = false;
    try {
      await AsyncStorage.setItem("day:2026-12-18", "[]");
      expect(await seedLegacyGuessDemo()).toBe(0);
      expect(await AsyncStorage.getAllKeys()).toEqual(["day:2026-12-18"]);
    } finally {
      g.__DEV__ = dev;
    }
  });
});
