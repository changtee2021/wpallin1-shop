import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";

import { CompareBar } from "@/components/storefront/compare-bar";
import { AppBottomNav } from "@/components/layout/app-bottom-nav";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { ShopFooter } from "@/components/shop/shop-footer";
import { ShopHeader } from "@/components/shop/shop-header";
import { CompareProvider } from "@/hooks/use-compare";
import { COMMERCE_ENABLED, DEALER_ONLY_PURCHASE } from "@/lib/features";
import { isOrderingSite } from "@/lib/shop-site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_store")({
  component: StoreLayout,
});

function StoreLayout() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const shopSite = isOrderingSite(pathname);
  const isDealerRegister = pathname === "/dealer/register";
  const shopChrome = shopSite || DEALER_ONLY_PURCHASE;
  const isFullChat = pathname === "/chat" || pathname.startsWith("/chat/");
  const showShopNav =
    COMMERCE_ENABLED && shopSite && !DEALER_ONLY_PURCHASE && !isDealerRegister;

  return (
    <CompareProvider>
      <div
        className={cn(
          "flex min-h-screen flex-col bg-background",
          isFullChat && "h-dvh overflow-hidden",
          showShopNav &&
            "pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0",
        )}
      >
        <div
          className={cn(
            (isDealerRegister || isFullChat) && "hidden lg:block",
          )}
        >
          {shopChrome ? <ShopHeader /> : <StorefrontHeader />}
        </div>
        <main
          id="main-content"
          className={cn(
            "flex-1",
            isFullChat && "flex min-h-0 flex-col overflow-hidden",
          )}
        >
          <Outlet />
        </main>
        {isFullChat ? null : (
        <div className={cn(isDealerRegister && "hidden lg:block")}>
          {shopChrome ? <ShopFooter /> : <StorefrontFooter />}
        </div>
        )}
        {showShopNav ? (
          <>
            <CompareBar />
            <AppBottomNav />
          </>
        ) : null}
      </div>
    </CompareProvider>
  );
}
