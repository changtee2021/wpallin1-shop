import { Link, useLocation, useRouterState } from "@tanstack/react-router";
import { Check, ChevronDown, Globe, Menu, Phone } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ArrowFillLink } from "@/components/brand/arrow-fill-link";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  HREFLANG,
  LOCALE_OPTIONS,
  switchLocalePath,
  useLocaleControl,
  useT,
} from "@/i18n";
import type { TranslationKey } from "@/i18n/types";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

type NavItem = {
  to: "/" | "/products" | "/projects" | "/smart-motor" | "/about" | "/catalogs";
  key: TranslationKey;
};

export const SITE_NAV: NavItem[] = [
  { to: "/", key: "nav.homeMenu" },
  { to: "/products", key: "nav.products" },
  { to: "/smart-motor", key: "nav.smartMotor" },
  { to: "/projects", key: "nav.projects" },
  { to: "/catalogs", key: "nav.catalogs" },
  { to: "/about", key: "nav.about" },
];

const headerIconClass =
  "size-11 rounded-full text-white hover:bg-white/10 hover:text-white";

/**
 * Language dropdown. Native <details> + real links, so it opens and switches
 * even before hydration; once hydrated, clicks switch client-side.
 */
export function LocaleToggle({
  className,
  tone = "light",
  side = "bottom",
}: {
  className?: string;
  tone?: "light" | "dark";
  side?: "bottom" | "top";
}) {
  const { t } = useT();
  const { locale, setLocale } = useLocaleControl();
  const publicHref = useRouterState({
    select: (s) => s.location.publicHref ?? s.location.href,
  });
  const ref = useRef<HTMLDetailsElement>(null);
  const light = tone === "light";
  const current =
    LOCALE_OPTIONS.find((option) => option.value === locale) ??
    LOCALE_OPTIONS[0];
  const url = new URL(publicHref, "http://local");

  useEffect(() => {
    const close = (event: Event) => {
      const details = ref.current;
      if (!details?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        details.open = false;
        details.querySelector("summary")?.focus();
        return;
      }
      if (!details.contains(event.target as Node)) details.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={ref} className={cn("group relative", className)}>
      <summary
        aria-label={`${t("site.lang.label")}: ${current.name}`}
        className={cn(
          "inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden",
          light
            ? "text-white hover:bg-white/10"
            : "text-foreground hover:bg-muted",
        )}
      >
        <Globe className="size-4" aria-hidden />
        <span lang={current.value}>{current.label}</span>
        <ChevronDown
          className="size-3.5 opacity-70 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <ul
        aria-label={t("site.lang.label")}
        className={cn(
          "absolute right-0 z-50 min-w-48 overflow-hidden rounded-xl bg-background py-1.5 text-foreground shadow-[0_18px_40px_-16px_rgb(0_0_0/0.45)] ring-1 ring-border",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
        )}
      >
        {LOCALE_OPTIONS.map((option) => {
          const active = option.value === locale;
          return (
            <li key={option.value}>
              <a
                href={`${switchLocalePath(url.pathname, option.value)}${url.search}${url.hash}`}
                hrefLang={HREFLANG[option.value]}
                lang={option.value}
                aria-current={active ? "true" : undefined}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  if (ref.current) ref.current.open = false;
                  setLocale(option.value);
                }}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-4 px-4 text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
                  active && "font-semibold",
                )}
              >
                <span>{option.name}</span>
                {active ? (
                  <Check className="size-4 text-accent" aria-hidden />
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {option.label}
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function useScrolledPast(offset: number) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > offset);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [offset]);

  return scrolled;
}

function MobileMenu() {
  const { t } = useT();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={headerIconClass}
          aria-label={t("nav.menu")}
        >
          <Menu className="size-6" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex w-full max-w-sm flex-col gap-0 bg-primary-deep p-0 text-white sm:max-w-sm"
      >
        <SheetHeader className="border-b border-white/10 px-6 py-5">
          <SheetTitle className="text-left text-white">
            <img
              src="/brand/logo-white.png"
              alt="WP ALL"
              className="h-9 w-auto mix-blend-screen"
            />
          </SheetTitle>
        </SheetHeader>
        <nav className="flex-1 overflow-y-auto px-6 py-4">
          <ol className="divide-y divide-white/10">
            {SITE_NAV.map((item, index) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className="flex min-h-14 items-baseline gap-4 py-3 text-2xl font-semibold text-white/90 hover:text-white"
                  activeProps={{ className: "text-white" }}
                  activeOptions={{ exact: item.to === "/" }}
                >
                  <span className="brand-index text-white/40">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {t(item.key)}
                </Link>
              </li>
            ))}
            <li className="border-t border-white/30">
              <Link
                to="/shop"
                onClick={() => setOpen(false)}
                className="flex min-h-14 items-baseline gap-4 py-3 text-2xl font-semibold text-white/90 hover:text-white"
                activeProps={{ className: "text-white" }}
              >
                <span className="brand-index text-white/40">
                  {String(SITE_NAV.length + 1).padStart(2, "0")}
                </span>
                {t("nav.store")}
              </Link>
            </li>
            <li>
              <Link
                to="/partners"
                onClick={() => setOpen(false)}
                className="flex min-h-14 items-baseline gap-4 py-3 text-2xl font-semibold text-white/90 hover:text-white"
              >
                <span className="brand-index text-white/40">
                  {String(SITE_NAV.length + 2).padStart(2, "0")}
                </span>
                {t("nav.partners")}
              </Link>
            </li>
          </ol>
        </nav>
        <div className="space-y-3 border-t border-white/10 px-6 py-5">
          <Button
            size="lg"
            className="h-12 w-full rounded-full bg-accent text-white hover:bg-accent/90"
            asChild
          >
            <Link to="/contact" onClick={() => setOpen(false)}>
              {t("site.cta.contactUs")}
            </Link>
          </Button>
          <div className="flex items-center justify-between gap-3">
            <a
              href={`tel:${siteConfig.phoneTel}`}
              className="inline-flex min-h-11 items-center gap-2 text-sm text-white/80 hover:text-white"
            >
              <Phone className="size-4" aria-hidden />
              {siteConfig.phoneDisplay}
            </a>
            <LocaleToggle side="top" />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function StorefrontHeader() {
  const { t } = useT();
  const isHome = useLocation({
    select: (location) => location.pathname === "/",
  });
  const floating = useScrolledPast(24);

  return (
    <>
      {isHome ? null : <div aria-hidden className="h-16 lg:h-[72px]" />}
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-40 text-white transition-[padding] duration-500 ease-out",
          floating && "px-3 pt-3 sm:px-4",
        )}
      >
        <div
          className={cn(
            "mx-auto transition-[max-width,background-color,border-radius,box-shadow] duration-500 ease-out",
            floating
              ? "max-w-6xl rounded-full bg-[oklch(0.33_0.055_182/0.86)] shadow-[0_14px_36px_-14px_rgb(0_0_0/0.45)] ring-1 ring-white/20 backdrop-blur-md"
              : cn(
                  "max-w-full rounded-none",
                  isHome ? "bg-transparent" : "bg-primary",
                ),
          )}
        >
          <div
            className={cn(
              "mx-auto flex max-w-7xl items-center gap-4 transition-[height,padding] duration-500 ease-out",
              floating
                ? "h-14 pr-2 pl-5 sm:pl-6 lg:h-16"
                : "h-16 px-4 sm:px-6 lg:h-[72px] lg:px-8",
            )}
          >
            <Link
              to="/"
              className="flex shrink-0 items-center"
              aria-label={t("nav.home")}
            >
              <img
                src="/brand/logo-white.png"
                alt="WP ALL"
                className="h-9 w-auto object-contain mix-blend-screen lg:h-10"
              />
            </Link>

            <nav
              aria-label="Main"
              className="ml-auto mr-4 hidden items-center gap-1 lg:flex"
            >
              {SITE_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group relative inline-flex min-h-11 items-center px-3.5 text-[15px] text-white/80 transition-colors hover:text-white"
                  activeProps={{ className: "text-white" }}
                  activeOptions={{ exact: item.to === "/" }}
                >
                  {({ isActive }) => (
                    <>
                      {t(item.key)}
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-x-3.5 bottom-2 h-px origin-left bg-accent transition-transform duration-300",
                          isActive
                            ? "scale-x-100"
                            : "scale-x-0 group-hover:scale-x-100",
                        )}
                      />
                    </>
                  )}
                </Link>
              ))}
              <span
                aria-hidden
                className="mx-2 h-4 w-px shrink-0 bg-white/55"
              />
              <Link
                to="/shop"
                className="group relative inline-flex min-h-11 items-center px-3.5 text-[15px] text-white/80 transition-colors hover:text-white"
                activeProps={{ className: "text-white" }}
              >
                {({ isActive }) => (
                  <>
                    {t("nav.store")}
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-x-3.5 bottom-2 h-px origin-left bg-accent transition-transform duration-300",
                        isActive
                          ? "scale-x-100"
                          : "scale-x-0 group-hover:scale-x-100",
                      )}
                    />
                  </>
                )}
              </Link>
            </nav>

            <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
              <LocaleToggle className="hidden sm:inline-flex" />
              <ArrowFillLink to="/contact" className="hidden md:inline-flex">
                {t("site.cta.contactUs")}
              </ArrowFillLink>
              <div className="lg:hidden">
                <MobileMenu />
              </div>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
