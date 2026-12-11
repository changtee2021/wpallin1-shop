import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronDown,
  Minus,
  PackageCheck,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  CartItemOptionChip,
  CartItemOptionsSheet,
} from "@/components/cart/cart-item-options-sheet";
import { PageLoading } from "@/components/loading";
import { RecentlyViewedSection } from "@/components/storefront/recently-viewed-section";
import { useCart } from "@/hooks/use-cart";
import {
  calcSelectedQty,
  calcSelectedSubtotal,
  filterCartItems,
  loadStoredSelection,
  saveStoredSelection,
  serializeItemIds,
} from "@/lib/cart-selection";
import { formatPrice } from "@/lib/format";
import { useT } from "@/i18n";
import type { CartItemDto } from "@/types/api/cart";

export const Route = createFileRoute("/_store/cart/")({
  head: () => ({
    meta: [
      { title: "ตะกร้า | WP ALL Shop" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { t } = useT();
  const navigate = useNavigate();
  const { cart, loading, updateQty, removeItem, updateItemOptions } = useCart();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingItem, setEditingItem] = useState<CartItemDto | null>(null);

  useEffect(() => {
    if (!cart.items.length) {
      setSelectedIds([]);
      saveStoredSelection([]);
      return;
    }
    const stored = loadStoredSelection();
    const validStored = stored.filter((id) =>
      cart.items.some((item) => item.id === id),
    );
    setSelectedIds(
      validStored.length ? validStored : cart.items.map((item) => item.id),
    );
  }, [cart.items]);

  const selectedItems = useMemo(
    () => filterCartItems(cart.items, selectedIds),
    [cart.items, selectedIds],
  );
  const selectedSubtotal = calcSelectedSubtotal(selectedItems);
  const selectedQty = calcSelectedQty(selectedItems);
  const allSelected =
    cart.items.length > 0 && selectedIds.length === cart.items.length;
  const someSelected =
    selectedIds.length > 0 && selectedIds.length < cart.items.length;
  const cartProductIds = useMemo(
    () => cart.items.map((item) => item.productId).filter(Boolean) as string[],
    [cart.items],
  );

  function updateSelection(next: string[]) {
    setSelectedIds(next);
    saveStoredSelection(next);
  }

  function toggleItem(itemId: string, checked: boolean) {
    updateSelection(
      checked
        ? [...new Set([...selectedIds, itemId])]
        : selectedIds.filter((id) => id !== itemId),
    );
  }

  function toggleAll(checked: boolean) {
    updateSelection(checked ? cart.items.map((item) => item.id) : []);
  }

  function handleOrder() {
    if (!selectedIds.length) {
      toast.error("กรุณาเลือกสินค้าที่ต้องการสั่ง");
      return;
    }
    void navigate({
      to: "/cart/summary",
      search: { items: serializeItemIds(selectedIds) },
    });
  }

  if (loading) {
    return <PageLoading variant="cart" />;
  }

  if (!cart.items.length) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold">{t("nav.cart")}</h1>
        <Card className="border-dashed shadow-sm">
          <CardContent className="flex flex-col items-center gap-4 p-12 text-center">
            <div className="rounded-full bg-primary/10 p-4 text-primary">
              <ShoppingCart className="size-8" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">ตะกร้ายังว่างอยู่</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                เลือกสินค้าเข้าตะกร้า แล้วกลับมาเลือกรายการที่ต้องการสั่ง
              </p>
            </div>
            <Button asChild className="bg-primary" size="lg">
              <Link to="/products">
                {t("nav.shop")}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-28 sm:px-6">
      <div className="mb-5">
        <h1 className="text-2xl font-bold">{t("nav.cart")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          เลือกสินค้าที่ต้องการสั่ง แล้วกดสั่งสินค้าเพื่อไปหน้าสรุปยอด
        </p>
      </div>

      {/* Desktop table header (Shopee style) */}
      <div className="mb-3 hidden grid-cols-[minmax(0,1fr)_120px_132px_120px_72px] items-center gap-4 rounded-xl border bg-background px-5 py-3.5 text-sm text-muted-foreground shadow-xs md:grid">
        <div className="flex items-center gap-3">
          <Checkbox
            id="select-all-desktop"
            checked={allSelected ? true : someSelected ? "indeterminate" : false}
            onCheckedChange={(checked) => toggleAll(checked === true)}
            aria-label="เลือกทั้งหมด"
          />
          <label
            htmlFor="select-all-desktop"
            className="cursor-pointer font-medium text-foreground"
          >
            สินค้า ({cart.items.length})
          </label>
        </div>
        <span className="text-center">ราคาต่อชิ้น</span>
        <span className="text-center">จำนวน</span>
        <span className="text-center">ราคารวม</span>
        <span className="text-center">ลบ</span>
      </div>

      {/* Mobile select-all bar */}
      <div className="mb-3 flex items-center gap-3 rounded-xl border bg-background px-4 py-3 shadow-xs md:hidden">
        <Checkbox
          id="select-all"
          checked={allSelected ? true : someSelected ? "indeterminate" : false}
          onCheckedChange={(checked) => toggleAll(checked === true)}
          aria-label="เลือกทั้งหมด"
        />
        <label
          htmlFor="select-all"
          className="cursor-pointer text-sm font-medium"
        >
          เลือกทั้งหมด ({cart.items.length})
        </label>
      </div>

      {/* Cart item rows */}
      <div className="divide-y rounded-xl border bg-background shadow-xs">
        {cart.items.map((item) => {
          const checked = selectedIds.includes(item.id);
          const productLink = item.slug ? (
            <Link
              to="/shop/$slug"
              params={{ slug: item.slug }}
              className="line-clamp-2 text-sm font-medium text-foreground hover:text-primary"
            >
              {item.productName}
            </Link>
          ) : (
            <p className="line-clamp-2 text-sm font-medium text-foreground">
              {item.productName}
            </p>
          );

          const thumbnail = (
            <div className="size-20 shrink-0 overflow-hidden rounded-lg border bg-muted/40">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.productName}
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-muted-foreground">
                  <PackageCheck className="size-6" />
                </div>
              )}
            </div>
          );

          return (
            <div
              key={item.id}
              className={`px-4 py-4 transition-opacity md:px-5 md:py-5 ${checked ? "" : "opacity-75"}`}
            >
              {/* Desktop row */}
              <div className="hidden grid-cols-[minmax(0,1fr)_120px_132px_120px_72px] items-center gap-4 md:grid">
                {/* Col 1: Checkbox + Image + Name + Option selector */}
                <div className="flex min-w-0 items-center gap-3.5">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      toggleItem(item.id, value === true)
                    }
                    aria-label={`เลือก ${item.productName}`}
                  />
                  {item.slug ? (
                    <Link
                      to="/shop/$slug"
                      params={{ slug: item.slug }}
                      className="shrink-0"
                    >
                      {thumbnail}
                    </Link>
                  ) : (
                    thumbnail
                  )}
                  <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] items-center gap-4">
                    <div className="min-w-0">
                      {productLink}
                      {item.sku ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          SKU: {item.sku}
                        </p>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      {item.optionsEditable ? (
                        <button
                          type="button"
                          onClick={() => setEditingItem(item)}
                          className="group inline-flex max-w-full flex-col items-start rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/60"
                        >
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground">
                            ตัวเลือกสินค้า:
                            <ChevronDown className="size-3.5" aria-hidden />
                          </span>
                          <span className="mt-0.5 line-clamp-2 text-xs text-foreground/80">
                            {item.optionSummary ?? "เลือกตัวเลือก"}
                          </span>
                        </button>
                      ) : item.optionSummary ? (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {item.optionSummary}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Col 2: Unit price */}
                <p className="text-center text-sm tabular-nums text-foreground">
                  {formatPrice(item.unitPrice)}
                </p>

                {/* Col 3: Qty stepper */}
                <div className="flex justify-center">
                  <div className="inline-flex items-center overflow-hidden rounded-md border bg-background">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-none border-r"
                      aria-label="ลดจำนวน"
                      onClick={() =>
                        void updateQty(item.id, Math.max(0, item.qty - 1))
                      }
                    >
                      <Minus className="size-3.5" />
                    </Button>
                    <span className="w-11 text-center text-sm font-medium tabular-nums">
                      {item.qty}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-none border-l"
                      aria-label="เพิ่มจำนวน"
                      onClick={() => void updateQty(item.id, item.qty + 1)}
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Col 4: Line total */}
                <p className="text-center text-sm font-semibold tabular-nums text-accent">
                  {formatPrice(item.lineTotal)}
                </p>

                {/* Col 5: Action */}
                <div className="flex justify-center">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 text-muted-foreground hover:text-destructive"
                    aria-label="ลบสินค้า"
                    onClick={() => void removeItem(item.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>

              {/* Mobile row */}
              <div className="flex gap-3 md:hidden">
                <div className="flex shrink-0 items-start pt-1">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      toggleItem(item.id, value === true)
                    }
                    aria-label={`เลือก ${item.productName}`}
                  />
                </div>
                {item.slug ? (
                  <Link
                    to="/shop/$slug"
                    params={{ slug: item.slug }}
                    className="shrink-0"
                  >
                    {thumbnail}
                  </Link>
                ) : (
                  thumbnail
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {productLink}
                      {item.sku ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          SKU: {item.sku}
                        </p>
                      ) : null}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="-mt-1 -mr-2 size-8 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label="ลบสินค้า"
                      onClick={() => void removeItem(item.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  {item.optionSummary || item.optionsEditable ? (
                    <CartItemOptionChip
                      item={item}
                      onEdit={() => setEditingItem(item)}
                    />
                  ) : null}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold tabular-nums text-accent">
                      {formatPrice(item.lineTotal)}
                    </p>
                    <div className="inline-flex items-center overflow-hidden rounded-md border bg-background">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-none border-r"
                        aria-label="ลดจำนวน"
                        onClick={() =>
                          void updateQty(item.id, Math.max(0, item.qty - 1))
                        }
                      >
                        <Minus className="size-3.5" />
                      </Button>
                      <span className="w-9 text-center text-sm font-medium tabular-nums">
                        {item.qty}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-none border-l"
                        aria-label="เพิ่มจำนวน"
                        onClick={() => void updateQty(item.id, item.qty + 1)}
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <RecentlyViewedSection
        title="สินค้าที่คุณเคยดู"
        excludeProductIds={cartProductIds}
        showCompare={false}
        className="mt-10 border-t pt-8"
      />

      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 border-t bg-background/95 px-4 py-3 shadow-lg backdrop-blur lg:bottom-0">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox
                checked={
                  allSelected ? true : someSelected ? "indeterminate" : false
                }
                onCheckedChange={(checked) => toggleAll(checked === true)}
                aria-label="เลือกทั้งหมด"
              />
              <span className="hidden sm:inline">
                เลือกทั้งหมด ({cart.items.length})
              </span>
              <span className="sm:hidden">ทั้งหมด</span>
            </label>
            <button
              type="button"
              disabled={!selectedIds.length}
              onClick={() => {
                void Promise.all(selectedIds.map((id) => removeItem(id))).then(
                  () => toast.success("ลบสินค้าที่เลือกแล้ว"),
                );
              }}
              className="hidden text-sm text-muted-foreground transition-colors hover:text-destructive disabled:pointer-events-none disabled:opacity-40 sm:inline"
            >
              ลบ
            </button>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-end sm:flex-row sm:items-baseline sm:gap-2">
              <span className="text-xs text-muted-foreground sm:text-sm sm:text-foreground">
                รวม ({selectedQty} สินค้า):
              </span>
              <span className="text-lg font-bold tabular-nums text-accent sm:text-2xl">
                {formatPrice(selectedSubtotal)}
              </span>
            </div>
            <Button
              className="min-w-28 shrink-0 bg-accent px-6 hover:bg-accent/90 sm:min-w-44"
              size="lg"
              disabled={!selectedIds.length}
              onClick={handleOrder}
            >
              สั่งสินค้า
            </Button>
          </div>
        </div>
      </div>

      <CartItemOptionsSheet
        item={editingItem}
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
        onSave={updateItemOptions}
      />
    </div>
  );
}
