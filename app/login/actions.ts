"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { logActionError } from "@/lib/action-errors";
import { signIn, signOut } from "@/lib/auth";
import { loginSchema } from "@/lib/validations/auth";
import { safeCallbackUrl } from "@/lib/redirect";
import { tooManyMessage } from "@/lib/rate-limit";

export type LoginState = {
  status: "idle" | "error";
  message?: string;
  // Echoed back so the form can refill the email after an error.
  values?: { email: string };
};

const UNAVAILABLE_MESSAGE =
  "We could not log you in because of a problem on our side. Please try again in a moment.";

export async function login(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const rawEmail = formData.get("email");
  const values = { email: typeof rawEmail === "string" ? rawEmail : "" };

  const parsed = loginSchema.safeParse({
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message, values };
  }

  // Go straight to the dashboard when there is no page to return to. Sending
  // users to "/" and letting the proxy bounce them on left the address bar
  // showing "/" while the dashboard was on screen.
  const callbackUrl = safeCallbackUrl(formData.get("callbackUrl"));
  const redirectTo = callbackUrl === "/" ? "/dashboard" : callbackUrl;

  try {
    // On success this throws Next's redirect, which must not be caught here.
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      const code = "code" in error ? String(error.code) : "";
      const limited = /^rate_limited_(\d+)$/.exec(code);
      if (limited) {
        return { status: "error", message: tooManyMessage(Number(limited[1])), values };
      }
      // Only a refused password says so. Auth.js also wraps a database outage in
      // an AuthError, and calling that a wrong password sends people off to
      // reset a password that was fine.
      if (error instanceof CredentialsSignin) {
        return { status: "error", message: "Invalid email or password.", values };
      }
      logActionError("login", error);
      return { status: "error", message: UNAVAILABLE_MESSAGE, values };
    }
    throw error;
  }

  return { status: "idle" };
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
