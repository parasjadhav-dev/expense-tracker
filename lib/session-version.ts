// Sessions are signed tokens, so nothing on the server can delete one. Instead
// each token carries the user's sessionVersion from when it was issued, and
// changing or resetting the password raises the number in the database.

// Whether a token's session is still good. `lookup` returns the user's current
// version, or null if the account no longer exists.
export async function isSessionCurrent(
  token: { sub?: string; sessionVersion?: number },
  lookup: (userId: string) => Promise<number | null>,
  onError: (error: unknown) => void,
): Promise<boolean> {
  if (!token.sub) return false;
  try {
    const current = await lookup(token.sub);
    // Tokens issued before versions existed have none, which means 0.
    return current !== null && current === (token.sessionVersion ?? 0);
  } catch (error) {
    // Not a reason to sign anyone out: Auth.js would delete the cookie, so one
    // database hiccup would log out everybody who made a request during it.
    onError(error);
    return true;
  }
}
