import { type NextRequest } from "next/server";
import { appBaseUrl } from "@/lib/app-url";
import { ForgotPasswordRequestSchema } from "@home-cms/shared";
import { findUserByLoginIdentifier } from "@/lib/auth/user-lookup";
import { createPasswordResetToken } from "@/lib/auth/password-reset";
import { isSmtpConfigured } from "@/lib/email/smtp-settings";
import { sendEmail, buildPasswordResetEmail } from "@/lib/email/mailer";
import { getSetting } from "@/lib/db/settings";
import { SETTING_KEYS } from "@/lib/db/schema";
import { ok, err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = ForgotPasswordRequestSchema.safeParse(body);
  if (!parsed.success) {
    return err(ErrorCodes.VALIDATION_ERROR, parsed.error.message, 400);
  }

  // Always return the same 200, whether or not the identifier matched an
  // account, whether or not that account has an email, and whether or not
  // SMTP is configured — never let this endpoint reveal account existence.
  const user = await findUserByLoginIdentifier(parsed.data.identifier);
  if (user?.email && (await isSmtpConfigured())) {
    // The link base comes from NEXTAUTH_URL only — never the Host header, which would let anyone mint a
    // victim's reset token pointing at an attacker's domain. If it's unset we send nothing (and create no
    // token) but still return the generic success response, so behaviour can't enumerate accounts.
    const baseUrl = appBaseUrl();
    if (!baseUrl) {
      console.warn("[forgot-password] NEXTAUTH_URL is not set; password reset email not sent. Set NEXTAUTH_URL to the URL your household uses.");
      return ok({});
    }
    const resetUrl = `${baseUrl}/reset-password?token=${await createPasswordResetToken(user.id)}`;
    const householdName = (await getSetting(SETTING_KEYS.HOUSEHOLD_NAME)) ?? "Home CMS";
    const { subject, html, text } = buildPasswordResetEmail(householdName, resetUrl);

    try {
      await sendEmail({ to: user.email, subject, html, text });
    } catch {
      // Best-effort — a mail-send failure still returns the same generic
      // response, so it can't be used to distinguish "matched" from "didn't."
    }
  }

  return ok({});
}
