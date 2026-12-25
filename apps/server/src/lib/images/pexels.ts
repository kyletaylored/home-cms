import { SETTING_KEYS } from "@/lib/db/schema";
import { getSetting, setSetting } from "@/lib/db/settings";
import { db } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import type { PexelsPhoto } from "@home-cms/shared";

export async function storePexelsKey(apiKey: string): Promise<void> {
  const { encrypted, iv } = encryptSecret(apiKey);
  await setSetting(SETTING_KEYS.PEXELS_API_KEY_ENC, encrypted);
  await setSetting(SETTING_KEYS.PEXELS_API_KEY_IV, iv);
}

export async function retrievePexelsKey(): Promise<string | null> {
  const [encHex, ivHex] = await Promise.all([
    getSetting(SETTING_KEYS.PEXELS_API_KEY_ENC),
    getSetting(SETTING_KEYS.PEXELS_API_KEY_IV),
  ]);
  if (!encHex || !ivHex) return null;
  return decryptSecret(encHex, ivHex);
}

export async function clearPexelsKey(): Promise<void> {
  await db.delete(settings).where(eq(settings.key, SETTING_KEYS.PEXELS_API_KEY_ENC));
  await db.delete(settings).where(eq(settings.key, SETTING_KEYS.PEXELS_API_KEY_IV));
}

export async function validatePexelsKey(apiKey: string): Promise<boolean> {
  try {
    const response = await fetch("https://api.pexels.com/v1/search?query=food&per_page=1", {
      headers: { Authorization: apiKey },
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function searchPexelsPhotos(
  query: string,
  options?: { timeoutMs?: number },
): Promise<PexelsPhoto[]> {
  const apiKey = await retrievePexelsKey();
  if (!apiKey) throw new Error("IMAGES_NOT_CONFIGURED: Pexels API key is not configured");

  const timeoutMs = options?.timeoutMs ?? 10_000;
  const response = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=12`,
    {
      headers: { Authorization: apiKey },
      signal: AbortSignal.timeout(timeoutMs),
    },
  );
  if (!response.ok) throw new Error("IMAGES_NOT_CONFIGURED: Pexels search failed");

  const json = await response.json();
  return (json.photos ?? []).map(
    (photo: {
      id: number;
      photographer: string;
      src: { large: string; medium: string };
    }) => ({
      id: photo.id,
      url: photo.src.large,
      thumbnail: photo.src.medium,
      photographer: photo.photographer,
    }),
  );
}
