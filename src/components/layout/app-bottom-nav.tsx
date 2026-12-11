import { Link } from "@tanstack/react-router";
import { LayoutDashboard, User } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { AppMoreSheet } from "@/components/layout/app-more-sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useCart } from "@/hooks/use-cart";
import {
  useAppNavActive,
  useAppNavItems,
  useAppNavZone,
  type AppNavItem,
} from "@/hooks/use-app-nav";
import { useAuth } from "@/hooks/use-auth";
import { useT } from "@/i18n";
import { fetchAccountProfileCached } from "@/lib/account-profile-cache";
import { cn } from "@/lib/utils";

function BottomNavLink({
  item,
  cartCount,
  isLoggedIn,
}: {
  item: AppNavItem;
  cartCount: number;
  isLoggedIn: boolean;
}) {
  const active = useAppNavActive(item);
  const Icon = item.icon;
  const badge = item.id === "cart" ? cartCount : (item.badge ?? 0);
  let to = item.to;
  if (item.id === "wishlist" && !isLoggedIn) to = "/login";

  return (
    <Link
      to={to}
      search={item.search}
      activeOptions={{ exact: item.exact ?? item.id === "custom" }}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
        active ? "text-accent" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <span
          aria-hidden
          className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent"
        />
      ) : null}
      <span className="relative">
        <Icon className="size-5" />
        {badge > 0 ? (
          <Badge className="absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-accent p-0 text-[9px] text-white">
            {badge > 99 ? "99+" : badge}
          </Badge>
        ) : null}
      </span>
      {item.label}
    </Link>
  );
}

function AccountNavPhoto() {
  const { user, session } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    void fetchAccountProfileCached(session)
      .then((profile) => {
        if (!cancelled) setAvatarUrl(profile.avatarUrl);
      })
      .catch(() => {
        if (!cancelled) setAvatarUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  if (!user) return <User className="size-5" aria-hidden />;

  const meta = user.user_metadata as { full_name?: string; picture?: string };
  const src = avatarUrl || meta.picture || null;
  const name = meta.full_name || user.email || "บัญชี";
  const initials = (name[0] ?? "U").toUpperCase();

  return (
    <Avatar className="size-6 ring-1 ring-border">
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback className="bg-primary/15 text-[10px] font-semibold text-primary">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}

function BottomNavAccountMenuButton({
  item,
  onOpen,
}: {
  item: AppNavItem;
  onOpen: () => void;
}) {
  const active = useAppNavActive(item);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
        active ? "text-accent" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <span
          aria-hidden
          className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent"
        />
      ) : null}
      <AccountNavPhoto />
      {item.label}
    </button>
  );
}

export function AppBottomNav() {
  const { t } = useT();
  const { cart } = useCart();
  const { user } = useAuth();
  const zone = useAppNavZone();
  const items = useAppNavItems(cart.items.length);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const accountMenuLeadingLinks = useMemo(
    () =>
      user
        ? [
            {
              to: "/account",
              label: t("nav.account"),
              icon: LayoutDashboard,
              search: { tab: "dashboard" },
            },
          ]
        : [
            {
              to: "/login",
              label: t("nav.login"),
              icon: User,
            },
          ],
    [t, user],
  );

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        aria-label="Mobile navigation"
      >
        <div className="mx-auto flex max-w-lg items-stretch justify-around">
          {items.map((item) => {
            if (item.isMore) {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  className="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium text-muted-foreground"
                >
                  <Icon className="size-5" />
                  {item.label}
                </button>
              );
            }

            if (item.isAccountMenu) {
              return (
                <BottomNavAccountMenuButton
                  key={item.id}
                  item={item}
                  onOpen={() => setAccountMenuOpen(true)}
                />
              );
            }

            return (
              <BottomNavLink
                key={item.id}
                item={item}
                cartCount={cart.items.length}
                isLoggedIn={!!user}
              />
            );
          })}
        </div>
      </nav>
      {zone !== "store" ? (
        <AppMoreSheet open={moreOpen} onOpenChange={setMoreOpen} zone={zone} />
      ) : null}
      {zone === "store" ? (
        <AppMoreSheet
          open={accountMenuOpen}
          onOpenChange={setAccountMenuOpen}
          zone="store"
          title={t("nav.account")}
          leadingLinks={accountMenuLeadingLinks}
        />
      ) : null}
    </>
  );
}
