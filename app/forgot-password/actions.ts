"use server";

import { headers } from "next/headers";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { SAVE_FAILED_MESSAGE, logActionError } from "@/lib/action-errors";
import {
  buildResetUrl,
  canSendReset,
  generateResetToken,
  hashResetToken,
  RESET_WINDOW_MS,
  resetExpiry,
} from "@/lib/password-reset";
import { resetEmail } from "@/lib/reset-email";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { RULES, clientIp, tooManyMessage } from "@/lib/rate-limit";
import { consume } from "@/lib/rate-limit-db";

export type ForgotPasswordState = {
  status: "idle" | "success" | "error";
  message?: string;
  values?: { email: string };
};

// The same answer whether or not the email has an account, so this form cannot
// be used to find out who is registered.
const SENT_MESSAGE =
  "If an account exists for that email, we have sent a link to reset the password. It works for 30 minutes.";

export async function requestPasswordReset(
  _prevState: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const raw = formData.get("email");
  const values = { email: typeof raw === "string" ? raw : "" };

  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message, values };
  }
  const { email } = parsed.data;

  // Per visitor, whatever address they typed, so this says nothing about
  // whether that address has an account.
  const limit = await consume(RULES.forgotIp, clientIp(await headers()));
  if (!limit.allowed) {
    return { status: "error", message: tooManyMessage(limit.minutes), values };
  }

  try {
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, name: true },
    });

    if (user) {
      const now = new Date();
      const recent = await db.passwordResetToken.count({
        where: {
          userId: user.id,
          createdAt: { gte: new Date(now.getTime() - RESET_WINDOW_MS) },
        },
      });

      // Over the daily mail ceiling the answer stays the same and nothing is
      // sent (an older link, if any, keeps working).
      if (canSendReset(recent) && (await consume(RULES.resetMail, "all")).allowed) {
        const token = generateResetToken();
        // Only the newest link works: older unused ones are retired first.
        await db.$transaction([
          db.passwordResetToken.updateMany({
            where: { userId: user.id, usedAt: null },
            data: { usedAt: now },
          }),
          db.passwordResetToken.create({
            data: {
              tokenHash: hashResetToken(token),
              expiresAt: resetExpiry(now),
              userId: user.id,
            },
          }),
        ]);

        const appUrl = process.env.AUTH_URL || "http://localhost:3000";
        try {
          await sendEmail({
            to: email,
            ...resetEmail({ resetUrl: buildResetUrl(appUrl, token), name: user.name }),
          });
        } catch (error) {
          // Not shown to the visitor: it would reveal that the account exists.
          logActionError("requestPasswordReset:email", error);
        }
      }
    }
  } catch (error) {
    logActionError("requestPasswordReset", error);
    return { status: "error", message: SAVE_FAILED_MESSAGE, values };
  }

  return { status: "success", message: SENT_MESSAGE };
}
