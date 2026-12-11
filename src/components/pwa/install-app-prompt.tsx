import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  );
}

/**
 * Lets a customer install the order page on a phone or a computer.
 * Chrome/Edge get the native prompt. iOS has no prompt, so the bar explains
 * Share → Add to Home Screen.
 */
export function InstallAppPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (isStandalone()) return;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        // Install still works from the browser menu when registration is blocked.
      });
    }
    const dismissed = window.sessionStorage.getItem("wpall-install-dismissed");
    if (!dismissed) setHidden(false);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const ua = window.navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua);
    const safari = /safari/i.test(ua) && !/crios|fxios/i.test(ua);
    if (ios && safari) {
      setIosHint(true);
      setHidden(false);
    }

    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (hidden) return null;

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setHidden(true);
    setInstallEvent(null);
  }

  function dismiss() {
    window.sessionStorage.setItem("wpall-install-dismissed", "1");
    setHidden(true);
  }

  return (
    <div>
      <div className="flex flex-col gap-3 rounded-2xl bg-primary-deep p-4 text-white sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight">ติดตั้งแอปสั่งสินค้า</p>
          <p className="mt-1 text-sm text-white/80">
            {iosHint
              ? "กดแชร์ แล้วเลือก เพิ่มไปที่หน้าจอโฮม"
              : "บนคอมพิวเตอร์กดเมนูเบราว์เซอร์ แล้วเลือก ติดตั้งแอป บนมือถือกดเพิ่มไปที่หน้าจอโฮม"}
          </p>
        </div>
        <div className="flex gap-2">
          {installEvent ? (
            <button
              type="button"
              className="min-h-11 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground"
              onClick={() => void install()}
            >
              โหลดลงเครื่อง
            </button>
          ) : null}
          <button
            type="button"
            className="min-h-11 rounded-full border border-white/30 px-4 text-sm text-white"
            onClick={dismiss}
          >
            ไว้ทีหลัง
          </button>
        </div>
      </div>
    </div>
  );
}
