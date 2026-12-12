import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  Boxes,
  CircleHelp,
  FileText,
  Heart,
  ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Package,
  Settings,
  Shield,
  Store,
  Tag,
  Wallet,
} from "lucide-react";
import { Fragment, useState } from "react";

import { AccountHelpDialog } from "@/components/account/account-help-dialog";
import { useSignOutConfirm } from "@/components/auth/sign-out-confirm";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { useChatUiSafe } from "@/hooks/use-chat-ui";
import type { AppNavZone } from "@/hooks/use-app-nav";
import { useT } from "@/i18n";
import type { TranslationKey } from "@/i18n/types";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

type MoreLink = {
  to?: string;
  href?: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
  search?: Record<string, unknown>;
  action?: "help" | "chat";
  dividerBefore?: boolean;
};

function LineMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M19.4 10.3c0-3.8-3.8-6.8-8.4-6.8S2.6 6.5 2.6 10.3c0 3.4 3 6.2 7 6.7.3.1.6.2.7.5.1.2.1.6 0 .8l-.1.9c0 .3-.1 1 .9.6.9-.4 5-3 6.8-5.1 1.3-1.4 1.5-2.8 1.5-4.4z"
      />
    </svg>
  );
}

const menuRowClass =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted";

function storeMenuLinks(user: boolean): MoreLink[] {
  return [
    { to: "/account/wishlist", label: "รายการโปรด", icon: Heart },
    ...(user ? [{ to: "/chat", label: "แชทกับเรา", icon: MessageCircle }] : []),
    {
      to: "/about",
      label: "เกี่ยวกับเรา",
      icon: Store,
      dividerBefore: true,
    },
    ...(user
      ? [{ label: "help", icon: CircleHelp, action: "help" as const }]
      : []),
    {
      to: user ? "/account" : "/login",
      label: "ตั้งค่า",
      icon: Settings,
      search: user
        ? { tab: "settings", section: "personal" }
        : {
            tab: "login",
            redirect: "/account?tab=settings&section=personal",
          },
    },
  ];
}

function linksForZone(
  zone: AppNavZone,
  isAdmin: boolean,
  isDealer: boolean,
  user: boolean,
): MoreLink[] {
  if (zone === "store") {
    return [];
  }

  if (zone === "account") {
    return [
      { to: "/account/orders", label: "คำสั่งซื้อ", icon: Package },
      {
        to: "/account/tax-invoices",
        label: "ใบกำกับภาษี",
        icon: FileText,
      },
      { to: "/account/notifications", label: "แจ้งเตือน", icon: Bell },
      { to: "/account/quotations", label: "ใบเสนอราคา", icon: FileText },
      { to: "/account/wishlist", label: "รายการโปรด", icon: Heart },
      { to: "/products", label: "กลับหน้าสินค้า", icon: Store },
      ...(isDealer
        ? [
            {
              to: "/account",
              label: "พาร์ทเนอร์",
              icon: Store,
              search: { tab: "partner", partner: "overview" },
            },
          ]
        : []),
      ...(isAdmin ? [{ to: "/admin", label: "แอดมิน", icon: Shield }] : []),
      {
        label: "help",
        icon: CircleHelp,
        action: "help",
      },
      {
        label: "chat",
        icon: MessageCircle,
        action: "chat",
      },
      {
        to: "/account",
        label: "ตั้งค่า",
        icon: Settings,
        search: { tab: "settings", section: "personal" },
      },
    ];
  }

  if (zone === "dealer") {
    return [
      {
        to: "/account",
        label: "พาร์ทเนอร์",
        icon: Store,
        search: { tab: "partner", partner: "overview" },
      },
      {
        to: "/account",
        label: "กระเป๋าตัวแทน",
        icon: Wallet,
        search: { tab: "partner", partner: "wallet" },
      },
      { to: "/account", label: "บัญชี", icon: Settings },
      { to: "/products", label: "สินค้า", icon: Store },
      ...(isAdmin ? [{ to: "/admin", label: "แอดมิน", icon: Shield }] : []),
    ];
  }

  return [
    { to: "/admin/wallet", label: "กระเป๋า", icon: Wallet },
    { to: "/admin/members", label: "สมาชิก", icon: Store },
    { to: "/admin/tiers", label: "Tier", icon: LayoutDashboard },
    { to: "/admin/dealers", label: "ตัวแทน", icon: Store },
    { to: "/admin/coupons", label: "คูปอง", icon: Tag },
    { to: "/admin/inventory", label: "สต็อก", icon: Boxes },
    { to: "/admin/inspiration", label: "Inspiration", icon: ImageIcon },
    { to: "/admin/quotations", label: "ใบเสนอราคา", icon: FileText },
    { to: "/admin/banners", label: "แบนเนอร์", icon: ImageIcon },
    { to: "/admin/catalogs", label: "แคตตาล็อก", icon: FileText },
    { to: "/admin/reports", label: "รายงาน", icon: BarChart3 },
    { to: "/admin/support", label: "Support", icon: Bell },
    { to: "/", label: "หน้าเว็บ", icon: Store },
  ];
}

function MoreLinkRow({
  link,
  onClose,
  onHelp,
  onChat,
  t,
}: {
  link: MoreLink;
  onClose: () => void;
  onHelp: () => void;
  onChat: () => void;
  t: (key: TranslationKey) => string;
}) {
  const icon = (
    <link.icon
      className={cn(
        "size-5 shrink-0 text-muted-foreground",
        link.iconClassName,
      )}
    />
  );
  const label = (
    <>
      <span className="min-w-0 flex-1 text-left">
        {link.action === "help"
          ? t("account.help")
          : link.action === "chat"
            ? t("account.chat")
            : link.label}
      </span>
      {link.hint ? (
        <span className="shrink-0 text-xs font-normal text-muted-foreground">
          {link.hint}
        </span>
      ) : null}
    </>
  );

  if (link.action === "help") {
    return (
      <button
        type="button"
        className={menuRowClass}
        onClick={() => {
          onClose();
          onHelp();
        }}
      >
        {icon}
        {label}
      </button>
    );
  }

  if (link.action === "chat") {
    return (
      <button
        type="button"
        className={menuRowClass}
        onClick={() => {
          onClose();
          onChat();
        }}
      >
        {icon}
        {label}
      </button>
    );
  }

  if (link.href) {
    return (
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className={menuRowClass}
        onClick={onClose}
      >
        {icon}
        {label}
      </a>
    );
  }

  if (!link.to) return null;

  return (
    <Link
      to={link.to}
      search={link.search}
      className={menuRowClass}
      onClick={onClose}
    >
      {icon}
      {label}
    </Link>
  );
}

export function AppMoreSheet({
  open,
  onOpenChange,
  zone,
  title,
  leadingLinks = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  zone: AppNavZone;
  title?: string;
  leadingLinks?: MoreLink[];
}) {
  const { t } = useT();
  const { user, isAdmin, isDealer } = useAuth();
  const { requestSignOut, SignOutDialog } = useSignOutConfirm(() =>
    onOpenChange(false),
  );
  const { openChat } = useChatUiSafe();
  const [helpOpen, setHelpOpen] = useState(false);
  const flatLinks = linksForZone(zone, isAdmin, isDealer, !!user);
  const storeLinks = zone === "store" ? storeMenuLinks(!!user) : null;
  const sheetTitle = title ?? t("nav.more") ?? "เพิ่มเติม";

  const close = () => onOpenChange(false);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          className="max-h-[85vh] overflow-y-auto rounded-t-2xl pb-8"
        >
          <SheetHeader>
            <SheetTitle>{sheetTitle}</SheetTitle>
          </SheetHeader>
          <nav className="mt-4 grid gap-1">
            {leadingLinks.map((link) => (
              <MoreLinkRow
                key={`lead-${link.to ?? link.label}`}
                link={link}
                onClose={close}
                onHelp={() => setHelpOpen(true)}
                onChat={() => openChat()}
                t={t}
              />
            ))}

            {storeLinks
              ? storeLinks.map((link) => (
                  <Fragment
                    key={`store-${link.href ?? link.action ?? link.to}-${link.label}`}
                  >
                    {link.dividerBefore ? (
                      <div className="my-1 border-t" />
                    ) : null}
                    <MoreLinkRow
                      link={link}
                      onClose={close}
                      onHelp={() => setHelpOpen(true)}
                      onChat={() => openChat()}
                      t={t}
                    />
                  </Fragment>
                ))
              : flatLinks.map((link) => (
                  <MoreLinkRow
                    key={link.to ?? link.label}
                    link={link}
                    onClose={close}
                    onHelp={() => setHelpOpen(true)}
                    onChat={() => openChat()}
                    t={t}
                  />
                ))}

            {user || zone !== "store" ? (
              <div className="mt-2 border-t pt-2">
                {user ? (
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-destructive hover:bg-muted"
                    onClick={requestSignOut}
                  >
                    <LogOut className="size-5" />
                    {t("nav.logout") ?? "ออกจากระบบ"}
                  </button>
                ) : (
                  <Link to="/login" className={menuRowClass} onClick={close}>
                    <LogOut className="size-5" />
                    {t("nav.login")}
                  </Link>
                )}
              </div>
            ) : null}
          </nav>
        </SheetContent>
      </Sheet>
      <SignOutDialog />
      <AccountHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  );
}
