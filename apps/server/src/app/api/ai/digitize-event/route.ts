import { type NextRequest, NextResponse } from "next/server";
import { DigitizeEventRequestSchema, DigitizedEventSchema } from "@home-cms/shared";
import { requireAuth } from "@/lib/auth/middleware";
import { generateWithActiveProvider } from "@/lib/ai/activeProvider";
import { buildDigitizeEventPrompt } from "@/lib/ai/calendarPromptBuilder";
import { householdToday } from "@/lib/date-household";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Extracts a calendar event from a photo and/or pasted text — returns the
// extracted event for an editable confirm step, exactly like AI recipe
// generation (/api/ai/generate) returns a recipe rather than saving it
// directly. The client is responsible for the actual
// POST /api/calendar-events once the user confirms.
export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;

  const body = await request.json().catch(() => null);
  const parsed = DigitizeEventRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  const { system, user } = buildDigitizeEventPrompt(parsed.data.text, await householdToday());

  const rawText = await generateWithActiveProvider({
    system,
    user,
    imageBase64: parsed.data.imageBase64,
    imageMimeType: parsed.data.imageMimeType,
  });
  if (!rawText) {
    return err(ErrorCodes.AI_NOT_CONFIGURED, "No AI provider is configured, or the request failed", 400);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        data: { raw: rawText },
        error: { code: ErrorCodes.AI_PARSE_FAILED, message: "Failed to parse AI response as JSON" },
      },
      { status: 422 },
    );
  }

  const validated = DigitizedEventSchema.safeParse(parsedJson);
  if (!validated.success) {
    return NextResponse.json(
      {
        data: { raw: rawText },
        error: { code: ErrorCodes.AI_PARSE_FAILED, message: validated.error.message },
      },
      { status: 422 },
    );
  }

  return ok({ event: validated.data, raw: rawText });
}
