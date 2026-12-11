import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { PageLoading } from "@/components/loading";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ListEmptyState,
  ListErrorState,
} from "@/components/ui/list-query-state";
import { Price } from "@/components/ui/price";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { fetchMyOrders, reorderFromOrder } from "@/lib/api.functions";
import { getOrCreateCartSessionId } from "@/lib/cart-session";
import { serializeItemIds, summaryItemIds } from "@/lib/cart-selection";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";
import { formatDate } from "@/lib/format";
import { useT } from "@/i18n";
import type { OrderStatus, OrderSummaryDto } from "@/types/api/orders";
import { toast } from "sonner";

export const Route = createFileRoute("/account/orders")({
  component: AccountOrdersPage,
});

const statusLabels: Record<string, string> = {
  pending_payment: "ที่ต้องชำระ",
  awaiting_payment_verification: "รอตรวจสลิป",
  paid: "กำลังเตรียมสินค้า",
  confirmed: "เตรียมจัดส่ง",
  shipped: "กำลังจัดส่ง",
  completed: "สำเร็จแล้ว",
  cancelled: "ยกเลิกแล้ว",
};

type ShopOrderTab = "all" | "to_pay" | "to_ship" | "to_receive" | "completed" | "cancelled";

const ORDER_TABS: Array<{ id: ShopOrderTab; label: string; statuses: OrderStatus[] | null }> = [
  { id: "all", label: "ทั้งหมด", statuses: null },
  { id: "to_pay", label: "ที่ต้องชำระ", statuses: ["pending_payment", "awaiting_payment_verification"] },
  { id: "to_ship", label: "ที่ต้องจัดส่ง", statuses: ["paid", "confirmed"] },
  { id: "to_receive", label: "ที่ต้องได้รับ", statuses: ["shipped"] },
  { id: "completed", label: "สำเร็จแล้ว", statuses: ["completed"] },
  { id: "cancelled", label: "ยกเลิก", statuses: ["cancelled"] },
];

function AccountOrdersPage() {
  const { t } = useT();
  const { session, loading: authLoading } = useAuth();
  const { refresh } = useCart();
  const navigate = useNavigate();
  const authOpts = useAuthServerFnOptions(session);
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reordering, setReordering] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState<ShopOrderTab>("all");

  const tabCounts = useMemo(() => {
    const map: Record<ShopOrderTab, number> = {
      all: orders.length,
      to_pay: 0,
      to_ship: 0,
      to_receive: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      for (const tab of ORDER_TABS) {
        if (tab.statuses?.includes(o.status)) map[tab.id]++;
      }
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const tab = ORDER_TABS.find((item) => item.id === activeTab);
    if (!tab?.statuses) return orders;
    return orders.filter((o) => tab.statuses!.includes(o.status));
  }, [orders, activeTab]);

  async function handleReorder(orderId: string) {
    setReordering(orderId);
    try {
      const reordered = await reorderFromOrder({
        data: { orderId, sessionId: getOrCreateCartSessionId() },
        ...authOpts,
      });
      await refresh();
      const ids = summaryItemIds(reordered.cart.items, { skus: reordered.skus });
      if (!ids.length) {
        toast.error("ออเดอร์นี้ไม่มีสินค้าที่สั่งซ้ำได้");
        return;
      }
      toast.success("เพิ่มรายการลงตะกร้าแล้ว");
      void navigate({
        to: "/cart/summary",
        search: { items: serializeItemIds(ids) },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ไม่สำเร็จ");
    } finally {
      setReordering(null);
    }
  }

  useEffect(() => {
    if (authLoading || !session?.access_token) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetchMyOrders(authOpts)
      .then((data) => {
        if (!cancelled) setOrders(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "โหลดไม่สำเร็จ");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, authOpts, session?.access_token, reloadKey]);

  return (
    <div>
      <PageHeader
        title={t("account.orders")}
        description="ประวัติคำสั่งซื้อของคุณ"
      />
      {authLoading || loading || !session?.access_token ? (
        <PageLoading variant="list" />
      ) : error ? (
        <ListErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : orders.length === 0 ? (
        <ListEmptyState
          message="ยังไม่มีคำสั่งซื้อ"
          action={
            <Button asChild>
              <Link to="/products">เริ่มช้อปเลย</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Shopee-style horizontal status tabs */}
          <div className="-mx-1 flex gap-1 overflow-x-auto border-b px-1">
            {ORDER_TABS.map((tab) => {
              const active = activeTab === tab.id;
              const count = tabCounts[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative shrink-0 whitespace-nowrap px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                  {count > 0 && tab.id !== "all" ? (
                    <span className="ml-1.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {filteredOrders.length === 0 ? (
            <ListEmptyState message="ไม่มีคำสั่งซื้อในสถานะนี้" />
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <Card key={order.id} className="overflow-hidden">
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                    <div>
                      <Link
                        to="/account/orders/$orderId"
                        params={{ orderId: order.id }}
                        className="font-mono font-semibold hover:text-primary"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge variant="secondary">
                        {statusLabels[order.status] ?? order.status}
                      </Badge>
                      <p className="font-bold text-accent">
                        <Price amount={order.grandTotal} />
                      </p>
                      <Button
                        size="sm"
                        variant={
                          order.status === "pending_payment" ? "default" : "outline"
                        }
                        asChild
                      >
                        <Link
                          to="/account/orders/$orderId"
                          params={{ orderId: order.id }}
                        >
                          {order.status === "pending_payment"
                            ? "ชำระเงิน / แนบสลิป"
                            : "ติดตามออเดอร์"}
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={reordering === order.id}
                        onClick={() => void handleReorder(order.id)}
                      >
                        {reordering === order.id ? "กำลังเพิ่ม..." : "ซื้ออีกครั้ง"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
