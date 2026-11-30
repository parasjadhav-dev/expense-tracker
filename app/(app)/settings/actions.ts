"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { auth, signIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { SAVE_FAILED_MESSAGE, logActionError } from "@/lib/action-errors";
import { changePasswordSchema } from "@/lib/validations/auth";
import { RULES, tooManyMessage } from "@/lib/rate-limit";
import { clearLimit, consume } from "@/lib/rate-limit-db";

export type ChangePasswordState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<
    Record<"currentPassword" | "newPassword" | "confirmPassword", string[]>
  >;
};

const BCRYPT_ROUNDS = 12;
const SESSION_ENDED: ChangePasswordState = {
  status: "error",
  message: "Your session has ended. Please log in again.",
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function changePassword(
  _prevState: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return SESSION_ENDED;

  const parsed = changePasswordSchema.safeParse({
    currentPassword: text(formData, "currentPassword"),
    newPassword: text(formData, "newPassword"),
    confirmPassword: text(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    const flat = z.flattenError(parsed.error).fieldErrors;
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: {
        currentPassword: flat.currentPassword,
        newPassword: flat.newPassword,
        confirmPassword: flat.confirmPassword,
      },
    };
  }

  const { currentPassword, newPassword } = parsed.data;
  let email: string;

  const limit = await consume(RULES.changePassword, userId);
  if (!limit.allowed) {
    return { status: "error", message: tooManyMessage(limit.minutes) };
  }

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, passwordHash: true },
    });
    if (!user) return SESSION_ENDED;
    email = user.email;

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      return {
        status: "error",
        message: "Please fix the highlighted fields.",
        fieldErrors: { currentPassword: ["That is not your current password."] },
      };
    }

    // Matched on the id and the old hash, so two simultaneous changes cannot
    // both succeed from the same starting password.
    const result = await db.user.updateMany({
      where: { id: userId, passwordHash: user.passwordHash },
      data: {
        passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
        // Signs out every session, including any someone else is holding.
        sessionVersion: { increment: 1 },
      },
    });
    if (result.count !== 1) {
      return {
        status: "error",
        message:
          "Your password was changed somewhere else a moment ago. Please try again.",
      };
    }
  } catch (error) {
    logActionError("changePassword", error);
    return { status: "error", message: SAVE_FAILED_MESSAGE };
  }

  await clearLimit(RULES.changePassword, userId);

  // The version just changed, so this browser needs a new session to stay in.
  try {
    await signIn("credentials", { email, password: newPassword, redirect: false });
  } catch (error) {
    logActionError("changePassword: new session", error);
    return {
      status: "success",
      message: "Password changed. Please log in again with the new one.",
    };
  }

  return {
    status: "success",
    message: "Password changed. Any other devices have been signed out.",
  };
}
