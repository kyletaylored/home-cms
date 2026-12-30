import * as SQLite from "expo-sqlite";
import type { Recipe, ThemeSettings } from "@home-cms/shared";
import type { ApiData } from "@/lib/api/contract";

type MealPlanWithEntries = ApiData<"get", "/meal-plans">;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync("home-cms-cache.db").then(async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS cache (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          cached_at INTEGER NOT NULL
        );
      `);
      return db;
    });
  }
  return dbPromise;
}

async function setCacheValue(key: string, value: unknown): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "INSERT OR REPLACE INTO cache (key, value, cached_at) VALUES (?, ?, ?)",
    key,
    JSON.stringify(value),
    Date.now(),
  );
}

async function getCacheValue<T>(key: string): Promise<T | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM cache WHERE key = ?",
    key,
  );
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export async function cacheRecipes(recipes: Recipe[]): Promise<void> {
  await setCacheValue("recipes", recipes);
}

export async function getCachedRecipes(): Promise<Recipe[]> {
  return (await getCacheValue<Recipe[]>("recipes")) ?? [];
}

export async function cachePlan(weekStart: string, plan: MealPlanWithEntries): Promise<void> {
  await setCacheValue(`plan:${weekStart}`, plan);
}

export async function getCachedPlan(weekStart: string): Promise<MealPlanWithEntries | null> {
  return getCacheValue<MealPlanWithEntries>(`plan:${weekStart}`);
}

// The zone is only a fallback, so a phone whose cache can't be opened still works online.

/** Pass null to forget it, when the app leaves this household's server. */
export async function cacheTimeZone(timeZone: string | null): Promise<void> {
  await setCacheValue("household-time-zone", timeZone).catch(() => {});
}

export async function getCachedTimeZone(): Promise<string | null> {
  return getCacheValue<string>("household-time-zone").catch(() => null);
}

// Like the zone: without it the app opens in the standard look until the server answers.

/** Pass null to forget it, when the app leaves this household's server. */
export async function cacheTheme(theme: ThemeSettings | null): Promise<void> {
  await setCacheValue("household-theme", theme).catch(() => {});
}

export async function getCachedTheme(): Promise<unknown> {
  return getCacheValue<unknown>("household-theme").catch(() => null);
}

export async function getCacheAge(key: string): Promise<number | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ cached_at: number }>(
    "SELECT cached_at FROM cache WHERE key = ?",
    key,
  );
  if (!row) return null;
  return Date.now() - row.cached_at;
}
