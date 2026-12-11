import type { CartItemDto } from "@/types/api/cart";

const STORAGE_KEY = "wpall_cart_selected";

export function parseItemIds(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export function serializeItemIds(ids: string[]): string {
  return ids.join(",");
}

/** Cart rows that match the SKUs or products just added, so summary opens those lines. */
export function cartItemIdsMatching(
  items: Array<{
    id: string;
    sku?: string | null;
    productId?: string | null;
  }>,
  wanted: {
    skus?: Array<string | null | undefined>;
    productIds?: Array<string | null | undefined>;
  },
): string[] {
  const skus = new Set(
    (wanted.skus ?? [])
      .map((sku) => sku?.trim().toLowerCase())
      .filter((sku): sku is string => Boolean(sku)),
  );
  const productIds = new Set(
    (wanted.productIds ?? []).filter((id): id is string => Boolean(id)),
  );
  return items
    .filter((item) => {
      const sku = item.sku?.trim().toLowerCase();
      if (sku && skus.has(sku)) return true;
      return Boolean(item.productId && productIds.has(item.productId));
    })
    .map((item) => item.id);
}

/** Prefer the matched rows. If SKUs are missing on the cart, keep every current row. */
export function summaryItemIds(
  items: Array<{
    id: string;
    sku?: string | null;
    productId?: string | null;
  }>,
  wanted: {
    skus?: Array<string | null | undefined>;
    productIds?: Array<string | null | undefined>;
  },
): string[] {
  const matched = cartItemIdsMatching(items, wanted);
  if (matched.length) return matched;
  return items.map((item) => item.id);
}

export function filterCartItems(
  items: CartItemDto[],
  selectedIds: string[],
): CartItemDto[] {
  const set = new Set(selectedIds);
  return items.filter((item) => set.has(item.id));
}

export function calcSelectedSubtotal(items: CartItemDto[]): number {
  return (
    Math.round(items.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100
  );
}

export function calcSelectedQty(items: CartItemDto[]): number {
  return items.reduce((sum, item) => sum + item.qty, 0);
}

export function loadStoredSelection(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredSelection(ids: string[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
}

export function proportionalDiscount(
  cartSubtotal: number,
  cartDiscount: number,
  selectedSubtotal: number,
): number {
  if (cartDiscount <= 0 || cartSubtotal <= 0 || selectedSubtotal <= 0) return 0;
  return (
    Math.round(((cartDiscount * selectedSubtotal) / cartSubtotal) * 100) / 100
  );
}
