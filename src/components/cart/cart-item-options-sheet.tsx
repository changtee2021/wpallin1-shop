import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { InlineRowsSkeleton } from "@/components/loading";
import { ShopVariantPicker } from "@/components/shop/shop-variant-picker";
import { ProductOptionSelectors } from "@/components/storefront/product-option-selectors";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  defaultSelectedOptions,
  syncDoubleRollFabric,
  type ProductOptionGroupDto,
  type SelectedProductOptions,
} from "@/domain/product-options";
import { fetchCartItemEditorData } from "@/lib/api.functions";
import type { CartItemDto } from "@/types/api/cart";
import type { ProductPublicDto } from "@/types/api/products";

type Props = {
  item: CartItemDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    itemId: string,
    selectedOptions: SelectedProductOptions,
    variantId?: string,
  ) => Promise<void>;
};

export function CartItemOptionsSheet({
  item,
  open,
  onOpenChange,
  onSave,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [product, setProduct] = useState<ProductPublicDto | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroupDto[]>([]);
  const [selectedOptions, setSelectedOptions] =
    useState<SelectedProductOptions>({});

  useEffect(() => {
    if (!open || !item?.productId || !item.optionsEditable) {
      setProduct(null);
      setOptionGroups([]);
      setLoadError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setSelectedVariantId(item.productId);
    setSelectedOptions(item.selectedOptions ?? {});
    setLoading(true);
    setLoadError(null);
    void fetchCartItemEditorData({ data: { productId: item.productId } })
      .then(({ product: loadedProduct, optionGroups: groups }) => {
        if (cancelled) return;
        setProduct(loadedProduct);
        setOptionGroups(groups);
        const current = item.selectedOptions ?? {};
        if (groups.length && !Object.keys(current).length) {
          setSelectedOptions(defaultSelectedOptions(groups));
        } else {
          setSelectedOptions(syncDoubleRollFabric(current));
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setProduct(null);
        setOptionGroups([]);
        const message = err instanceof Error && err.message ? err.message : "โหลดตัวเลือกไม่สำเร็จ";
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, item, attempt]);

  if (!item) return null;

  const hasVariants = (product?.variants?.length ?? 0) > 1;
  const hasAnyOptions = hasVariants || optionGroups.length > 0;
  const selectedVariant =
    product?.variants?.find((v) => v.id === selectedVariantId) ?? null;

  async function handleSave() {
    if (!item) return;
    setSaving(true);
    try {
      await onSave(
        item.id,
        selectedOptions,
        hasVariants ? selectedVariantId : undefined,
      );
      toast.success("อัปเดตตัวเลือกแล้ว");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[90vh] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle>แก้ไขตัวเลือก</SheetTitle>
          <SheetDescription className="line-clamp-2 text-left">
            {selectedVariant?.name ?? item.productName}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 py-2">
          {loading || (open && item.optionsEditable && !product && !loadError) ? (
            <InlineRowsSkeleton rows={4} className="py-4" />
          ) : loadError ? (
            <div className="space-y-3 py-8 text-center">
              <p className="text-sm text-muted-foreground">{loadError}</p>
              <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>
                ลองอีกครั้ง
              </Button>
            </div>
          ) : !hasAnyOptions ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              สินค้านี้ไม่มีตัวเลือกให้แก้ไข
            </p>
          ) : (
            <>
              {hasVariants && product ? (
                <div className="-mt-6">
                  <ShopVariantPicker
                    product={product}
                    selectedId={selectedVariantId}
                    onSelect={(variant) => setSelectedVariantId(variant.id)}
                  />
                </div>
              ) : null}
              {optionGroups.length > 0 ? (
                <ProductOptionSelectors
                  groups={optionGroups}
                  value={selectedOptions}
                  onChange={(next) =>
                    setSelectedOptions(syncDoubleRollFabric(next))
                  }
                />
              ) : null}
            </>
          )}
        </div>

        <SheetFooter className="gap-2 sm:flex-col">
          <Button
            className="w-full bg-accent hover:bg-accent/90"
            size="lg"
            disabled={saving || loading || Boolean(loadError) || !hasAnyOptions}
            onClick={() => void handleSave()}
          >
            {saving ? "กำลังบันทึก..." : "ยืนยันตัวเลือก"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export function CartItemOptionChip({
  item,
  onEdit,
}: {
  item: CartItemDto;
  onEdit: () => void;
}) {
  if (!item.optionSummary && !item.optionsEditable) return null;

  if (!item.optionsEditable) {
    return item.optionSummary ? (
      <div className="mt-2 rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
        {item.optionSummary}
      </div>
    ) : null;
  }

  return (
    <button
      type="button"
      className="mt-2 flex w-full items-center justify-between gap-2 rounded-lg bg-primary/5 px-2.5 py-2 text-left text-xs text-primary transition-colors hover:bg-primary/10"
      onClick={onEdit}
    >
      <span className="min-w-0 flex-1">
        {item.optionSummary ?? "เลือกตัวเลือกสินค้า"}
      </span>
      <span className="inline-flex shrink-0 items-center gap-0.5 font-medium">
        แก้ไข
        <ChevronRight className="size-3.5" />
      </span>
    </button>
  );
}
