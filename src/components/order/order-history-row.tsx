import { useState } from "react";
import { ChevronDown, Loader2, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatDate, formatPrice } from "@/lib/format";
import { useT } from "@/i18n";
import type { OrderItemDto, OrderSummaryDto } from "@/types/api/orders";

export function OrderHistoryRow({
  order,
  busy,
  onLoadToPad,
  onLoadItems,
}: {
  order: OrderSummaryDto;
  busy: boolean;
  onLoadToPad: (orderId: string) => void;
  onLoadItems: (orderId: string) => Promise<OrderItemDto[] | null>;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<OrderItemDto[] | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next || items !== null || loadingItems) return;
    setLoadingItems(true);
    setFailed(false);
    try {
      const loaded = await onLoadItems(order.id);
      setItems(loaded ?? []);
    } catch {
      setFailed(true);
      setItems(null);
    } finally {
      setLoadingItems(false);
    }
  }

  return (
    <div className="p-4">
      <div>
        <button
          type="button"
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-md px-1 text-left hover:bg-muted/60"
          aria-expanded={open}
          onClick={() => void toggle()}
        >
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="block font-mono text-sm font-medium">
              {order.orderNumber}
            </span>
            <span className="block text-xs text-muted-foreground">
              {formatDate(order.createdAt)}
            </span>
          </span>
        </button>
        <div className="mt-1 flex items-center gap-3 pl-7">
          <span className="min-w-0 text-sm font-medium tabular-nums">
            {formatPrice(order.grandTotal)}
          </span>
          <Button
            type="button"
            size="sm"
            className="ml-auto h-11 min-h-11 w-auto shrink-0 px-3 bg-accent text-accent-foreground transition-transform duration-150 hover:bg-accent/90 active:scale-[0.98] sm:h-9 sm:min-h-9"
            disabled={busy}
            onClick={() => onLoadToPad(order.id)}
          >
            {busy ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
            )}
            {t("order.loadToPad")}
          </Button>
        </div>
      </div>
      {open ? (
        <div className="mt-3 rounded-md bg-muted/40 px-3 py-2">
          {loadingItems ? (
            <p className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("order.itemsLoading")}
            </p>
          ) : failed ? (
            <p className="py-2 text-sm text-destructive">{t("order.itemsFailed")}</p>
          ) : items && items.length > 0 ? (
            <ul className="divide-y divide-border/70">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{item.productName}</span>
                    {item.sku ? (
                      <span className="block truncate font-mono text-xs text-muted-foreground">
                        {item.sku}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block">×{item.qty}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatPrice(item.lineTotal)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-2 text-sm text-muted-foreground">{t("order.itemsEmpty")}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
