import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { OrderPad } from "@/components/order/order-pad";
import { InstallAppPrompt } from "@/components/pwa/install-app-prompt";
import { StorePage } from "@/components/layout/store-page";
import { useAuth } from "@/hooks/use-auth";
import { fetchMyOrders } from "@/lib/api.functions";
import { orderLinesFromSearch, orderSearchSchema } from "@/lib/order-share";
import { requireCommerce } from "@/lib/commerce-guard";
import { noIndexHead } from "@/lib/seo";
import { authServerFnOptions } from "@/lib/server-fn-auth";
import { useT } from "@/i18n";
import type { OrderSummaryDto } from "@/types/api/orders";

const RECENT_ORDER_LIMIT = 5;

export const Route = createFileRoute("/_store/order")({
  validateSearch: (search) => orderSearchSchema.parse(search),
  beforeLoad: requireCommerce,
  head: noIndexHead,
  component: OrderPage,
});

function OrderPage() {
  const { t } = useT();
  const search = Route.useSearch();
  const { session, loading: authLoading } = useAuth();
  const initialLines = orderLinesFromSearch(search);
  const [recentOrders, setRecentOrders] = useState<OrderSummaryDto[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (authLoading || !session?.access_token) {
      setRecentOrders([]);
      return;
    }
    let cancelled = false;
    setOrdersLoading(true);
    void fetchMyOrders(authServerFnOptions(session))
      .then((data) => {
        if (!cancelled) setRecentOrders(data.slice(0, RECENT_ORDER_LIMIT));
      })
      .catch(() => {
        if (!cancelled) setRecentOrders([]);
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, session?.access_token]);

  return (
    <StorePage width="medium" className="space-y-6 sm:space-y-8">
      <InstallAppPrompt />
      <section className="overflow-hidden rounded-[1.75rem] bg-primary-deep text-white">
        <div className="grid md:grid-cols-5">
          <div className="px-6 py-7 sm:px-8 sm:py-9 md:col-span-3">
            <p className="text-[11px] font-medium tracking-[0.22em] text-white/70 uppercase">
              WP ALL
            </p>
            <h1 className="font-display mt-2 text-4xl leading-none font-medium sm:text-5xl">
              {t("order.title")}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
              {t("order.description")}
            </p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/70">
              สั่งจากมือถือหรือคอมพิวเตอร์ได้ ออเดอร์ไปเปิดดีลในหลังบ้าน และระบุว่าสั่งจากหน้าบ้านเว็บ WP
            </p>
          </div>
          <div className="relative min-h-44 md:col-span-2 md:min-h-full">
            <img
              src="/home/hero-living-curtains.png"
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          </div>
        </div>
      </section>
      <OrderPad
        initialLines={initialLines}
        recentOrders={recentOrders}
        ordersLoading={ordersLoading}
      />
    </StorePage>
  );
}
