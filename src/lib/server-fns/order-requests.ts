import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "@/lib/server-auth";
import { getAdminClient } from "@/lib/server-fns/_shared";
import { updateOrderFulfillment } from "@/services/admin-order.service";
import {
  cancelMyPendingOrder,
  createOrderRequest,
} from "@/services/order.service";

export const cancelMyOrderFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        reason: z.string().max(500).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const admin = await getAdminClient();
    await cancelMyPendingOrder(admin, context.userId, data.orderId, data.reason);
    return { ok: true };
  });

export const submitOrderRequestFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        requestType: z.enum(["cancel", "return"]),
        customerChannel: z.enum(["retail", "wholesale"]).default("retail"),
        reason: z.string().trim().min(3).max(1000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const admin = await getAdminClient();
    return createOrderRequest(admin, context.userId, data);
  });

export const adminUpdateOrderFulfillmentFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        fulfillment: z.enum(["pickup", "own_fleet", "carrier"]),
        carrierName: z.string().max(120).optional().nullable(),
        trackingNumber: z.string().max(120).optional().nullable(),
        driverName: z.string().max(120).optional().nullable(),
        driverPhone: z.string().max(40).optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    const admin = await getAdminClient();
    await updateOrderFulfillment(admin, data.orderId, data);
    return { ok: true };
  });
