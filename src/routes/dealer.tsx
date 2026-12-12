import { createFileRoute, redirect } from "@tanstack/react-router";

import { requireCommerce } from "@/lib/commerce-guard";
import { COMMERCE_ENABLED } from "@/lib/features";

function partnerSectionFromPath(pathname: string) {
  if (pathname.includes("/catalog")) return "catalog";
  if (pathname.includes("/wallet")) return "wallet";
  if (pathname.includes("/quotations")) return "quotes";
  return "overview";
}

export const Route = createFileRoute("/dealer")({
  ssr: !COMMERCE_ENABLED,
  beforeLoad: (ctx) => {
    requireCommerce();
    throw redirect({
      to: "/account",
      search: {
        tab: "partner",
        partner: partnerSectionFromPath(ctx.location.pathname),
      },
    });
  },
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
  }),
  component: function DealerRedirect() {
    return null;
  },
});
