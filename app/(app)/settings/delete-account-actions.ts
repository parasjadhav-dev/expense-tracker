"use server";

import bcrypt from "bcryptjs";
import { auth, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { SAVE_FAILED_MESSAGE, logActionError } from "@/lib/action-errors";
import { RULES, tooManyMessage } from "@/lib/rate-limit";
import { clearLimit, consume } from "@/lib/rate-limit-db";

export type DeleteAccountState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"confirmEmail" | "password", string[]>>;
  // Echoed back so the form can refill the email after an error.
  values?: { confirmEmail: string };
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function deleteAccount(
  _prevState: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { status: "error", message: "Your session has ended. Please log in again." };

  const confirmEmail = text(formData, "confirmEmail");
  const password = text(formData, "password");
  const values = { confirmEmail };

  // The password is asked for as well as the email: the email is shown on the
  // same page, so it alone would not stop someone at an unlocked computer.
  const limit = await consume(RULES.deleteAccount, userId);
  if (!limit.allowed) {
    return { status: "error", message: tooManyMessage(limit.minutes), values };
  }

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, passwordHash: true },
    });
    if (!user) return { status: "error", message: "Your session has ended. Please log in again." };

    const fieldErrors: DeleteAccountState["fieldErrors"] = {};
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      fieldErrors.confirmEmail = ["That does not match your email address."];
    }
    if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
      fieldErrors.password = ["That is not your password."];
    }
    if (fieldErrors.confirmEmail || fieldErrors.password) {
      return {
        status: "error",
        message: "Your account was not deleted. Please fix the highlighted fields.",
        fieldErrors,
        values,
      };
    }

    // Deleted explicitly and in this order: expenses and recurring items block
    // the deletion of their category, so the database's own cascade from the
    // user would depend on which table it happened to clear first.
    const where = { userId };
    await db.$transaction([
      db.expense.deleteMany({ where }),
      db.recurringExpense.deleteMany({ where }),
      db.budget.deleteMany({ where }),
      db.category.deleteMany({ where }),
      db.passwordResetToken.deleteMany({ where }),
      db.user.delete({ where: { id: userId } }),
    ]);
  } catch (error) {
    logActionError("deleteAccount", error);
    return { status: "error", message: SAVE_FAILED_MESSAGE, values };
  }

  await clearLimit(RULES.deleteAccount, userId);
  // Redirects, so nothing after this runs. Other devices are signed out by the
  // session check, since the user no longer exists.
  await signOut({ redirectTo: "/login?deleted=1" });
  return { status: "success" };
}
