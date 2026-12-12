import type { SupabaseClient } from "@supabase/supabase-js";

import { getSignedSlipUrl } from "@/services/admin-order.service";
import { readStoredPeakPay } from "@/services/peak-payment.logic";
import { lookupErpOrderTrack } from "@/services/erp-order-track.service";
import type {
  OrderDetailDto,
  OrderItemDto,
  OrderSummaryDto,
} from "@/types/api/orders";

export async function listUserOrders(
  supabase: SupabaseClient,
  userId: string,
): Promise<OrderSummaryDto[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, grand_total, created_at, metadata",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  const orders = data ?? [];
  const orderIds = orders.map((row) => row.id as string);
  const itemsByOrder = new Map<
    string,
    {
      productName: string;
      sku: string | null;
      qty: number;
      imageUrl: string | null;
    }[]
  >();

  if (orderIds.length > 0) {
    const { data: itemRows } = await supabase
      .from("order_items")
      .select("order_id, product_id, product_name, sku, qty")
      .in("order_id", orderIds);
    const productIds = [
      ...new Set(
        (itemRows ?? [])
          .map((row) =>
            typeof row.product_id === "string" ? row.product_id : null,
          )
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const imageByProduct = new Map<string, string | null>();
    if (productIds.length > 0) {
      const { data: products } = await supabase
        .from("products")
        .select("id, image_url")
        .in("id", productIds);
      for (const product of products ?? []) {
        imageByProduct.set(
          product.id as string,
          typeof product.image_url === "string" ? product.image_url : null,
        );
      }
    }
    for (const row of itemRows ?? []) {
      const oid = row.order_id as string;
      const list = itemsByOrder.get(oid) ?? [];
      list.push({
        productName: String(row.product_name ?? ""),
        sku: (row.sku as string | null) ?? null,
        qty: Number(row.qty),
        imageUrl: imageByProduct.get(row.product_id as string) ?? null,
      });
      itemsByOrder.set(oid, list);
    }
  }

  return orders.map((row) => {
    const preview = itemsByOrder.get(row.id as string) ?? [];
    const meta = asMeta(row.metadata);
    return {
      id: row.id,
      orderNumber: row.order_number,
      status: row.status as OrderSummaryDto["status"],
      paymentStatus: row.payment_status as OrderSummaryDto["paymentStatus"],
      grandTotal: Number(row.grand_total),
      createdAt: row.created_at,
      itemsPreview: preview.slice(0, 3),
      itemCount: preview.length,
      soNumber:
        typeof meta?.erp_so_number === "string" ? meta.erp_so_number : null,
    };
  });
}

function asMeta(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export async function getOrderLineItems(
  supabase: SupabaseClient,
  userId: string,
  orderId: string,
): Promise<OrderItemDto[] | null> {
  const { data: order, error } = await supabase
    .from("orders")
    .select("id")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!order) return null;

  const { data: items, error: itemErr } = await supabase
    .from("order_items")
    .select("id, product_id, product_name, sku, qty, unit_price, line_total")
    .eq("order_id", orderId);
  if (itemErr) throw new Error(itemErr.message);

  return (items ?? []).map((item) => ({
    id: item.id,
    productId: (item.product_id as string | null) ?? null,
    productName: item.product_name,
    sku: item.sku,
    qty: Number(item.qty),
    unitPrice: Number(item.unit_price),
    lineTotal: Number(item.line_total),
  }));
}

export async function getOrderDetail(
  supabase: SupabaseClient,
  userId: string,
  orderId: string,
): Promise<OrderDetailDto | null> {
  const { data: order, error } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!order) return null;

  const { data: items } = await supabase
    .from("order_items")
    .select("id, product_id, product_name, sku, qty, unit_price, line_total")
    .eq("order_id", orderId);

  const itemProductIds = [
    ...new Set(
      (items ?? [])
        .map((row) =>
          typeof row.product_id === "string" ? row.product_id : null,
        )
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const imageByProduct = new Map<string, string | null>();
  if (itemProductIds.length > 0) {
    const { data: products } = await supabase
      .from("products")
      .select("id, image_url")
      .in("id", itemProductIds);
    for (const product of products ?? []) {
      imageByProduct.set(
        product.id as string,
        typeof product.image_url === "string" ? product.image_url : null,
      );
    }
  }

  const { data: payment } = await supabase
    .from("payments")
    .select("id")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let slips: OrderDetailDto["slips"] = [];
  if (payment?.id) {
    const { data: slipRows } = await supabase
      .from("payment_slips")
      .select("id, file_url, uploaded_at, verified")
      .eq("payment_id", payment.id)
      .order("uploaded_at", { ascending: false });
    slips = await Promise.all(
      (slipRows ?? []).map(async (row) => {
        const fileUrl = typeof row.file_url === "string" ? row.file_url : "";
        return {
          id: row.id as string,
          uploadedAt: String(row.uploaded_at),
          verified: Boolean(row.verified),
          signedUrl: fileUrl
            ? await getSignedSlipUrl(supabase, fileUrl)
            : null,
        };
      }),
    );
  }

  const { data: history } = await supabase
    .from("order_status_history")
    .select("id, status, note, created_at")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  const { data: prodJob } = await supabase
    .from("production_jobs")
    .select("id")
    .eq("order_id", orderId)
    .maybeSingle();

  let productionSteps: OrderDetailDto["productionSteps"] = [];
  if (prodJob) {
    const { data: steps } = await supabase
      .from("production_steps")
      .select("id, step_name, status, sort_order")
      .eq("production_job_id", prodJob.id)
      .order("sort_order", { ascending: true });
    productionSteps = (steps ?? []).map((s) => ({
      id: s.id,
      stepName: s.step_name,
      status: s.status,
      sortOrder: s.sort_order,
    }));
  }

  const { data: bankSetting } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "payment.bank_accounts")
    .maybeSingle();

  const bankAccounts = Array.isArray(bankSetting?.value)
    ? (bankSetting.value as OrderDetailDto["bankAccounts"])
    : [];

  let requests: OrderDetailDto["requests"] = [];
  const { data: reqRows, error: reqErr } = await supabase
    .from("order_requests")
    .select(
      "id, request_type, customer_channel, status, reason, staff_note, created_at",
    )
    .eq("order_id", orderId)
    .order("created_at", { ascending: false });
  if (!reqErr && reqRows) {
    requests = reqRows.map((r) => ({
      id: r.id,
      requestType: r.request_type as "cancel" | "return",
      customerChannel: r.customer_channel as "retail" | "wholesale",
      status: r.status as "pending" | "approved" | "rejected" | "completed",
      reason: r.reason,
      staffNote: r.staff_note ?? null,
      createdAt: r.created_at,
    }));
  }

  const meta = asMeta(order.metadata);
  const cachedSoNumber =
    typeof meta?.erp_so_number === "string" ? meta.erp_so_number : null;
  const dealId =
    typeof meta?.erp_deal_id === "string" ? meta.erp_deal_id : null;
  const lookedUp = await lookupErpOrderTrack({
    shopOrderNumber: String(order.order_number ?? ""),
    dealId,
  });
  const cachedJobs = Array.isArray(meta?.erp_job_numbers)
    ? meta.erp_job_numbers
        .filter(
          (value): value is string =>
            typeof value === "string" && value.trim().length > 0,
        )
        .map((number) => ({ number, status: "planned" }))
    : [];
  const erpTrack = lookedUp
    ? {
        dealId: lookedUp.dealId,
        dealNumber: lookedUp.dealNumber,
        soNumber: lookedUp.soNumber ?? cachedSoNumber,
        soStatus: lookedUp.soStatus,
        jobs: lookedUp.jobs.length > 0 ? lookedUp.jobs : cachedJobs,
      }
    : dealId || cachedSoNumber || cachedJobs.length > 0
      ? {
          dealId,
          dealNumber: null,
          soNumber: cachedSoNumber,
          soStatus: null,
          jobs: cachedJobs,
        }
      : null;

  return {
    id: order.id,
    orderNumber: order.order_number,
    status: order.status as OrderDetailDto["status"],
    paymentStatus: order.payment_status as OrderDetailDto["paymentStatus"],
    grandTotal: Number(order.grand_total),
    createdAt: order.created_at,
    subtotal: Number(order.subtotal),
    shippingFee: Number(order.shipping_fee),
    discount: Number(order.discount),
    customerName: order.customer_name,
    customerPhone: order.customer_phone,
    shippingAddress: order.shipping_address as Record<string, unknown> | null,
    fulfillment: (order.fulfillment as OrderDetailDto["fulfillment"]) ?? null,
    carrierName: (order.carrier_name as string | null) ?? null,
    trackingNumber: (order.tracking_number as string | null) ?? null,
    driverName: (order.driver_name as string | null) ?? null,
    driverPhone: (order.driver_phone as string | null) ?? null,
    items: (items ?? []).map((i) => ({
      id: i.id,
      productId: (i.product_id as string | null) ?? null,
      productName: i.product_name,
      sku: i.sku,
      qty: Number(i.qty),
      unitPrice: Number(i.unit_price),
      lineTotal: Number(i.line_total),
      imageUrl: imageByProduct.get(i.product_id as string) ?? null,
    })),
    bankAccounts,
    paymentId: payment?.id ?? null,
    slips,
    statusHistory: (history ?? []).map((h) => ({
      id: h.id,
      status: h.status,
      note: h.note,
      createdAt: h.created_at,
    })),
    productionSteps,
    requests,
    peakPay: (() => {
      const stored = readStoredPeakPay(order.metadata);
      if (!stored) return null;
      return {
        invoiceCode: stored.invoiceCode,
        url: stored.url,
        live: stored.live,
        amount: stored.amount,
      };
    })(),
    itemsPreview: (items ?? []).slice(0, 3).map((i) => ({
      productName: String(i.product_name ?? ""),
      sku: (i.sku as string | null) ?? null,
      qty: Number(i.qty),
      imageUrl: imageByProduct.get(i.product_id as string) ?? null,
    })),
    itemCount: (items ?? []).length,
    soNumber: erpTrack?.soNumber ?? cachedSoNumber,
    erpTrack,
  };
}

export async function cancelMyPendingOrder(
  supabase: SupabaseClient,
  userId: string,
  orderId: string,
  reason?: string,
): Promise<void> {
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, status, user_id")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !order) throw new Error("ไม่พบคำสั่งซื้อ");
  if (
    order.status !== "pending_payment" &&
    order.status !== "awaiting_payment_verification"
  ) {
    throw new Error("ยกเลิกเองได้เฉพาะคำสั่งซื้อที่ยังไม่ชำระเงิน");
  }

  const { error: updErr } = await supabase
    .from("orders")
    .update({ status: "cancelled" })
    .eq("id", orderId)
    .eq("user_id", userId);
  if (updErr) throw new Error(updErr.message);

  await supabase.from("order_status_history").insert({
    order_id: orderId,
    status: "cancelled",
    note: reason?.trim() || "ลูกค้ายกเลิกคำสั่งซื้อก่อนชำระเงิน",
  });
}

export async function createOrderRequest(
  supabase: SupabaseClient,
  userId: string,
  input: {
    orderId: string;
    requestType: "cancel" | "return";
    customerChannel: "retail" | "wholesale";
    reason: string;
  },
): Promise<{ id: string }> {
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, status, user_id")
    .eq("id", input.orderId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !order) throw new Error("ไม่พบคำสั่งซื้อ");
  if (order.status === "cancelled") {
    throw new Error("คำสั่งซื้อนี้ถูกยกเลิกไปแล้ว");
  }

  if (
    input.requestType === "cancel" &&
    (order.status === "confirmed" ||
      order.status === "shipped" ||
      order.status === "completed")
  ) {
    const { data: prodJob } = await supabase
      .from("production_jobs")
      .select("id")
      .eq("order_id", input.orderId)
      .maybeSingle();
    if (prodJob) {
      throw new Error("สินค้าสั่งตัดไม่สามารถยกเลิกหลังร้านยืนยันแล้ว");
    }
  }

  const { data: created, error: insErr } = await supabase
    .from("order_requests")
    .insert({
      order_id: input.orderId,
      user_id: userId,
      request_type: input.requestType,
      customer_channel: input.customerChannel,
      reason: input.reason.trim(),
    })
    .select("id")
    .single();

  if (insErr) throw new Error(insErr.message);
  return { id: created.id };
}
