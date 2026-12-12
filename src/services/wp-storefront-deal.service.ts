import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const ORIGIN_LABEL = "สั่งจากหน้าบ้านเว็บ WP";
const LEAD_SOURCE = "wp_storefront";
const RETAIL_LEAD_SOURCE = "wp_storefront_retail";
const RETAIL_ORIGIN_LABEL = "ลูกค้าทั่วไป (หน้าเว็บ WP)";

const PARTNER_NAME_KEYWORDS = [
  "ร้าน",
  "ผ้าม่าน",
  "หจก",
  "บจก",
  "บริษัท",
  "จำกัด",
  "ช่าง",
  "ตกแต่ง",
  "อินทีเรีย",
  "ออกแบบ",
  "โปรเจกต์",
  "การช่าง",
  "ดีไซน์",
  "studio",
  "interior",
  "curtain",
  "co.,ltd",
  "ltd",
];

function detectPartnerPotential(
  name: string,
  orderCount: number,
  totalSpent: number,
): { flagged: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const lower = name.toLowerCase();
  const matched = PARTNER_NAME_KEYWORDS.find((kw) => lower.includes(kw));
  if (matched) reasons.push(`ชื่อเข้าข่ายร้านค้า/ช่าง (${matched})`);
  if (orderCount >= 2) reasons.push(`สั่งซื้อซ้ำแล้ว ${orderCount} ครั้ง`);
  if (totalSpent >= 10_000) {
    reasons.push(`ยอดซื้อสะสม ${totalSpent.toLocaleString("th-TH")} บาท`);
  }
  return { flagged: reasons.length > 0, reasons };
}

export type StorefrontDealLine = {
  sku: string | null;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  widthMm?: number;
  heightMm?: number;
  billableQty?: number;
  priceTier?: string;
  options?: Record<string, string>;
};

type OpenDealInput = {
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  phone: string;
  shippingAddress?: {
    line1: string;
    line2?: string | null;
    district?: string | null;
    province?: string | null;
    postalCode?: string | null;
  };
  grandTotal: number;
  paid: boolean;
  lines: StorefrontDealLine[];
};

type ShopClient = SupabaseClient;

/**
 * WHY: a storefront checkout is already an order. Sales should see one CRM
 * card for company WPALL, tagged as the public WP website, with the SKUs
 * matched to master.products when the code exists. A failure here must not
 * cancel the customer's shop order.
 */
export async function openWpStorefrontDeal(
  shop: ShopClient,
  input: OpenDealInput,
): Promise<void> {
  try {
    const created = await createDeal(shop, input);
    const { data: existing } = await shop
      .from("orders")
      .select("metadata")
      .eq("id", input.orderId)
      .maybeSingle();
    const metadata = {
      ...((existing?.metadata as Record<string, unknown> | null) ?? {}),
      erp_origin: "wp_storefront",
      erp_origin_label: created.originLabel,
      erp_deal_id: created.id,
    };
    await shop.from("orders").update({ metadata }).eq("id", input.orderId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "เปิดดีลไม่สำเร็จ";
    console.error("[wp-storefront-deal]", message);
    const { data: existing } = await shop
      .from("orders")
      .select("metadata")
      .eq("id", input.orderId)
      .maybeSingle();
    const metadata = {
      ...((existing?.metadata as Record<string, unknown> | null) ?? {}),
      erp_origin: "wp_storefront",
      erp_origin_label: ORIGIN_LABEL,
      erp_deal_error: message.slice(0, 300),
    };
    await shop.from("orders").update({ metadata }).eq("id", input.orderId);
  }
}

function erpAdmin() {
  const url = process.env.ERP_SUPABASE_URL;
  const key = process.env.ERP_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("ยังไม่ได้ตั้งค่าเชื่อม ERP");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function taxDigits(value: unknown) {
  return String(value ?? "").replace(/\D/g, "");
}

async function findApprovedDealer(
  db: ReturnType<typeof erpAdmin>,
  companyId: string,
  shop: ShopClient,
  userId: string,
): Promise<string | null> {
  const profile = await shop
    .from("profiles")
    .select("company_tax_id")
    .eq("id", userId)
    .maybeSingle();
  if (profile.error) throw new Error(profile.error.message);
  const tax = taxDigits(profile.data?.company_tax_id);
  if (tax.length !== 13) return null;

  const customers = await db
    .schema("master")
    .from("customers")
    .select("id, tax_id")
    .ilike("tax_id", `%${tax}%`)
    .limit(20);
  if (customers.error) throw new Error(customers.error.message);
  const ids = (customers.data ?? [])
    .filter((row) => taxDigits(row.tax_id) === tax)
    .map((row) => String(row.id));
  if (ids.length === 0) return null;

  const settings = await db
    .schema("master")
    .from("customer_company_settings")
    .select("customer_id")
    .eq("owner_company_id", companyId)
    .eq("dealer_sell_status", "approved")
    .eq("is_active", true)
    .in("customer_id", ids)
    .limit(1)
    .maybeSingle();
  if (settings.error) throw new Error(settings.error.message);
  return (settings.data?.customer_id as string | undefined) ?? null;
}

async function createDeal(
  shop: ShopClient,
  input: OpenDealInput,
): Promise<{ id: string; originLabel: string }> {
  const db = erpAdmin();
  const company = await db
    .schema("master")
    .from("companies")
    .select("id")
    .eq("company_code", "WPALL")
    .maybeSingle();
  if (company.error) throw new Error(company.error.message);
  const companyId = company.data?.id as string | undefined;
  if (!companyId) throw new Error("ไม่พบบริษัท WPALL");

  const existing = await db
    .schema("crm")
    .from("deals")
    .select("id")
    .eq("owner_company_id", companyId)
    .eq("source_ref", input.orderNumber)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data?.id) {
    return { id: existing.data.id as string, originLabel: ORIGIN_LABEL };
  }

  const source = await db.schema("crm").from("lead_sources").upsert(
    {
      owner_company_id: companyId,
      source_code: LEAD_SOURCE,
      label: ORIGIN_LABEL,
      sort_order: 15,
      is_active: true,
    },
    { onConflict: "owner_company_id,source_code" },
  );
  if (source.error) throw new Error(source.error.message);

  const customerId = await findApprovedDealer(
    db,
    companyId,
    shop,
    input.userId,
  );
  const isRetail = !customerId;

  let retailOrderCount = 1;
  let retailTotalSpent = input.grandTotal;
  let customerEmail: string | null = null;
  if (isRetail) {
    const [profileRes, ordersRes] = await Promise.all([
      shop
        .from("profiles")
        .select("email, full_name")
        .eq("id", input.userId)
        .maybeSingle(),
      shop
        .from("orders")
        .select("grand_total, status")
        .eq("user_id", input.userId)
        .neq("status", "cancelled"),
    ]);
    customerEmail = (profileRes.data?.email as string | null) ?? null;
    const rows = ordersRes.data ?? [];
    if (rows.length > 0) {
      retailOrderCount = rows.length;
      retailTotalSpent = rows.reduce(
        (sum, r) => sum + Number(r.grand_total ?? 0),
        0,
      );
    }
  }

  const partnerPotential = isRetail
    ? detectPartnerPotential(
        input.customerName,
        retailOrderCount,
        retailTotalSpent,
      )
    : { flagged: false, reasons: [] };

  const sourceCode = isRetail ? RETAIL_LEAD_SOURCE : LEAD_SOURCE;
  const sourceLabel = isRetail ? RETAIL_ORIGIN_LABEL : ORIGIN_LABEL;

  if (isRetail) {
    await db.schema("crm").from("lead_sources").upsert(
      {
        owner_company_id: companyId,
        source_code: RETAIL_LEAD_SOURCE,
        label: RETAIL_ORIGIN_LABEL,
        sort_order: 16,
        is_active: true,
      },
      { onConflict: "owner_company_id,source_code" },
    );
  }

  const skus = [
    ...new Set(input.lines.map((line) => line.sku).filter(Boolean)),
  ] as string[];
  const productIdBySku = new Map<string, string>();
  if (skus.length > 0) {
    const products = await db
      .schema("master")
      .from("products")
      .select("id, sku")
      .in("sku", skus);
    if (products.error) throw new Error(products.error.message);
    for (const row of products.data ?? []) {
      productIdBySku.set(String(row.sku), String(row.id));
    }
  }

  const leadNotes = isRetail
    ? [
        `ลูกค้าทั่วไปจากหน้าเว็บ WP ALL (สั่งแล้ว ${retailOrderCount} ครั้ง · ยอดสะสม ${retailTotalSpent.toLocaleString("th-TH")} บาท)`,
        partnerPotential.flagged
          ? `★ น่าชวนเป็นพาร์ทเนอร์: ${partnerPotential.reasons.join(", ")}`
          : null,
      ]
        .filter(Boolean)
        .join("\n")
    : null;

  const lead = await db
    .schema("crm")
    .from("leads")
    .insert({
      owner_company_id: companyId,
      lead_name: (
        partnerPotential.flagged
          ? `[น่าชวนพาร์ทเนอร์] ${input.customerName}`
          : input.customerName
      ).slice(0, 200),
      contact_name: input.customerName.slice(0, 200),
      contact_phone: input.phone.slice(0, 40),
      ...(customerEmail ? { contact_email: customerEmail.slice(0, 160) } : {}),
      ...(leadNotes ? { notes: leadNotes } : {}),
      source: sourceCode,
      stage: "new",
      estimated_value: input.grandTotal,
    })
    .select("id")
    .single();
  if (lead.error) throw new Error(lead.error.message);

  const deal = await db
    .schema("crm")
    .from("deals")
    .insert({
      owner_company_id: companyId,
      deal_name: `${sourceLabel} · ${input.orderNumber}`.slice(0, 200),
      deal_type: "standard",
      stage: input.paid ? "payment_confirmed" : "payment_pending",
      deal_source: "web_self_service",
      source_ref: input.orderNumber,
      lead_id: lead.data.id,
      customer_id: customerId,
      estimated_value: input.grandTotal,
      meta: {
        origin: "wp_storefront",
        origin_label: sourceLabel,
        customer_segment: isRetail ? "retail" : "dealer",
        partner_potential: partnerPotential.flagged,
        partner_potential_reasons: partnerPotential.reasons,
        retail_order_count: isRetail ? retailOrderCount : null,
        retail_total_spent: isRetail ? retailTotalSpent : null,
        customer_name: input.customerName,
        customer_phone: input.phone,
        customer_email: customerEmail,
        shipping_address: input.shippingAddress ?? null,
        shop_fulfillment_status: input.paid ? "awaiting_prep" : "pending_payment",
        shop_order_id: input.orderId,
        shop_order_number: input.orderNumber,
        lines: input.lines.map((line) => ({
          sku: line.sku,
          name: line.name,
          qty: line.qty,
          unit_price: line.unitPrice,
          line_total: line.lineTotal,
          master_product_id: line.sku
            ? (productIdBySku.get(line.sku) ?? null)
            : null,
          width_mm: line.widthMm ?? null,
          height_mm: line.heightMm ?? null,
          billable_qty: line.billableQty ?? null,
          price_tier: line.priceTier ?? null,
          options: line.options ?? null,
        })),
      },
    })
    .select("id")
    .single();
  if (deal.error) {
    await db.schema("crm").from("leads").delete().eq("id", lead.data.id);
    throw new Error(deal.error.message);
  }
  return { id: deal.data.id as string, originLabel: sourceLabel };
}

/** After the customer uploads a slip, flag the ERP shop-order deal so sales sees "รอตรวจสลิป". */
export async function markStorefrontDealSlipUploaded(
  shop: ShopClient,
  orderId: string,
): Promise<void> {
  try {
    const { data } = await shop
      .from("orders")
      .select("metadata")
      .eq("id", orderId)
      .maybeSingle();
    const dealId = (data?.metadata as Record<string, unknown> | null)?.erp_deal_id;
    if (typeof dealId !== "string" || !dealId) return;

    const db = erpAdmin();
    const deal = await db
      .schema("crm")
      .from("deals")
      .select("meta")
      .eq("id", dealId)
      .maybeSingle();
    if (deal.error) throw new Error(deal.error.message);
    const meta = {
      ...((deal.data?.meta as Record<string, unknown> | null) ?? {}),
      slip_uploaded: true,
      slip_uploaded_at: new Date().toISOString(),
    };
    const updated = await db.schema("crm").from("deals").update({ meta }).eq("id", dealId);
    if (updated.error) throw new Error(updated.error.message);
  } catch (error) {
    const message = error instanceof Error ? error.message : "mark slip failed";
    console.error("[wp-storefront-deal] slip", message);
  }
}
