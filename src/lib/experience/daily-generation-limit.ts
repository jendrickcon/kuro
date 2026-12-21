export const DAILY_EPISODE_LIMIT = 3;
export const DAILY_LIMIT_STORAGE_KEY = "kuro_daily_gen_v1";

export interface DailyGenerationUsage {
  date: string;
  count: number;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function resolveStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Formats local calendar day as `YYYY-MM-DD` so quotas reset at local midnight. */
export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Reads today's episode generation count, resetting cleanly when the stored date changes. */
export function readDailyGenerationUsage(
  storage?: StorageLike | null,
  now: Date = new Date(),
): DailyGenerationUsage {
  const today = getLocalDateKey(now);
  const store = resolveStorage(storage);
  if (!store) return { date: today, count: 0 };

  try {
    const raw = store.getItem(DAILY_LIMIT_STORAGE_KEY);
    if (!raw) return { date: today, count: 0 };
    const parsed = JSON.parse(raw) as Partial<DailyGenerationUsage> | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.date !== today ||
      typeof parsed.count !== "number" ||
      !Number.isFinite(parsed.count) ||
      parsed.count < 0
    ) {
      return { date: today, count: 0 };
    }
    return { date: today, count: Math.floor(parsed.count) };
  } catch {
    return { date: today, count: 0 };
  }
}

/** Increments today's count after a successful episode generation request. */
export function recordDailyGenerationSuccess(
  storage?: StorageLike | null,
  now: Date = new Date(),
): DailyGenerationUsage {
  const current = readDailyGenerationUsage(storage, now);
  const next: DailyGenerationUsage = {
    date: current.date,
    count: current.count + 1,
  };
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(DAILY_LIMIT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota/privacy mode failures; server limiter still protects API budget.
    }
  }
  return next;
}

export function getDailyGenerationsRemaining(
  storage?: StorageLike | null,
  now: Date = new Date(),
): number {
  const usage = readDailyGenerationUsage(storage, now);
  return Math.max(0, DAILY_EPISODE_LIMIT - usage.count);
}

export function isDailyGenerationLimitReached(
  storage?: StorageLike | null,
  now: Date = new Date(),
): boolean {
  return getDailyGenerationsRemaining(storage, now) === 0;
}
