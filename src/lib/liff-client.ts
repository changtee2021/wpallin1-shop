const LIFF_SDK_URL = "https://static.line-scdn.net/liff/edge/2/sdk.js";
const RELOGIN_KEY = "liff:relogin-at";

export type Liff = {
  init(config: { liffId: string }): Promise<void>;
  isLoggedIn(): boolean;
  isInClient(): boolean;
  login(config?: { redirectUri?: string }): void;
  logout(): void;
  getIDToken(): string | null;
  closeWindow(): void;
};

export const LIFF_ID =
  (import.meta.env.VITE_LINE_LIFF_ID as string | undefined) ?? "";

export function loadLiff(): Promise<Liff> {
  const w = window as unknown as { liff?: Liff };
  if (w.liff) return Promise.resolve(w.liff);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = LIFF_SDK_URL;
    script.onload = () =>
      w.liff ? resolve(w.liff) : reject(new Error("LIFF SDK missing"));
    script.onerror = () => reject(new Error("LIFF SDK failed to load"));
    document.head.appendChild(script);
  });
}

/**
 * Outside the LINE app the SDK reuses the ID token from the last visit, which expires
 * after about an hour. Logging in again issues a fresh one; guarded to once a minute
 * so a real auth failure cannot loop the page through LINE login.
 */
export function reloginOnce(sdk: Liff): boolean {
  if (sdk.isInClient()) return false;
  try {
    const last = Number(sessionStorage.getItem(RELOGIN_KEY) || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOGIN_KEY, String(Date.now()));
  } catch {
    return false;
  }
  sdk.logout();
  sdk.login({ redirectUri: window.location.href });
  return true;
}
