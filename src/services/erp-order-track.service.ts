import { createClient } from "@supabase/supabase-js";

export type ErpJobRef = {
  number: string;
  status: string;
};

export type ErpOrderTrack = {
  dealId: string | null;
  dealNumber: string | null;
  dealStage: string | null;
  soNumber: string | null;
  soStatus: string | null;
  jobs: ErpJobRef[];
};

function erpAdmin() {
  const url = process.env.ERP_SUPABASE_URL;
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function lookupErpOrderTrack(input: {
  shopOrderNumber: string;
  dealId?: string | null;
}): Promise<ErpOrderTrack | null> {
  try {
    return await Promise.race([
      lookupErpOrderTrackInner(input),
      new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), 2500);
      }),
    ]);
  } catch {
    return null;
  }
}

async function lookupErpOrderTrackInner(input: {
  shopOrderNumber: string;
  dealId?: string | null;
}): Promise<ErpOrderTrack | null> {
  const db = erpAdmin();
  if (!db) return null;

  try {
    let deal: {
      id: string;
      deal_number: string | null;
      stage: string | null;
      source_ref: string | null;
    } | null = null;

    if (input.dealId) {
      const { data } = await db
        .schema("crm")
        .from("deals")
        .select("id, deal_number, stage, source_ref")
        .eq("id", input.dealId)
        .maybeSingle();
      deal = data;
    }

    if (!deal && input.shopOrderNumber) {
      const { data } = await db
        .schema("crm")
        .from("deals")
        .select("id, deal_number, stage, source_ref")
        .eq("source_ref", input.shopOrderNumber)
        .maybeSingle();
      deal = data;
    }

    if (!deal) return null;

    const { data: quoteLinks } = await db
      .schema("crm")
      .from("deal_quotations")
      .select("quotation_id")
      .eq("deal_id", deal.id);

    const quoteIds = (quoteLinks ?? [])
      .map((row) => text(row.quotation_id))
      .filter((id): id is string => Boolean(id));

    let soNumber: string | null = null;
    let soStatus: string | null = null;
    const jobs: ErpJobRef[] = [];

    if (quoteIds.length > 0) {
      const { data: salesOrders } = await db
        .schema("sales")
        .from("sales_orders")
        .select("id, so_number, status, created_at")
        .in("quotation_id", quoteIds)
        .order("created_at", { ascending: false });

      const sos = salesOrders ?? [];
      const primary = sos[0];
      soNumber = text(primary?.so_number);
      soStatus = text(primary?.status);

      const soIds = sos
        .map((row) => text(row.id))
        .filter((id): id is string => Boolean(id));
      if (soIds.length > 0) {
        const { data: lines } = await db
          .schema("sales")
          .from("sales_order_lines")
          .select("id")
          .in("sales_order_id", soIds);
        const lineIds = (lines ?? [])
          .map((row) => text(row.id))
          .filter((id): id is string => Boolean(id));
        if (lineIds.length > 0) {
          const { data: workOrders } = await db
            .schema("production")
            .from("work_orders")
            .select("wo_number, status")
            .in("sales_order_line_id", lineIds);
          for (const wo of workOrders ?? []) {
            const number = text(wo.wo_number);
            if (!number) continue;
            jobs.push({ number, status: text(wo.status) ?? "planned" });
          }
        }
      }
    }

    return {
      dealId: deal.id,
      dealNumber: text(deal.deal_number),
      dealStage: text(deal.stage),
      soNumber,
      soStatus,
      jobs,
    };
  } catch {
    return null;
  }
}
