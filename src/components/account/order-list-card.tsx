import { Link } from "@tanstack/react-router";

import { OrderProductThumb } from "@/components/account/order-product-thumb";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Price } from "@/components/ui/price";
import { formatDate } from "@/lib/format";
import { orderTrackLabel, resolveOrderTrackIndex } from "@/lib/order-track";
import type { OrderSummaryDto } from "@/types/api/orders";

const statusLabels: Record<string, string> = {
  pending_payment: "ที่ต้องชำระ",
  awaiting_payment_verification: "รอตรวจสลิป",
  paid: "กำลังเตรียมสินค้า",
  confirmed: "เตรียมจัดส่ง",
  shipped: "กำลังจัดส่ง",
  completed: "สำเร็จแล้ว",
  cancelled: "ยกเลิกแล้ว",
};

export function OrderListCard({
  order,
  reordering,
  onReorder,
}: {
  order: OrderSummaryDto;
  reordering: boolean;
  onReorder: (orderId: string) => void;
}) {
  const preview = order.itemsPreview ?? [];
  const extra = Math.max(
    0,
    (order.itemCount ?? preview.length) - preview.length,
  );
  const trackIndex = resolveOrderTrackIndex({
    status: order.status,
    soStatus: order.soNumber ? "approved" : null,
  });
  const trackText =
    order.status === "cancelled"
      ? statusLabels.cancelled
      : orderTrackLabel(trackIndex);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Link
          to="/account/orders/$orderId"
          params={{ orderId: order.id }}
          className="block space-y-3 p-4 transition-colors hover:bg-muted/40"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-sm font-semibold">
                {order.orderNumber}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDate(order.createdAt)}
              </p>
              {order.soNumber ? (
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  SO {order.soNumber}
                </p>
              ) : null}
            </div>
            <Badge variant="secondary">
              {statusLabels[order.status] ?? trackText}
            </Badge>
          </div>

          {preview.length > 0 ? (
            <ul className="space-y-2">
              {preview.map((item, idx) => (
                <li
                  key={`${item.sku ?? item.productName}-${idx}`}
                  className="flex items-start gap-3"
                >
                  <OrderProductThumb
                    imageUrl={item.imageUrl}
                    alt={item.productName}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium">
                      {item.productName}
                    </p>
                    {item.sku ? (
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {item.sku}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">x{item.qty}</p>
                  </div>
                </li>
              ))}
              {extra > 0 ? (
                <li className="text-xs text-muted-foreground">
                  และอีก {extra} รายการ
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              กดเพื่อดูรายการสินค้า
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t pt-3">
            <span className="text-xs text-muted-foreground">{trackText}</span>
            <p className="text-sm font-bold text-accent">
              รวม <Price amount={order.grandTotal} />
            </p>
          </div>
        </Link>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/20 px-4 py-3">
          <Button
            size="sm"
            variant={order.status === "pending_payment" ? "default" : "outline"}
            asChild
          >
            <Link to="/account/orders/$orderId" params={{ orderId: order.id }}>
              {order.status === "pending_payment"
                ? "ชำระเงิน / แนบสลิป"
                : "ดูรายละเอียด"}
            </Link>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={reordering}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onReorder(order.id);
            }}
          >
            {reordering ? "กำลังเพิ่ม..." : "ซื้ออีกครั้ง"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
