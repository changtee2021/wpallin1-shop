import type { SupabaseClient } from "@supabase/supabase-js";

import { toAddressJson, validateShippingAddress } from "@/domain/checkout";
import { calcOrderTotals } from "@/domain/pricing";
import { COMMERCE_ENABLED } from "@/lib/features";
import { recordAffiliateConversion } from "@/services/affiliate.service";
import {
  clearCart,
  getCart,
  removeCartItems,
  resolveCartForContext,
} from "@/services/cart.service";
import { getProductById } from "@/services/catalog.service";
import {
  needsWscSizeQuote,
  quoteWscCustomLine,
} from "@/services/wsc-custom-quote.service";
import {
  incrementCouponUsage,
  releaseCouponUsage,
} from "@/services/coupon.service";
import {
  assertCanPurchase,
  assertPartnerPaymentMethod,
} from "@/services/purchase-access.service";
import { decrementStockForPaidOrder } from "@/services/inventory.service";
import {
  recordPaidOrderStats,
  resolveProductUnitPrice,
} from "@/services/tier.service";
import { debitWalletForOrder } from "@/services/wallet.service";
import type { CheckoutInput, CheckoutResult } from "@/types/api/orders";

async function getBankAccounts(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "payment.bank_accounts")
    .maybeSingle();
  const accounts = data?.value;
  if (Array.isArray(accounts))
    return accounts as CheckoutResult["bankAccounts"];
  return [];
}

async function cancelUnpaidOrder(
  supabase: SupabaseClient,
  orderId: string,
  paymentId: string,
) {
  const { error: orderErr } = await supabase
    .from("orders")
    .update({ status: "cancelled", payment_status: "unpaid" })
    .eq("id", orderId);
  if (orderErr) throw new Error(orderErr.message);

  const { error: payErr } = await supabase
    .from("payments")
    .update({ status: "failed" })
    .eq("id", paymentId);
  if (payErr) throw new Error(payErr.message);
}

async function markOrderPaid(
  supabase: SupabaseClient,
  orderId: string,
  paymentId: string,
) {
  const paidAt = new Date().toISOString();
  const { error: orderErr } = await supabase
    .from("orders")
    .update({ status: "paid", payment_status: "paid" })
    .eq("id", orderId);
  if (orderErr) throw new Error(orderErr.message);

  const { error: payErr } = await supabase
    .from("payments")
    .update({ status: "paid", paid_at: paidAt })
    .eq("id", paymentId);
  if (payErr) throw new Error(payErr.message);
}

async function getDefaultShippingFee(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "shipping.default_fee")
    .maybeSingle();
  const fee = data?.value;
  return typeof fee === "number" ? fee : Number(fee ?? 0);
}

export async function placeOrder(
  supabase: SupabaseClient,
  userId: string,
  input: CheckoutInput,
): Promise<CheckoutResult> {
  if (!COMMERCE_ENABLED)
    throw new Error("ระบบสั่งซื้อออนไลน์ยังไม่เปิดให้บริการ");
  await assertCanPurchase(supabase, userId);
  const addressErr = validateShippingAddress(input);
  if (addressErr) throw new Error(addressErr);

  const cartDto = await getCart(supabase, { userId });
  if (!cartDto.items.length) throw new Error("ตะกร้าว่าง");

  const cartRow = await resolveCartForContext(supabase, { userId });
  const { data: cartItems } = await supabase
    .from("cart_items")
    .select(
      "id, product_id, configuration_id, product_name, sku, qty, unit_price, line_total, config_snapshot",
    )
    .eq("cart_id", cartRow.id);

  const selectedItemIds = input.itemIds?.length ? new Set(input.itemIds) : null;
  const checkoutItems = (cartItems ?? []).filter((item) =>
    selectedItemIds ? selectedItemIds.has(item.id) : true,
  );
  if (!checkoutItems.length) throw new Error("ไม่มีรายการที่เลือก");
  const orderItems: Array<{
    product_id: string | null;
    product_name: string;
    sku: string | null;
    qty: number;
    unit_price: number;
    line_total: number;
    spec?: {
      widthMm: number;
      heightMm: number;
      billableQty: number;
      priceTier: string;
      options: Record<string, string>;
    };
  }> = [];

  for (const item of checkoutItems) {
    if (item.configuration_id) {
      orderItems.push({
        product_id: item.product_id,
        product_name: item.product_name,
        sku: item.sku,
        qty: Number(item.qty),
        unit_price: Number(item.unit_price),
        line_total: Number(item.line_total),
      });
      continue;
    }

    if (!item.product_id) continue;
    const product = await getProductById(supabase, item.product_id);
    if (!product) throw new Error(`สินค้า ${item.product_name} ไม่พร้อมขาย`);

    const selected = (
      (item.config_snapshot as { options?: Record<string, string> } | null)
        ?.options ?? {}
    );
    if (needsWscSizeQuote(product.sku, product.optionGroups)) {
      const quote = await quoteWscCustomLine(supabase, userId, {
        productId: product.id,
        sku: product.sku,
        groups: product.optionGroups,
        selected,
        qty: Number(item.qty),
      });
      const widthCm = quote.widthMm / 10;
      const heightCm = quote.heightMm / 10;
      const optionText = Object.values(quote.optionLabels).filter(Boolean).join(" · ");
      orderItems.push({
        product_id: item.product_id,
        product_name: `${product.name} · ${widthCm}×${heightCm} ซม.${optionText ? ` · ${optionText}` : ""}`.slice(0, 200),
        sku: product.sku,
        qty: Number(item.qty),
        unit_price: quote.unitPrice,
        line_total: quote.lineTotal,
        spec: {
          widthMm: quote.widthMm,
          heightMm: quote.heightMm,
          billableQty: quote.billableQty,
          priceTier: quote.priceTier,
          options: quote.optionLabels,
        },
      });
      continue;
    }

    const unitPrice = await resolveProductUnitPrice(
      supabase,
      userId,
      item.product_id,
    );
    const lineTotal = Math.round(Number(item.qty) * unitPrice * 100) / 100;
    const snap = item.config_snapshot as {
      optionLabels?: Record<string, string>;
      groupLabels?: Record<string, string>;
    } | null;
    const optionText = Object.entries(snap?.optionLabels ?? {})
      .map(([key, label]) => {
        const group = snap?.groupLabels?.[key];
        return group ? `${group} ${label}` : label;
      })
      .filter(Boolean)
      .join(" · ");
    orderItems.push({
      product_id: item.product_id,
      product_name: optionText
        ? `${product.name} · ${optionText}`.slice(0, 200)
        : product.name,
      sku: product.sku,
      qty: Number(item.qty),
      unit_price: unitPrice,
      line_total: lineTotal,
    });
  }

  if (!orderItems.length) throw new Error("ไม่มีรายการที่พร้อมขาย");
  if (orderItems.some((item) => !(item.unit_price > 0) || !(item.line_total > 0))) {
    throw new Error("มีสินค้าที่ยังไม่มีราคาขายในตะกร้า นำออกก่อนสั่งซื้อ");
  }

  const isPickup =
    input.fulfillment === "pickup" ||
    input.line1.trim().startsWith("รับสินค้าเอง");
  const subtotal = orderItems.reduce((s, i) => s + i.line_total, 0);
  const shippingFee = isPickup ? 0 : await getDefaultShippingFee(supabase);
  const fullCartDiscount = Number(cartRow.discount ?? cartDto.discount);
  const discount =
    selectedItemIds && cartDto.subtotal > 0
      ? Math.round(((fullCartDiscount * subtotal) / cartDto.subtotal) * 100) /
        100
      : fullCartDiscount;
  const totals = calcOrderTotals(subtotal, shippingFee, discount);
  const shippingAddress = toAddressJson(input);
  const paymentMethod = input.paymentMethod ?? "bank_transfer";

  if (paymentMethod === "wallet" || paymentMethod === "credit") {
    await assertPartnerPaymentMethod(supabase, userId);
  }

  if (paymentMethod === "wallet") {
    const { getWalletSummary } = await import("@/services/wallet.service");
    const wallet = await getWalletSummary(supabase, userId);
    if (wallet.availableBalance < totals.grandTotal) {
      throw new Error("ยอดเงินในกระเป๋าไม่พอ");
    }
  }

  if (paymentMethod === "credit") {
    const { validateCreditCheckout } =
      await import("@/services/credit.service");
    await validateCreditCheckout(supabase, userId, totals.grandTotal);
  }

  const orderMetadata: Record<string, unknown> = {
    fulfillment: isPickup ? "pickup" : "deliver",
  };
  if (paymentMethod === "credit") {
    orderMetadata.credit_status = "requested";
  }

  const isWalletPaid = paymentMethod === "wallet";

  const { data: cartFull, error: cartCouponErr } = await supabase
    .from("carts")
    .select("coupon_code")
    .eq("id", cartRow.id)
    .maybeSingle();
  if (cartCouponErr) throw new Error(cartCouponErr.message);
  const couponCode = cartFull?.coupon_code ?? null;

  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .insert({
      user_id: userId,
      customer_name: input.recipientName.trim(),
      customer_phone: input.phone.trim(),
      shipping_address: shippingAddress,
      billing_address: shippingAddress,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shipping_fee: totals.shippingFee,
      tax_amount: totals.taxAmount,
      grand_total: totals.grandTotal,
      note: input.note?.trim() || null,
      metadata: orderMetadata,
      status: "pending_payment",
      payment_status: "unpaid",
    })
    .select("id, order_number, grand_total")
    .single();

  if (orderErr) throw new Error(orderErr.message);

  const { error: itemsErr } = await supabase
    .from("order_items")
    .insert(
      orderItems.map(({ spec: _spec, ...item }) => ({
        ...item,
        order_id: order.id,
      })),
    );
  if (itemsErr) throw new Error(itemsErr.message);

  const { data: payment, error: payErr } = await supabase
    .from("payments")
    .insert({
      user_id: userId,
      order_id: order.id,
      method: paymentMethod,
      status: "awaiting_verification",
      amount: totals.grandTotal,
      paid_at: null,
      metadata: { provider: "manual", provider_ref: null },
    })
    .select("id")
    .single();
  if (payErr) throw new Error(payErr.message);

  if (couponCode) {
    try {
      await incrementCouponUsage(supabase, couponCode);
    } catch (err) {
      await cancelUnpaidOrder(supabase, order.id, payment.id);
      throw err;
    }
  }

  if (isWalletPaid) {
    try {
      await debitWalletForOrder(supabase, userId, order.id, totals.grandTotal);
    } catch (err) {
      if (couponCode) {
        try {
          await releaseCouponUsage(supabase, couponCode);
        } catch {
          // Still cancel the unpaid order if the coupon return fails.
        }
      }
      await cancelUnpaidOrder(supabase, order.id, payment.id);
      throw err;
    }
    await markOrderPaid(supabase, order.id, payment.id);
    await recordPaidOrderStats(supabase, userId, totals.grandTotal);
    await decrementStockForPaidOrder(supabase, order.id);
    const { createProductionJob } =
      await import("@/services/admin-order.service");
    await createProductionJob(supabase, order.id);
  }

  if (input.affiliateCode) {
    await recordAffiliateConversion(
      supabase,
      input.affiliateCode,
      order.id,
      totals.grandTotal,
    );
  }

  if (couponCode) {
    const { error: clearCouponErr } = await supabase
      .from("carts")
      .update({ discount: 0, coupon_code: null })
      .eq("id", cartRow.id);
    if (clearCouponErr) throw new Error(clearCouponErr.message);
  }

  if (selectedItemIds) {
    await removeCartItems(supabase, cartRow.id, input.itemIds!);
  } else {
    await clearCart(supabase, cartRow.id);
  }

  const bankAccounts = await getBankAccounts(supabase);

  let peakPay: CheckoutResult["peakPay"] = null;
  if (paymentMethod === "bank_transfer" && totals.grandTotal > 0) {
    try {
      const { attachPeakScanInvoice } =
        await import("@/services/peak-payment.service");
      const attached = await attachPeakScanInvoice({
        orderId: order.id,
        orderNumber: order.order_number,
        paymentId: payment.id,
        grandTotal: totals.grandTotal,
      });
      if (attached) {
        peakPay = {
          invoiceCode: attached.invoiceCode,
          url: attached.url,
          live: attached.live,
          amount: attached.amount,
        };
      }
    } catch (err) {
      console.error(
        "peak scan invoice",
        err instanceof Error ? err.message : "failed",
      );
    }
  }

  const { openWpStorefrontDeal } =
    await import("@/services/wp-storefront-deal.service");
  await openWpStorefrontDeal(supabase, {
    orderId: order.id,
    orderNumber: order.order_number,
    userId,
    customerName: input.recipientName.trim(),
    phone: input.phone.trim(),
    shippingAddress: {
      line1: input.line1.trim(),
      line2: input.line2?.trim() || null,
      district: input.district?.trim() || null,
      province: input.province?.trim() || null,
      postalCode: input.postalCode?.trim() || null,
    },
    grandTotal: totals.grandTotal,
    paid: isWalletPaid,
    lines: orderItems.map((item) => ({
      sku: item.sku,
      name: item.product_name,
      qty: item.qty,
      unitPrice: item.unit_price,
      lineTotal: item.line_total,
      widthMm: item.spec?.widthMm,
      heightMm: item.spec?.heightMm,
      billableQty: item.spec?.billableQty,
      priceTier: item.spec?.priceTier,
      options: item.spec?.options,
    })),
  });

  return {
    orderId: order.id,
    orderNumber: order.order_number,
    grandTotal: Number(order.grand_total),
    paymentId: payment.id,
    bankAccounts,
    peakPay,
  };
}

export type AssistedOrderItem = {
  productId: string | null;
  productName: string;
  sku?: string | null;
  qty: number;
  unitPrice?: number;
};

export type AssistedOrderInput = {
  staffUserId?: string;
  customerUserId: string;
  items: AssistedOrderItem[];
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  district?: string;
  province?: string;
  postalCode?: string;
  note?: string;
  internalNote?: string;
  paymentMethod: "bank_transfer" | "wallet" | "pay_later";
  discount?: number;
  quotationId?: string;
};

export async function placeOrderOnBehalf(
  supabase: SupabaseClient,
  input: AssistedOrderInput,
): Promise<CheckoutResult> {
  if (!input.items.length) throw new Error("ไม่มีรายการสินค้า");

  const orderItems: Array<{
    product_id: string | null;
    product_name: string;
    sku: string | null;
    qty: number;
    unit_price: number;
    line_total: number;
  }> = [];

  for (const item of input.items) {
    let unitPrice = item.unitPrice;
    if (unitPrice == null && item.productId) {
      unitPrice = await resolveProductUnitPrice(
        supabase,
        input.customerUserId,
        item.productId,
      );
    }
    unitPrice = unitPrice ?? 0;
    if (!(unitPrice > 0)) {
      throw new Error(`สินค้า ${item.productName} ยังไม่มีราคาขาย`);
    }
    const lineTotal = Math.round(item.qty * unitPrice * 100) / 100;
    orderItems.push({
      product_id: item.productId,
      product_name: item.productName,
      sku: item.sku ?? null,
      qty: item.qty,
      unit_price: unitPrice,
      line_total: lineTotal,
    });
  }

  const subtotal = orderItems.reduce((s, i) => s + i.line_total, 0);
  const shippingFee = await getDefaultShippingFee(supabase);
  const discount = input.discount ?? 0;
  const totals = calcOrderTotals(subtotal, shippingFee, discount);
  const shippingAddress = toAddressJson(input);
  const paymentMethod =
    input.paymentMethod === "pay_later" ? "bank_transfer" : input.paymentMethod;

  if (paymentMethod === "wallet") {
    const { getWalletSummary } = await import("@/services/wallet.service");
    const wallet = await getWalletSummary(supabase, input.customerUserId);
    if (wallet.availableBalance < totals.grandTotal) {
      throw new Error("ยอดเงินในกระเป๋าลูกค้าไม่พอ");
    }
  }

  const metadata: Record<string, unknown> = {
    placement_type: "assisted",
  };
  if (input.staffUserId) metadata.placed_by_user_id = input.staffUserId;

  const isPaid = paymentMethod === "wallet";
  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .insert({
      user_id: input.customerUserId,
      quotation_id: input.quotationId ?? null,
      customer_name: input.recipientName.trim(),
      customer_phone: input.phone.trim(),
      shipping_address: shippingAddress,
      billing_address: shippingAddress,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shipping_fee: totals.shippingFee,
      tax_amount: totals.taxAmount,
      grand_total: totals.grandTotal,
      note: input.note?.trim() || null,
      internal_note: input.internalNote?.trim() || null,
      metadata,
      status: "pending_payment",
      payment_status: "unpaid",
    })
    .select("id, order_number, grand_total")
    .single();

  if (orderErr) throw new Error(orderErr.message);

  const { error: itemsErr } = await supabase
    .from("order_items")
    .insert(orderItems.map((item) => ({ ...item, order_id: order.id })));
  if (itemsErr) throw new Error(itemsErr.message);

  const { data: payment, error: payErr } = await supabase
    .from("payments")
    .insert({
      user_id: input.customerUserId,
      order_id: order.id,
      method: paymentMethod,
      status: "awaiting_verification",
      amount: totals.grandTotal,
      paid_at: null,
      metadata: { provider: "manual", provider_ref: null },
    })
    .select("id")
    .single();
  if (payErr) throw new Error(payErr.message);

  if (isPaid) {
    try {
      await debitWalletForOrder(
        supabase,
        input.customerUserId,
        order.id,
        totals.grandTotal,
      );
    } catch (err) {
      await cancelUnpaidOrder(supabase, order.id, payment.id);
      throw err;
    }
    await markOrderPaid(supabase, order.id, payment.id);
    await recordPaidOrderStats(
      supabase,
      input.customerUserId,
      totals.grandTotal,
    );
    await decrementStockForPaidOrder(supabase, order.id);
    const { createProductionJob } =
      await import("@/services/admin-order.service");
    await createProductionJob(supabase, order.id);
  }

  const { notifyUserEvent } = await import("@/services/notification.service");
  await notifyUserEvent(
    supabase,
    input.customerUserId,
    "assisted_order_created",
    {
      orderId: order.id,
      orderNumber: order.order_number,
    },
  );

  const bankAccounts = await getBankAccounts(supabase);

  const { openWpStorefrontDeal } =
    await import("@/services/wp-storefront-deal.service");
  await openWpStorefrontDeal(supabase, {
    orderId: order.id,
    orderNumber: order.order_number,
    userId: input.customerUserId,
    customerName: input.recipientName.trim(),
    phone: input.phone.trim(),
    grandTotal: totals.grandTotal,
    paid: isPaid,
    lines: orderItems.map((item) => ({
      sku: item.sku,
      name: item.product_name,
      qty: item.qty,
      unitPrice: item.unit_price,
      lineTotal: item.line_total,
    })),
  });

  return {
    orderId: order.id,
    orderNumber: order.order_number,
    grandTotal: Number(order.grand_total),
    paymentId: payment.id,
    bankAccounts,
    peakPay: null,
  };
}
