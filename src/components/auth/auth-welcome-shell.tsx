import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

type AuthWelcomeShellProps = {
  kicker?: string;
  title: string;
  subtitle: string;
  showBack?: boolean;
  onBack?: () => void;
  children: ReactNode;
};

export function AuthWelcomeShell({
  kicker = "",
  title,
  subtitle,
  showBack = true,
  onBack,
  children,
}: AuthWelcomeShellProps) {
  return (
    <main
      id="main-content"
      className="relative flex min-h-screen flex-col items-center bg-background"
    >
      {/* Top brand gradient aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/85 via-primary/25 to-transparent"
      />

      <div className="relative z-10 flex w-full max-w-md flex-1 flex-col px-5 pb-10 pt-6 sm:pt-10">
        {showBack ? (
          <div className="mb-1 flex items-center">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="ย้อนกลับ"
                className="inline-flex size-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ArrowLeft className="size-5" />
              </button>
            ) : (
              <Link
                to="/shop"
                aria-label="กลับหน้าร้าน"
                className="inline-flex size-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ArrowLeft className="size-5" />
              </Link>
            )}
          </div>
        ) : (
          <div className="h-4" />
        )}

        {/* Frosted centered app icon badge */}
        <div className="mt-2 flex flex-col items-center text-center">
          <div className="flex size-24 items-center justify-center rounded-[28px] border border-white/50 bg-white/80 p-4 shadow-lg shadow-primary/10 backdrop-blur-md">
            <img
              src="/brand/logo-color.png"
              alt="WP ALL"
              className="h-12 w-auto object-contain"
            />
          </div>

          {kicker ? (
            <p className="mt-5 text-sm font-medium text-muted-foreground">
              {kicker}
            </p>
          ) : null}
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="mt-8 flex-1">{children}</div>
      </div>
    </main>
  );
}
