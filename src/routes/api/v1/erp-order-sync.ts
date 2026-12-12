import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

const syncPayloadSchema = z.object({
  orderId: z.string().uuid().optional(),
  orderNumber: z.string().min(1).optional(),
  status: z
    .enum([
      "pending_payment",
      "awaiting_payment_verification",
      "paid",
      "confirmed",
      "shipped",
      "completed",
      "cancelled",
    ])
    .optional(),
  fulfillment: z.enum(["pickup", "own_fleet", "carrier"]).nullable().optional(),
  carrierName: z.string().max(120).nullable().optional(),
  trackingNumber: z.string().max(120).nullable().optional(),
  driverName: z.string().max(120).nullable().optional(),
  driverPhone: z.string().max(40).nullable().optional(),
  note: z.string().max(300).optional(),
  soNumber: z.string().max(80).nullable().optional(),
  jobNumbers: z.array(z.string().max(80)).optional(),
});

const STATUS_NOTES: Record<string, string> = {
  paid: "แอดมิน ERP ยืนยันรับชำระเงินแล้ว",
  confirmed: "ร้านกำลังเตรียมและแพ็กสินค้า",
  shipped: "จัดส่งพัสดุแล้ว",
  completed: "จัดส่งสำเร็จ",
  cancelled: "ยกเลิกคำสั่งซื้อ",
};

export const Route = createFileRoute("/api/v1/erp-order-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expectedSecret =
          process.env.ERP_ORDER_SYNC_SECRET || process.env.ORDER_INTAKE_SECRET;
        if (!expectedSecret) {
          return Response.json(
            { error: "ERP_ORDER_SYNC_SECRET not configured" },
            { status: 503 },
          );
        }
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.startsWith("Bearer ")
          ? authHeader.slice(7).trim()
          : "";
        if (!token || token !== expectedSecret) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        let body: z.infer<typeof syncPayloadSchema>;
        try {
          body = syncPayloadSchema.parse(await request.json());
        } catch (err) {
          return Response.json(
            { error: err instanceof Error ? err.message : "Invalid payload" },
            { status: 400 },
          );
        }

        if (!body.orderId && !body.orderNumber) {
          return Response.json(
            { error: "orderId or orderNumber is required" },
            { status: 400 },
          );
        }

        let query = supabaseAdmin.from("orders").select("id, status, metadata");
        if (body.orderId) query = query.eq("id", body.orderId);
        else query = query.eq("order_number", body.orderNumber!);

        const { data: order, error: findErr } = await query.maybeSingle();
        if (findErr || !order) {
          return Response.json({ error: "Order not found" }, { status: 404 });
        }

        const patch: Record<string, unknown> = {};
        if (body.status) {
          patch.status = body.status;
          if (body.status === "paid") patch.payment_status = "paid";
        }
        if (body.fulfillment !== undefined)
          patch.fulfillment = body.fulfillment;
        if (body.carrierName !== undefined)
          patch.carrier_name = body.carrierName;
        if (body.trackingNumber !== undefined)
          patch.tracking_number = body.trackingNumber;
        if (body.driverName !== undefined) patch.driver_name = body.driverName;
        if (body.driverPhone !== undefined)
          patch.driver_phone = body.driverPhone;
        if (body.soNumber !== undefined || body.jobNumbers !== undefined) {
          const prevMeta =
            order.metadata &&
            typeof order.metadata === "object" &&
            !Array.isArray(order.metadata)
              ? (order.metadata as Record<string, unknown>)
              : {};
          patch.metadata = {
            ...prevMeta,
            ...(body.soNumber !== undefined
              ? { erp_so_number: body.soNumber }
              : {}),
            ...(body.jobNumbers !== undefined
              ? { erp_job_numbers: body.jobNumbers }
              : {}),
          };
        }

        if (Object.keys(patch).length > 0) {
          const { error: updErr } = await supabaseAdmin
            .from("orders")
            .update(patch)
            .eq("id", order.id);
          if (updErr) {
            return Response.json({ error: updErr.message }, { status: 500 });
          }
        }

        if (body.status && body.status !== order.status) {
          await supabaseAdmin.from("order_status_history").insert({
            order_id: order.id,
            status: body.status,
            note:
              body.note ?? STATUS_NOTES[body.status] ?? "อัปเดตสถานะจาก ERP",
          });
        }

        return Response.json({ ok: true, orderId: order.id });
      },
    },
  },
});
