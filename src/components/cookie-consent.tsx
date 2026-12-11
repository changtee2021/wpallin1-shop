import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";

const CONSENT_KEY = "cookie-consent";
const OPEN_SETTINGS_EVENT = "wpall-open-cookie-settings";

export type CookieConsentValue = "all" | "essential";

export function openCookieSettings() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}

function readConsent(): CookieConsentValue | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem(CONSENT_KEY);
  if (value === "all" || value === "essential") return value;
  return null;
}

function writeConsent(value: CookieConsentValue) {
  localStorage.setItem(CONSENT_KEY, value);
  window.dispatchEvent(
    new CustomEvent("cookie-consent-changed", { detail: value }),
  );
}

export function CookieConsent() {
  const { t } = useT();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(readConsent() === null);
    const onOpen = () => setVisible(true);
    window.addEventListener(OPEN_SETTINGS_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, onOpen);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label={t("cookie.banner.title")}
      className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-50 border-t bg-background/95 p-4 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:bottom-0"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted-foreground">
          <p className="font-medium text-foreground">
            {t("cookie.banner.title")}
          </p>
          <p className="mt-1">{t("cookie.banner.body")}</p>
          <div className="mt-1 flex flex-wrap gap-3">
            <Link
              to="/cookies"
              className="inline-block underline hover:text-foreground"
            >
              {t("footer.cookies")}
            </Link>
            <Link
              to="/privacy"
              className="inline-block underline hover:text-foreground"
            >
              {t("footer.privacy")}
            </Link>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              writeConsent("essential");
              setVisible(false);
            }}
          >
            {t("cookie.banner.essentialOnly")}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              writeConsent("all");
              setVisible(false);
            }}
          >
            {t("cookie.banner.acceptAll")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function hasMarketingConsent(): boolean {
  return readConsent() === "all";
}
