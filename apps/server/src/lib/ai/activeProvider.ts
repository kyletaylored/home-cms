import { SETTING_KEYS } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { retrieveGeminiKey } from "@/lib/ai/gemini";
import { retrieveOpenAIKey } from "@/lib/ai/openai";
import { retrieveAnthropicKey } from "@/lib/ai/anthropic";

export type AiProvider = "gemini" | "openai" | "anthropic";
const PROVIDERS: AiProvider[] = ["gemini", "openai", "anthropic"];

export const AI_PROVIDER_LABELS: Record<AiProvider, string> = {
  gemini: "Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

export async function getActiveProvider(): Promise<AiProvider> {
  const value = await getSetting(SETTING_KEYS.AI_ACTIVE_PROVIDER);
  return PROVIDERS.includes(value as AiProvider) ? (value as AiProvider) : "gemini";
}

export async function getActiveProviderStatus(): Promise<{ provider: AiProvider; configured: boolean }> {
  const provider = await getActiveProvider();
  try {
    const key =
      provider === "openai"
        ? await retrieveOpenAIKey()
        : provider === "anthropic"
          ? await retrieveAnthropicKey()
          : await retrieveGeminiKey();
    return { provider, configured: Boolean(key) };
  } catch {
    // Missing/rotated ENCRYPTION_KEY or corrupt ciphertext should degrade cleanly rather than 500ing the page.
    return { provider, configured: false };
  }
}

export interface GenerateParams {
  system: string;
  user: string;
  imageBase64?: string;
  imageMimeType?: string;
}

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";

async function generateWithGemini(apiKey: string, params: GenerateParams): Promise<string | null> {
  const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: params.user },
  ];
  if (params.imageBase64) {
    userParts.push({ inlineData: { mimeType: params.imageMimeType ?? "image/jpeg", data: params.imageBase64 } });
  }
  const res = await fetch(`${GEMINI_ENDPOINT}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: params.system }] },
      contents: [{ role: "user", parts: userParts }],
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

async function generateWithOpenAI(apiKey: string, params: GenerateParams): Promise<string | null> {
  const content: Array<Record<string, unknown>> = [{ type: "text", text: params.user }];
  if (params.imageBase64) {
    content.push({
      type: "image_url",
      image_url: { url: `data:${params.imageMimeType ?? "image/jpeg"};base64,${params.imageBase64}` },
    });
  }
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: params.system },
        { role: "user", content },
      ],
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.choices?.[0]?.message?.content ?? null;
}

async function generateWithAnthropic(apiKey: string, params: GenerateParams): Promise<string | null> {
  const content: Array<Record<string, unknown>> = [{ type: "text", text: params.user }];
  if (params.imageBase64) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: params.imageMimeType ?? "image/jpeg", data: params.imageBase64 },
    });
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 4096,
      system: params.system,
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.content?.[0]?.text ?? null;
}

// The one abstraction this app's AI features get: whichever provider is
// active, call it with the same {system, user, image?} shape and get back
// raw text (the caller JSON.parses/validates it against a Zod schema the
// same way regardless of provider — that parsing lives in the route, not
// here). No deep multi-provider SDK abstraction, no streaming, no tool use
// — just enough to let recipe generation and calendar digitize-from-photo
// work against whichever of the 3 providers is configured as active.
export async function generateWithActiveProvider(params: GenerateParams): Promise<string | null> {
  const provider = await getActiveProvider();

  if (provider === "openai") {
    const key = await retrieveOpenAIKey();
    return key ? generateWithOpenAI(key, params) : null;
  }
  if (provider === "anthropic") {
    const key = await retrieveAnthropicKey();
    return key ? generateWithAnthropic(key, params) : null;
  }
  const key = await retrieveGeminiKey();
  return key ? generateWithGemini(key, params) : null;
}
