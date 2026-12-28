import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveMemberPricesForProducts } from "@/services/pricing.service";
import { getProductById } from "@/services/catalog.service";
import { quoteWscCustomLine } from "@/services/wsc-custom-quote.service";
import { syncDoubleRollFabric } from "@/domain/product-options";

export const fetchMemberProductPrices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        products: z.array(
          z.object({
            id: z.string().uuid(),
            retailPrice: z.number(),
            dealerPrice: z.number().optional(),
          }),
        ),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) =>
    resolveMemberPricesForProducts(
      context.supabase,
      context.userId,
      data.products,
    ),
  );

export const quoteCustomProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        productId: z.string().uuid(),
        qty: z.number().int().min(1).max(99),
        selected: z.record(z.string(), z.string()),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const product = await getProductById(context.supabase, data.productId);
    if (!product || product.productType !== "custom") {
      throw new Error("ไม่พบสินค้าสั่งทำ");
    }
    const quote = await quoteWscCustomLine(context.supabase, context.userId, {
      productId: product.id,
      sku: product.sku,
      groups: product.optionGroups,
      selected: syncDoubleRollFabric(data.selected),
      qty: data.qty,
    });
    return {
      lineTotal: quote.lineTotal,
      billableQty: quote.billableQty,
      widthMm: quote.widthMm,
      heightMm: quote.heightMm,
    };
  });
