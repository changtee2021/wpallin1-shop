import type { SupabaseClient } from "@supabase/supabase-js";

import { validateCartQty } from "@/domain/cart";
import {
  buildOptionSnapshot,
  optionsSnapshotKey,
  syncDoubleRollFabric,
  type SelectedProductOptions,
  validateSelectedOptions,
} from "@/domain/product-options";
import { calcCartSubtotal, calcLineTotal } from "@/domain/pricing";
import { COMMERCE_ENABLED } from "@/lib/features";
import { getProductById } from "@/services/catalog.service";
import { needsWscSizeQuote } from "@/services/wsc-custom-quote.service";
import { ensureShopProduct, masterCartImages } from "@/services/master-catalog.service";
import { listProductOptionGroups } from "@/services/product-options.service";
import {
  getProductPricingRow,
  resolveProductUnitPrice,
} from "@/services/pricing-resolver";
import type { CartDto, CartItemDto } from "@/types/api/cart";

type CartContext = {
  userId?: string | null;
  sessionId?: string | null;
};

async function resolveCart(supabase: SupabaseClient, ctx: CartContext) {
  if (ctx.userId) {
    const { data, error } = await supabase
      .from("carts")
      .select("id, subtotal, discount")
      .eq("user_id", ctx.userId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data;
    const { data: created, error: insertError } = await supabase
      .from("carts")
      .insert({ user_id: ctx.userId })
      .select("id, subtotal, discount")
      .single();
    if (insertError) throw new Error(insertError.message);
    return created;
  }

  if (!ctx.sessionId) throw new Error("Missing cart session");

  const { data, error } = await supabase
    .from("carts")
    .select("id, subtotal, discount")
    .eq("session_id", ctx.sessionId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);

  if (data) return data;

  const { data: created, error: insertError } = await supabase
    .from("carts")
    .insert({ session_id: ctx.sessionId })
    .select("id, subtotal, discount")
    .single();
  if (insertError) throw new Error(insertError.message);
  return created;
}

async function mapCartItems(
  supabase: SupabaseClient,
  cartId: string,
): Promise<CartItemDto[]> {
  const { data, error } = await supabase
    .from("cart_items")
    .select(
      "id, product_id, product_name, sku, qty, unit_price, line_total, config_snapshot, configuration_id",
    )
    .eq("cart_id", cartId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);

  const uniqueProductIds = [
    ...new Set(
      (data ?? [])
        .map((row) => row.product_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const productsWithOptions = new Set<string>();
  const productPublicMap = new Map<
    string,
    { slug: string | null; image_url: string | null }
  >();
  const productDetailMap = new Map<
    string,
    Awaited<ReturnType<typeof getProductById>>
  >();

  let masterImages = new Map<string, string>();
  if (uniqueProductIds.length) {
    const [imagesResult, publicResult, optionsResult, details] =
      await Promise.all([
        masterCartImages(uniqueProductIds).catch(() => new Map<string, string>()),
        supabase
          .from("products_public")
          .select("id, slug, image_url")
          .in("id", uniqueProductIds),
        supabase
          .from("product_options")
          .select("product_id")
          .in("product_id", uniqueProductIds),
        Promise.all(
          uniqueProductIds.map(async (pid) => [
            pid,
            await getProductById(supabase, pid).catch(() => null),
          ] as const),
        ),
      ]);

    masterImages = imagesResult;
    for (const row of publicResult.data ?? []) {
      productPublicMap.set(row.id, {
        slug: row.slug ?? null,
        image_url: row.image_url ?? null,
      });
    }
    if (optionsResult.error) throw new Error(optionsResult.error.message);
    for (const option of optionsResult.data ?? []) {
      if (option.product_id) productsWithOptions.add(option.product_id);
    }
    for (const [pid, detail] of details) {
      if (detail) {
        productDetailMap.set(pid, detail);
        if ((detail.variants?.length ?? 0) > 1 || detail.optionGroups.length > 0) {
          productsWithOptions.add(pid);
        }
      }
    }
  }

  const items: CartItemDto[] = [];
  for (const row of data ?? []) {
    const publicRow = row.product_id
      ? productPublicMap.get(row.product_id)
      : undefined;
    const detail = row.product_id ? productDetailMap.get(row.product_id) : null;
    const imageUrl =
      publicRow?.image_url ??
      (row.product_id ? masterImages.get(row.product_id) : undefined) ??
      detail?.imageUrl ??
      null;
    const slug = detail?.slug ?? publicRow?.slug ?? null;

    const snapshot = (row.config_snapshot ?? {}) as {
      options?: SelectedProductOptions;
      optionLabels?: Record<string, string>;
      groupLabels?: Record<string, string>;
    };
    const selectedOptions = snapshot.options ?? {};
    const currentVariant = detail?.variants?.find((v) => v.id === row.product_id);
    const variantSummaryParts: string[] = [];
    if (currentVariant?.size) variantSummaryParts.push(`ขนาด: ${currentVariant.size}`);
    if (currentVariant?.color) variantSummaryParts.push(`สี: ${currentVariant.color}`);
    const variantSummary = variantSummaryParts.length
      ? variantSummaryParts.join(" · ")
      : null;

    const optionSummary =
      snapshot.optionLabels && Object.keys(snapshot.optionLabels).length
        ? Object.entries(snapshot.optionLabels)
            .map(([groupKey, label]) => {
              const groupLabel = snapshot.groupLabels?.[groupKey] ?? groupKey;
              return `${groupLabel}: ${label}`;
            })
            .join(" · ")
        : variantSummary;

    items.push({
      id: row.id,
      productId: row.product_id,
      productName: row.product_name,
      sku: row.sku,
      qty: Number(row.qty),
      unitPrice: Number(row.unit_price),
      lineTotal: Number(row.line_total),
      imageUrl,
      slug,
      optionSummary,
      selectedOptions,
      optionsEditable: Boolean(
        row.product_id &&
          !row.configuration_id &&
          productsWithOptions.has(row.product_id),
      ),
    });
  }
  return items;
}

export async function resolveCartForContext(
  supabase: SupabaseClient,
  ctx: CartContext,
) {
  return resolveCart(supabase, ctx);
}

export async function recalcCartTotals(
  supabase: SupabaseClient,
  cartId: string,
) {
  const { data, error } = await supabase
    .from("cart_items")
    .select("qty, unit_price")
    .eq("cart_id", cartId);
  if (error) throw new Error(error.message);
  const subtotal = calcCartSubtotal(
    (data ?? []).map((i) => ({
      qty: Number(i.qty),
      unitPrice: Number(i.unit_price),
    })),
  );
  await supabase
    .from("carts")
    .update({ subtotal, updated_at: new Date().toISOString() })
    .eq("id", cartId);
  return subtotal;
}

async function finalizeCartMutation(
  supabase: SupabaseClient,
  cart: { id: string; discount: number | string },
): Promise<CartDto> {
  const items = await mapCartItems(supabase, cart.id);
  const subtotal = calcCartSubtotal(
    items.map((i) => ({ qty: i.qty, unitPrice: i.unitPrice })),
  );
  await supabase
    .from("carts")
    .update({ subtotal, updated_at: new Date().toISOString() })
    .eq("id", cart.id);
  return {
    id: cart.id,
    items,
    subtotal,
    discount: Number(cart.discount),
    itemCount: items.reduce((n, i) => n + i.qty, 0),
  };
}

async function refreshCartTierPrices(
  supabase: SupabaseClient,
  cartId: string,
  userId: string,
) {
  const { data: rows } = await supabase
    .from("cart_items")
    .select("id, product_id, configuration_id, qty, config_snapshot")
    .eq("cart_id", cartId);

  for (const row of rows ?? []) {
    const snap = row.config_snapshot as {
      options?: { width_mm?: string; order_width_cm?: string };
      wsc?: unknown;
    } | null;
    const sized = snap?.options?.width_mm || snap?.options?.order_width_cm || snap?.wsc;
    if (!row.product_id || row.configuration_id || sized) continue;
    const unitPrice = await resolveProductUnitPrice(
      supabase,
      userId,
      row.product_id,
      Number(row.qty),
    );
    const lineTotal = calcLineTotal(Number(row.qty), unitPrice);
    await supabase
      .from("cart_items")
      .update({ unit_price: unitPrice, line_total: lineTotal })
      .eq("id", row.id);
  }
}

export async function getCart(
  supabase: SupabaseClient,
  ctx: CartContext,
): Promise<CartDto> {
  const cart = await resolveCart(supabase, ctx);
  if (ctx.userId) {
    await refreshCartTierPrices(supabase, cart.id, ctx.userId);
  }
  const items = await mapCartItems(supabase, cart.id);
  const subtotal = calcCartSubtotal(
    items.map((i) => ({ qty: i.qty, unitPrice: i.unitPrice })),
  );
  return {
    id: cart.id,
    items,
    subtotal,
    discount: Number(cart.discount),
    itemCount: items.reduce((n, i) => n + i.qty, 0),
  };
}

export async function addToCart(
  supabase: SupabaseClient,
  ctx: CartContext,
  productId: string,
  qty = 1,
  selectedOptions: SelectedProductOptions = {},
): Promise<CartDto> {
  if (!COMMERCE_ENABLED)
    throw new Error("ระบบสั่งซื้อออนไลน์ยังไม่เปิดให้บริการ");
  const product = await getProductById(supabase, productId);
  if (!product) throw new Error("ไม่พบสินค้า");
  const [optionGroups, pricing, cart] = await Promise.all([
    product.optionGroups.length
      ? Promise.resolve(product.optionGroups)
      : listProductOptionGroups(supabase, productId),
    getProductPricingRow(supabase, productId),
    resolveCart(supabase, ctx),
    product.attributes?.source === "master"
      ? ensureShopProduct(supabase, product)
      : Promise.resolve(),
  ]);
  selectedOptions = syncDoubleRollFabric(selectedOptions);
  const optionErr = validateSelectedOptions(optionGroups, selectedOptions);
  if (optionErr) throw new Error(optionErr);

  const optionSnapshot = buildOptionSnapshot(optionGroups, selectedOptions);
  const configSnapshot = {
    options: optionSnapshot.options,
    optionLabels: optionSnapshot.optionLabels,
    groupLabels: optionSnapshot.groupLabels,
  };
  const snapshotKey = optionsSnapshotKey(configSnapshot);

  const orderStep = pricing?.orderStep ?? 1;
  const err = validateCartQty(qty, product.moq, product.stock, orderStep);
  if (err) throw new Error(err);

  const { data: existingRows } = await supabase
    .from("cart_items")
    .select("id, qty, config_snapshot")
    .eq("cart_id", cart.id)
    .eq("product_id", productId);

  const existing = (existingRows ?? []).find(
    (row) =>
      optionsSnapshotKey(
        (row.config_snapshot ?? {}) as { options?: SelectedProductOptions },
      ) === snapshotKey,
  );

  const targetQty = existing ? Number(existing.qty) + qty : qty;
  const qtyErr = validateCartQty(
    targetQty,
    product.moq,
    product.stock,
    orderStep,
  );
  if (qtyErr) throw new Error(qtyErr);

  const customSized = needsWscSizeQuote(product.sku, optionGroups);
  let unitPrice: number;
  let lineTotal: number;
  let pricedSnapshot = configSnapshot;
  if (customSized) {
    if (!ctx.userId) throw new Error("กรุณาเข้าสู่ระบบก่อนสั่งสินค้าสั่งทำ");
    const { quoteWscCustomLine } = await import(
      "@/services/wsc-custom-quote.service"
    );
    const quote = await quoteWscCustomLine(supabase, ctx.userId, {
      productId: product.id,
      sku: product.sku,
      groups: optionGroups,
      selected: selectedOptions,
      qty: targetQty,
    });
    unitPrice = quote.unitPrice;
    lineTotal = quote.lineTotal;
    const sewingLabels: Record<string, string> = {};
    const sewingGroups: Record<string, string> = {};
    if (selectedOptions.order_width_cm) {
      sewingLabels.order_width_cm = `${selectedOptions.order_width_cm} ซม.`;
      sewingGroups.order_width_cm = "กว้าง";
    }
    if (selectedOptions.order_height_cm) {
      sewingLabels.order_height_cm = `${selectedOptions.order_height_cm} ซม.`;
      sewingGroups.order_height_cm = "สูง";
    }
    if (selectedOptions.sewing_type) {
      sewingLabels.sewing_type = selectedOptions.sewing_type;
      sewingGroups.sewing_type = "แบบ";
    }
    if (selectedOptions.style) {
      sewingLabels.style = selectedOptions.style;
      sewingGroups.style = "การเปิด";
    }
    if (selectedOptions.fabric) {
      sewingLabels.fabric = selectedOptions.fabric;
      sewingGroups.fabric = "รหัสผ้า";
    }
    if (selectedOptions.fabric_width) {
      sewingLabels.fabric_width = `${selectedOptions.fabric_width} ซม.`;
      sewingGroups.fabric_width = "หน้าผ้า";
    }
    pricedSnapshot = {
      ...configSnapshot,
      optionLabels: { ...configSnapshot.optionLabels, ...sewingLabels },
      groupLabels: { ...configSnapshot.groupLabels, ...sewingGroups },
      wsc: {
        width_mm: quote.widthMm,
        height_mm: quote.heightMm,
        billable_qty: quote.billableQty,
        price_tier: quote.priceTier,
        line_subtotal: quote.lineSubtotal,
        vat_amount: quote.vatAmount,
      },
    };
  } else {
    unitPrice = await resolveProductUnitPrice(
      supabase,
      ctx.userId,
      productId,
      targetQty,
    );
    unitPrice = Math.round((unitPrice + optionSnapshot.priceDelta) * 100) / 100;
    if (!(unitPrice > 0)) {
      throw new Error("สินค้ารายการนี้ยังไม่มีราคาขาย กรุณาสอบถามฝ่ายขาย");
    }
    lineTotal = calcLineTotal(targetQty, unitPrice);
  }

  if (existing) {
    const { error } = await supabase
      .from("cart_items")
      .update({
        qty: targetQty,
        unit_price: unitPrice,
        line_total: lineTotal,
        config_snapshot: pricedSnapshot,
      })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("cart_items").insert({
      cart_id: cart.id,
      product_id: productId,
      product_name: product.name,
      sku: product.sku,
      qty: targetQty,
      unit_price: unitPrice,
      line_total: lineTotal,
      config_snapshot: pricedSnapshot,
    });
    if (error) throw new Error(error.message);
  }

  return finalizeCartMutation(supabase, cart);
}

export async function updateCartItemQty(
  supabase: SupabaseClient,
  ctx: CartContext,
  itemId: string,
  qty: number,
): Promise<CartDto> {
  const cart = await resolveCart(supabase, ctx);
  const { data: item, error: itemErr } = await supabase
    .from("cart_items")
    .select("id, product_id, unit_price")
    .eq("id", itemId)
    .eq("cart_id", cart.id)
    .maybeSingle();
  if (itemErr) throw new Error(itemErr.message);
  if (!item) throw new Error("ไม่พบรายการในตะกร้า");

  if (qty <= 0) {
    await supabase.from("cart_items").delete().eq("id", itemId);
    return finalizeCartMutation(supabase, cart);
  }

  if (item.product_id) {
    const product = await getProductById(supabase, item.product_id);
    const pricing = await getProductPricingRow(supabase, item.product_id);
    if (product) {
      const err = validateCartQty(
        qty,
        product.moq,
        product.stock,
        pricing?.orderStep ?? 1,
      );
      if (err) throw new Error(err);
    }
  }

  const unitPrice = Number(item.unit_price);
  const lineTotal = calcLineTotal(qty, unitPrice);
  const { error } = await supabase
    .from("cart_items")
    .update({ qty, line_total: lineTotal })
    .eq("id", itemId);
  if (error) throw new Error(error.message);

  return finalizeCartMutation(supabase, cart);
}

export async function updateCartItemOptions(
  supabase: SupabaseClient,
  ctx: CartContext,
  itemId: string,
  selectedOptions: SelectedProductOptions,
  variantId?: string,
): Promise<CartDto> {
  const cart = await resolveCart(supabase, ctx);
  const { data: item, error: itemErr } = await supabase
    .from("cart_items")
    .select("id, product_id, configuration_id, qty")
    .eq("id", itemId)
    .eq("cart_id", cart.id)
    .maybeSingle();
  if (itemErr) throw new Error(itemErr.message);
  if (!item) throw new Error("ไม่พบรายการในตะกร้า");
  if (!item.product_id || item.configuration_id) {
    throw new Error("รายการนี้ไม่สามารถแก้ไขตัวเลือกได้");
  }

  const targetProductId = variantId ?? item.product_id;
  const switchingVariant = targetProductId !== item.product_id;

  const product = await getProductById(supabase, targetProductId);
  if (!product) throw new Error("ไม่พบสินค้า");
  if (switchingVariant && product.attributes?.source === "master") {
    await ensureShopProduct(supabase, product);
  }

  const dbOptionGroups = await listProductOptionGroups(supabase, targetProductId);
  const optionGroups = product.optionGroups.length
    ? product.optionGroups
    : dbOptionGroups;
  const hasVariants = (product.variants?.length ?? 0) > 1;
  if (!optionGroups.length && !hasVariants) {
    throw new Error("สินค้านี้ไม่มีตัวเลือกให้แก้ไข");
  }

  selectedOptions = syncDoubleRollFabric(selectedOptions);
  const optionErr = validateSelectedOptions(optionGroups, selectedOptions);
  if (optionErr) throw new Error(optionErr);

  const optionSnapshot = buildOptionSnapshot(optionGroups, selectedOptions);
  const configSnapshot = {
    options: optionSnapshot.options,
    optionLabels: optionSnapshot.optionLabels,
    groupLabels: optionSnapshot.groupLabels,
  };
  const snapshotKey = optionsSnapshotKey(configSnapshot);

  const qty = Number(item.qty);
  const pricing = await getProductPricingRow(supabase, targetProductId);
  const orderStep = pricing?.orderStep ?? 1;
  const qtyErr = validateCartQty(qty, product.moq, product.stock, orderStep);
  if (qtyErr) throw new Error(qtyErr);

  let unitPrice = await resolveProductUnitPrice(
    supabase,
    ctx.userId,
    targetProductId,
    qty,
  );
  unitPrice = Math.round((unitPrice + optionSnapshot.priceDelta) * 100) / 100;
  const lineTotal = calcLineTotal(qty, unitPrice);

  const { data: siblingRows } = await supabase
    .from("cart_items")
    .select("id, qty, config_snapshot")
    .eq("cart_id", cart.id)
    .eq("product_id", targetProductId)
    .neq("id", itemId);

  const duplicate = (siblingRows ?? []).find(
    (row) =>
      optionsSnapshotKey(
        (row.config_snapshot ?? {}) as { options?: SelectedProductOptions },
      ) === snapshotKey,
  );

  if (duplicate) {
    const mergedQty = Number(duplicate.qty) + qty;
    const mergeQtyErr = validateCartQty(
      mergedQty,
      product.moq,
      product.stock,
      orderStep,
    );
    if (mergeQtyErr) throw new Error(mergeQtyErr);
    const mergedLineTotal = calcLineTotal(mergedQty, unitPrice);
    const { error: mergeErr } = await supabase
      .from("cart_items")
      .update({
        qty: mergedQty,
        unit_price: unitPrice,
        line_total: mergedLineTotal,
      })
      .eq("id", duplicate.id);
    if (mergeErr) throw new Error(mergeErr.message);
    await supabase.from("cart_items").delete().eq("id", itemId);
  } else {
    const { error: updateErr } = await supabase
      .from("cart_items")
      .update({
        ...(switchingVariant
          ? {
              product_id: targetProductId,
              product_name: product.name,
              sku: product.sku,
            }
          : {}),
        unit_price: unitPrice,
        line_total: lineTotal,
        config_snapshot: configSnapshot,
      })
      .eq("id", itemId);
    if (updateErr) throw new Error(updateErr.message);
  }

  return finalizeCartMutation(supabase, cart);
}

export async function removeCartItem(
  supabase: SupabaseClient,
  ctx: CartContext,
  itemId: string,
): Promise<CartDto> {
  const cart = await resolveCart(supabase, ctx);
  await supabase
    .from("cart_items")
    .delete()
    .eq("id", itemId)
    .eq("cart_id", cart.id);
  return finalizeCartMutation(supabase, cart);
}

export async function clearCart(supabase: SupabaseClient, cartId: string) {
  await supabase.from("cart_items").delete().eq("cart_id", cartId);
  await supabase
    .from("carts")
    .update({ subtotal: 0, discount: 0 })
    .eq("id", cartId);
}

export async function removeCartItems(
  supabase: SupabaseClient,
  cartId: string,
  itemIds: string[],
) {
  if (!itemIds.length) return;
  await supabase
    .from("cart_items")
    .delete()
    .eq("cart_id", cartId)
    .in("id", itemIds);
  await recalcCartTotals(supabase, cartId);
}

export async function mergeGuestCartToUser(
  supabase: SupabaseClient,
  sessionId: string,
  userId: string,
) {
  const { data: guestCart } = await supabase
    .from("carts")
    .select("id")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (!guestCart) return;

  const userCart = await resolveCart(supabase, { userId });
  const { data: guestItems } = await supabase
    .from("cart_items")
    .select("*")
    .eq("cart_id", guestCart.id);

  for (const item of guestItems ?? []) {
    const options =
      ((item.config_snapshot ?? {}) as { options?: SelectedProductOptions })
        .options ?? {};
    await addToCart(
      supabase,
      { userId },
      item.product_id!,
      Number(item.qty),
      options,
    );
  }

  await supabase.from("carts").delete().eq("id", guestCart.id);
}
