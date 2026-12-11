import { Link } from "@tanstack/react-router";
import { History, ImageIcon, Loader2, LogIn, Star } from "lucide-react";
import { useState } from "react";

import { OrderHistoryRow } from "@/components/order/order-history-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/i18n";
import type { OrderItemDto, OrderSummaryDto } from "@/types/api/orders";

type FrequentSku = {
  sku: string;
  productName: string;
  lastQty: number;
  orderCount: number;
  imageUrl: string | null;
};

type OrderShortcutsPanelProps = {
  loggedIn: boolean;
  orders: OrderSummaryDto[];
  ordersLoading: boolean;
  frequentSkus: FrequentSku[];
  frequentLoading: boolean;
  loadingOrderId: string | null;
  resolving: boolean;
  onLoadToPad: (orderId: string) => void;
  onLoadItems: (orderId: string) => Promise<OrderItemDto[] | null>;
  onFrequentClick: (sku: string, qty: number) => void;
};

function FrequentThumb({ imageUrl }: { imageUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !failed;

  return (
    <span className="size-11 shrink-0 overflow-hidden rounded-md bg-muted">
      {showImage ? (
        <img
          src={imageUrl ?? ""}
          alt=""
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className="flex size-full items-center justify-center text-muted-foreground"
          aria-hidden="true"
        >
          <ImageIcon className="size-4" />
        </span>
      )}
    </span>
  );
}

function LoginPrompt({ message }: { message: string }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-muted/30 px-4 py-8 text-center">
      <LogIn className="size-8 text-muted-foreground/70" />
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" className="min-h-11 w-full sm:w-auto" asChild>
        <Link to="/login">{t("nav.login")}</Link>
      </Button>
    </div>
  );
}

export function OrderShortcutsPanel({
  loggedIn,
  orders,
  ordersLoading,
  frequentSkus,
  frequentLoading,
  loadingOrderId,
  resolving,
  onLoadToPad,
  onLoadItems,
  onFrequentClick,
}: OrderShortcutsPanelProps) {
  const { t } = useT();

  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <Tabs defaultValue="history" className="w-full">
          <TabsList className="mb-4 grid h-auto w-full grid-cols-2">
            <TabsTrigger value="history" className="min-h-11 gap-1.5">
              <History className="size-3.5" aria-hidden="true" />
              {t("order.tabHistory")}
            </TabsTrigger>
            <TabsTrigger value="frequent" className="min-h-11 gap-1.5">
              <Star className="size-3.5" aria-hidden="true" />
              {t("order.tabFrequent")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="mt-0">
            {!loggedIn ? (
              <LoginPrompt message={t("order.loginForHistory")} />
            ) : ordersLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                {t("order.historyLoading")}
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-8 text-center">
                <History className="mx-auto mb-2 size-7 text-muted-foreground/60" />
                <p className="text-sm text-muted-foreground">
                  {t("order.historyEmpty")}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <Link
                    to="/account/orders"
                    className="text-xs text-primary underline-offset-4 hover:underline"
                  >
                    {t("order.historyViewAll")}
                  </Link>
                </div>
                <div className="divide-y rounded-lg border">
                  {orders.map((order) => (
                    <OrderHistoryRow
                      key={order.id}
                      order={order}
                      busy={loadingOrderId === order.id}
                      onLoadToPad={onLoadToPad}
                      onLoadItems={onLoadItems}
                    />
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="frequent" className="mt-0">
            {!loggedIn ? (
              <LoginPrompt message={t("order.loginForFrequent")} />
            ) : frequentLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                {t("order.frequentLoading")}
              </div>
            ) : frequentSkus.length === 0 ? (
              <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-8 text-center">
                <Star className="mx-auto mb-2 size-7 text-muted-foreground/60" />
                <p className="text-sm text-muted-foreground">
                  {t("order.frequentEmpty")}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {frequentSkus.map((item) => (
                  <Button
                    key={item.sku}
                    type="button"
                    variant="secondary"
                    className="h-auto min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-transform duration-150 active:scale-[0.98]"
                    disabled={resolving}
                    onClick={() => onFrequentClick(item.sku, item.lastQty)}
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-3">
                      <FrequentThumb imageUrl={item.imageUrl} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {item.productName}
                        </span>
                        <span className="block truncate font-mono text-xs font-normal text-muted-foreground">
                          {item.sku}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-xs font-normal text-muted-foreground tabular-nums">
                      ×{item.lastQty}
                      <span className="block">{item.orderCount} ครั้ง</span>
                    </span>
                  </Button>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
