const VERIFIED_TOKEN_CACHE_MAX = 200;
const MEMBER_CACHE_MS = 10 * 60_000;
const NON_MEMBER_CACHE_MS = 60_000;

/** Verified ID tokens per warm instance, so list and detail calls skip the round trip to LINE. */
const verifiedTokens = new Map<string, { sub: string; expiresAt: number }>();
/** Non-members are re-checked sooner so someone just added to the group gets in quickly. */
const memberCache = new Map<string, { ok: boolean; expiresAt: number }>();

/** Verifies a LIFF ID token with LINE and returns the LINE userId (`sub`). */
async function verifyLiffIdToken(idToken: string): Promise<string | null> {
  const clientId = process.env.LINE_LOGIN_CHANNEL_ID?.trim();
  if (!clientId) return null;

  const cached = verifiedTokens.get(idToken);
  if (cached && cached.expiresAt > Date.now()) return cached.sub;
  if (cached) verifiedTokens.delete(idToken);

  try {
    const res = await fetch("https://api.line.me/oauth2/v2.1/verify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ id_token: idToken, client_id: clientId }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { sub?: string; exp?: number };
    if (!body.sub) return null;
    if (body.exp) {
      if (verifiedTokens.size >= VERIFIED_TOKEN_CACHE_MAX) {
        const oldest = verifiedTokens.keys().next().value;
        if (oldest) verifiedTokens.delete(oldest);
      }
      verifiedTokens.set(idToken, {
        sub: body.sub,
        expiresAt: body.exp * 1000 - 30_000,
      });
    }
    return body.sub;
  } catch {
    return null;
  }
}

/**
 * Applicant details in the LIFF list match what the sales LINE group already sees on
 * the card, so access is limited to members of that same group.
 */
async function isStaffGroupMember(userId: string): Promise<boolean> {
  const cached = memberCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.ok;

  const chatId = process.env.LINE_STAFF_TARGET_ID?.trim() ?? "";
  const token = process.env.LINE_STAFF_CHANNEL_ACCESS_TOKEN?.trim();
  const kind = chatId.startsWith("C")
    ? "group"
    : chatId.startsWith("R")
      ? "room"
      : null;
  if (!kind || !token) return false;

  try {
    const res = await fetch(
      `https://api.line.me/v2/bot/${kind}/${chatId}/member/${userId}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (res.status !== 200 && res.status !== 404) {
      console.error("[liff] member check failed", res.status);
      return false;
    }
    const ok = res.status === 200;
    memberCache.set(userId, {
      ok,
      expiresAt: Date.now() + (ok ? MEMBER_CACHE_MS : NON_MEMBER_CACHE_MS),
    });
    return ok;
  } catch {
    return false;
  }
}

export type LiffStaffAuth =
  | { ok: true; userId: string }
  | { ok: false; status: 401 | 403; error: "unauthorized" | "not_member" };

export async function authorizeLiffStaff(
  request: Request,
): Promise<LiffStaffAuth> {
  const idToken = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();
  if (!idToken) return { ok: false, status: 401, error: "unauthorized" };

  const userId = await verifyLiffIdToken(idToken);
  if (!userId) return { ok: false, status: 401, error: "unauthorized" };
  if (!(await isStaffGroupMember(userId))) {
    return { ok: false, status: 403, error: "not_member" };
  }
  return { ok: true, userId };
}
