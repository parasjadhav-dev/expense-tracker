import { cache } from "react";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { logActionError } from "@/lib/action-errors";
import { isSessionCurrent } from "@/lib/session-version";
import { loginSchema } from "@/lib/validations/auth";
import { RULES, clientIp } from "@/lib/rate-limit";
import { clearLimit, consume, refund } from "@/lib/rate-limit-db";

// Used when no user matches the email, so a failed lookup takes about as long
// as a failed password check and does not reveal which emails are registered.
// Computed on first use, not at module load: hashing needs random salts, which
// Next cannot provide during prerendering.
let dummyHash: string | undefined;
function getDummyHash(): string {
  dummyHash ??= bcrypt.hashSync("not-a-real-password", 12);
  return dummyHash;
}

// Cached so the several auth() calls in one page render ask the database once.
const getSessionVersion = cache(async (userId: string) => {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { sessionVersion: true },
  });
  return user?.sessionVersion ?? null;
});

// Carried back to the login form as error.code, with the minutes to wait.
class TooManyAttempts extends CredentialsSignin {
  constructor(minutes: number) {
    super();
    this.code = `rate_limited_${minutes}`;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        // Limited here, not in the login form's action, because Auth.js also
        // accepts a direct POST to /api/auth/callback/credentials. Counted
        // before the password is checked, and stopping at the first limit hit,
        // so one blocked machine cannot go on to lock the account for everyone.
        const ip = clientIp(request.headers);
        for (const [rule, ...parts] of [
          [RULES.loginIp, ip],
          [RULES.loginPair, email, ip],
          [RULES.loginEmail, email],
        ] as const) {
          const limit = await consume(rule, ...parts);
          if (!limit.allowed) throw new TooManyAttempts(limit.minutes);
        }

        const user = await db.user.findUnique({ where: { email } });
        const valid = await bcrypt.compare(
          password,
          user?.passwordHash ?? getDummyHash(),
        );
        if (!user || !valid) return null;

        await Promise.all([
          clearLimit(RULES.loginPair, email, ip),
          clearLimit(RULES.loginEmail, email),
          refund(RULES.loginIp, ip),
        ]);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    // Runs on every session check, in proxy.ts as well as in pages and actions,
    // so they always agree on who is logged in. Null signs the browser out.
    async jwt({ token, user }) {
      if (user) {
        token.sessionVersion = user.sessionVersion;
        return token;
      }
      const current = await isSessionCurrent(token, getSessionVersion, (error) =>
        logActionError("sessionCheck", error),
      );
      return current ? token : null;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
