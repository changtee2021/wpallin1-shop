import type { SupabaseClient } from "@supabase/supabase-js";

import { createProductionJob } from "@/services/admin-order.service";
import { decrementStockForPaidOrder } from "@/services/inventory.service";
import { createPeakScanInvoice, getPeakInvoice, readPeakRuntime } from "@/services/peak-client";
import {
  invoiceIsSettled,
  readStoredPeakPay,
  type PeakPayDto,
} from "@/services/peak-payment.logic";
import { recordPaidOrderStats } from "@/services/tier.service";

export async function attachPeakScanInvoice(input: {
  orderId: string;
  orderNumber: string;
  paymentId: string;
  grandTotal: number;
}): Promise<PeakPayDto | null> {
  const runtime = readPeakRuntime();
  if (!runtime || !(input.grandTotal > 0)) return null;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as SupabaseClient;
  const { data: existing, error: readErr } = await db
    .from("orders")
    .select("metadata")
    .eq("id", input.orderId)
    .maybeSingle();
  if (readErr) throw new Error(readErr.message);
  const already = readStoredPeakPay(existing?.metadata);
  if (already) return already;

  const created = await createPeakScanInvoice(runtime, {
    orderNumber: input.orderNumber,
    grandTotal: input.grandTotal,
  });
  const peakPay: PeakPayDto = {
    invoiceId: created.id,
    invoiceCode: created.code,
    url: created.url,
    live: created.live,
    amount: created.amount,
  };
  const metadata = {
    ...((existing?.metadata as Record<string, unknown> | null) ?? {}),
    peakPay,
  };
  const { error: orderErr } = await db
    .from("orders")
    .update({ metadata })
    .eq("id", input.orderId);
  if (orderErr) throw new Error(orderErr.message);

  const { error: payErr } = await db
    .from("payments")
    .update({
      metadata: {
        provider: created.live ? "peak_scb_qr" : "peak_uat",
        provider_ref: created.code,
      },
    })
    .eq("id", input.paymentId);
  if (payErr) throw new Error(payErr.message);
  return peakPay;
}

async function finishPaidSideEffects(
  supabase: SupabaseClient,
  orderId: string,
  userId: string,
  grandTotal: number,
  recordStats: boolean,
) {
  if (recordStats) {
    await recordPaidOrderStats(supabase, userId, grandTotal);
    await supabase.from("order_status_history").insert({
      order_id: orderId,
      status: "paid",
      note: "รับชำระผ่าน Peak SCB QR",
    });
  }
  await decrementStockForPaidOrder(supabase, orderId);
  await createProductionJob(supabase, orderId);
}

export async function confirmPeakScanPayment(
  userId: string,
  orderId: string,
): Promise<{ paid: boolean; live: boolean }> {
  const runtime = readPeakRuntime();
  if (!runtime) return { paid: false, live: false };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as SupabaseClient;
  const { data: order, error } = await db
    .from("orders")
    .select("id, user_id, status, payment_status, grand_total, metadata")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!order) return { paid: false, live: runtime.live };

  const peakPay = readStoredPeakPay(order.metadata);
  if (!peakPay) return { paid: false, live: runtime.live };
  if (order.payment_status === "paid") {
    if (runtime.live && peakPay.live) {
      await finishPaidSideEffects(
        db,
        order.id,
        userId,
        Number(order.grand_total),
        false,
      );
    }
    return { paid: true, live: peakPay.live };
  }
  if (!runtime.live || !peakPay.live) return { paid: false, live: false };
  if (order.status === "cancelled") return { paid: false, live: true };

  const settlement = await getPeakInvoice(runtime, peakPay.invoiceId);
  if (
    !settlement ||
    !invoiceIsSettled({
      status: settlement.status,
      netAmount: settlement.netAmount,
      remainAmount: settlement.remainAmount,
      expectedAmount: Number(order.grand_total),
    })
  ) {
    return { paid: false, live: true };
  }

  const paidAt = new Date().toISOString();
  const { data: claimed, error: claimErr } = await db
    .from("orders")
    .update({ status: "paid", payment_status: "paid" })
    .eq("id", orderId)
    .in("payment_status", ["unpaid", "awaiting_verification"])
    .in("status", ["pending_payment", "awaiting_payment_verification"])
    .select("id");
  if (claimErr) throw new Error(claimErr.message);
  if (!claimed?.length) return { paid: true, live: true };

  const { error: payErr } = await db
    .from("payments")
    .update({ status: "paid", paid_at: paidAt })
    .eq("order_id", orderId)
    .eq("status", "awaiting_verification");
  if (payErr) throw new Error(payErr.message);

  await finishPaidSideEffects(
    db,
    orderId,
    userId,
    Number(order.grand_total),
    true,
  );
  return { paid: true, live: true };
}
