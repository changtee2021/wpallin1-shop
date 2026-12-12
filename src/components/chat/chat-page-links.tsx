import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type Piece =
  { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

const PAGE_TOKEN =
  /«[^»\n]{1,40}»\s*\(\s*(\/[a-z0-9][a-z0-9/_-]*)\s*\)|หน้า\s+[^\s(\n]{1,24}\s*\(\s*(\/[a-z0-9][a-z0-9/_-]*)\s*\)|(\/(?:account|dealer|shop|cart|checkout|login|signup|configurator|chat)(?:\/[a-z0-9][a-z0-9_-]*)*)|(ที่อยู่และภาษี|หน้าชำระเงิน|หน้าออเดอร์)/gi;

const PHRASE_HREF: Record<string, string> = {
  ที่อยู่และภาษี:
    "/account?tab=settings&section=address-tax#section-tax-invoice",
  หน้าชำระเงิน: "/checkout",
  หน้าออเดอร์: "/account/orders",
};

export function linkifyChatBody(text: string): Piece[] {
  const pageToken = new RegExp(PAGE_TOKEN.source, "gi");
  const pieces: Piece[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pageToken)) {
    const index = match.index ?? 0;
    const rawPath = match[1] || match[2] || match[3];
    const phrase = match[4];
    const href = rawPath ? resolveChatHref(rawPath) : PHRASE_HREF[phrase ?? ""];
    if (!href || !isSafeChatHref(href)) continue;
    if (index > cursor) {
      pieces.push({ kind: "text", text: text.slice(cursor, index) });
    }
    pieces.push({ kind: "link", text: match[0], href });
    cursor = index + match[0].length;
  }
  if (cursor < text.length)
    pieces.push({ kind: "text", text: text.slice(cursor) });
  return pieces;
}

function resolveChatHref(path: string): string {
  if (path === "/configurator" || path.startsWith("/configurator/"))
    return "/shop/custom";
  return path;
}

function isSafeChatHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//") && !href.includes("..");
}

export function ChatPageLink({
  href,
  isVisitor,
  children,
}: {
  href: string;
  isVisitor: boolean;
  children: ReactNode;
}) {
  const className = cn(
    "font-medium underline decoration-current underline-offset-2",
    isVisitor ? "text-white" : "text-primary",
  );
  const url = new URL(href, "http://chat.local");
  const path = url.pathname.replace(/\/$/, "") || "/";
  const hash = url.hash.replace(/^#/, "");

  if (path === "/account") {
    const tabParam = url.searchParams.get("tab");
    const tab =
      tabParam === "settings" || tabParam === "partner"
        ? tabParam
        : "dashboard";
    const sectionParam = url.searchParams.get("section");
    const section =
      sectionParam === "address-tax" ||
      sectionParam === "finance" ||
      sectionParam === "system" ||
      sectionParam === "personal"
        ? sectionParam
        : "personal";
    const partnerParam = url.searchParams.get("partner");
    const partner =
      partnerParam === "catalog" ||
      partnerParam === "wallet" ||
      partnerParam === "quotes"
        ? partnerParam
        : "overview";
    return (
      <Link
        to="/account"
        search={{ tab, section, partner }}
        hash={hash || undefined}
        className={className}
      >
        {children}
      </Link>
    );
  }

  if (path === "/account/orders") {
    return (
      <Link to="/account/orders" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/account/tax-invoices") {
    return (
      <Link to="/account/tax-invoices" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/account/quotations") {
    return (
      <Link to="/account/quotations" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/dealer/register") {
    return (
      <Link to="/dealer/register" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/shop/custom") {
    return (
      <Link to="/shop/custom" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/checkout") {
    return (
      <Link to="/checkout" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/cart") {
    return (
      <Link to="/cart" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/login") {
    return (
      <Link to="/login" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/signup") {
    return (
      <Link to="/signup" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/shop") {
    return (
      <Link to="/shop" className={className}>
        {children}
      </Link>
    );
  }
  if (path === "/chat") {
    return (
      <Link to="/chat" className={className}>
        {children}
      </Link>
    );
  }
  if (path.startsWith("/shop/")) {
    const slug = path.slice("/shop/".length);
    if (slug && !slug.includes("/")) {
      return (
        <Link to="/shop/$slug" params={{ slug }} className={className}>
          {children}
        </Link>
      );
    }
  }

  return (
    <a href={path} className={className}>
      {children}
    </a>
  );
}
