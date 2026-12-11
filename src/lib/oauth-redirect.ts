const PORTAL_HANDOFF = "https://wpgroup-portal.vercel.app/auth/handoff";

export const SHOP_AUTH_ORIGINS = [
  "https://www.wpallin1.com",
  "https://wpallin1.com",
  "https://wpallin1-shop.vercel.app",
  "https://shop.wpallin1.com",
  "https://wpallin1-dealer-shop.vercel.app",
] as const;

export function shopAuthCallbackUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}/auth/callback`;
}

export function isAllowedShopCallback(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.pathname !== "/auth/callback") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    }
    if (parsed.protocol !== "https:") return false;
    if ((SHOP_AUTH_ORIGINS as readonly string[]).includes(parsed.origin)) {
      return true;
    }
    return (
      parsed.hostname.endsWith(".vercel.app") &&
      parsed.hostname.includes("wpallin1")
    );
  } catch {
    return false;
  }
}

/** Shared ERP Site URL is the portal; bounce back so PKCE stays on the shop origin. */
export function googleOAuthRedirectTo(origin: string): string {
  const callback = shopAuthCallbackUrl(origin);
  if (
    origin.includes("localhost") ||
    origin.includes("127.0.0.1")
  ) {
    return callback;
  }
  return `${PORTAL_HANDOFF}?next=${encodeURIComponent(callback)}`;
}
