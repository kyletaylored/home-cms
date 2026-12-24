import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";

export interface Forecast {
  temperatureC: number;
  weatherCode: number;
  isDay: boolean;
}

// Open-Meteo — no API key, no account, no settings-key encryption plumbing
// needed (unlike Gemini/Pexels/OpenAI/Anthropic). Household location is a
// plain US ZIP code setting (most people don't know their lat/lon offhand);
// the widget just shows a prompt to set it in Settings when empty rather
// than erroring.
const FORECAST_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes — weather doesn't need per-request freshness
const GEOCODE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // a ZIP's coordinates never change day to day

const FETCH_TIMEOUT_MS = 5_000;
const RETRY_AFTER_FAILURE_MS = 60_000; // an internet outage must not slow every page load by the timeout

let failedAt = -Infinity;
let forecastCache: { zip: string; forecast: Forecast; fetchedAt: number } | null = null;
let geocodeCache: { zip: string; lat: string; lon: string; fetchedAt: number } | null = null;

// Zippopotam.us — free, no API key, US ZIP -> lat/lon. Cached separately
// from the forecast itself (much longer TTL) since a ZIP's coordinates
// never change, only the weather at them does.
async function geocodeZip(zip: string): Promise<{ lat: string; lon: string } | null> {
  if (geocodeCache && geocodeCache.zip === zip && Date.now() - geocodeCache.fetchedAt < GEOCODE_CACHE_TTL_MS) {
    return geocodeCache;
  }

  const res = await fetch(`https://api.zippopotam.us/us/${encodeURIComponent(zip)}`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) return null;

  const json = (await res.json()) as { places?: Array<{ latitude?: string; longitude?: string }> };
  const place = json.places?.[0];
  if (!place?.latitude || !place?.longitude) return null;

  const result = { zip, lat: place.latitude, lon: place.longitude, fetchedAt: Date.now() };
  geocodeCache = result;
  return result;
}

/**
 * The current weather, the last known one when the weather service can't be reached, or null. Never throws: the
 * dashboard waits for this, and an internet outage must not take down a page that otherwise works on the LAN.
 */
export async function getForecast(): Promise<Forecast | null> {
  const zip = await getSetting(SETTING_KEYS.HOUSEHOLD_LOCATION);
  if (!zip) return null;

  if (forecastCache && forecastCache.zip === zip && Date.now() - forecastCache.fetchedAt < FORECAST_CACHE_TTL_MS) {
    return forecastCache.forecast;
  }

  if (Date.now() - failedAt < RETRY_AFTER_FAILURE_MS) return forecastCache?.forecast ?? null;

  try {
    return await fetchForecast(zip);
  } catch {
    failedAt = Date.now();
    return forecastCache?.forecast ?? null;
  }
}

async function fetchForecast(zip: string): Promise<Forecast | null> {
  const coords = await geocodeZip(zip);
  if (!coords) return forecastCache?.forecast ?? null;

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(coords.lat)}&longitude=${encodeURIComponent(coords.lon)}&current=temperature_2m,weather_code,is_day`;
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) return forecastCache?.forecast ?? null;

  const json = (await res.json()) as {
    current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
  };
  if (json.current?.temperature_2m === undefined || json.current?.weather_code === undefined) {
    return forecastCache?.forecast ?? null;
  }

  const forecast: Forecast = {
    temperatureC: json.current.temperature_2m,
    weatherCode: json.current.weather_code,
    isDay: json.current.is_day !== 0,
  };
  forecastCache = { zip, forecast, fetchedAt: Date.now() };
  return forecast;
}
