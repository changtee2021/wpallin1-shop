import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { ProductOptionGroupDto, SelectedProductOptions } from "@/domain/product-options";

export type WscCustomQuote = {
  widthMm: number;
  heightMm: number;
  billableQty: number;
  unitPrice: number;
  lineSubtotal: number;
  vatAmount: number;
  lineTotal: number;
  priceTier: string;
  optionLabels: Record<string, string>;
};

const WIDTH_MAX_CM = 300;
const HEIGHT_MAX_CM = 420;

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

function limitsFor(sku: string) {
  if (sku === "WSC-SF-BLIND-WOOD") {
    return { widthMin: 45, heightMin: 50, widthMax: WIDTH_MAX_CM, heightMax: HEIGHT_MAX_CM };
  }
  if (sku.toUpperCase() === "CTM-SF-SEWING") {
    return { widthMin: 80, heightMin: 50, widthMax: 1200, heightMax: 290 };
  }
  return { widthMin: 40, heightMin: 30, widthMax: WIDTH_MAX_CM, heightMax: HEIGHT_MAX_CM };
}

/** Wood blinds use width_mm groups. Sewing stores centimetres on the snapshot. */
export function needsWscSizeQuote(
  sku: string | null | undefined,
  groups: Array<{ groupKey: string }>,
): boolean {
  return (
    (sku ?? "").toUpperCase() === "CTM-SF-SEWING" ||
    groups.some((group) => group.groupKey === "width_mm")
  );
}

function centimeters(selected: SelectedProductOptions, key: string) {
  const raw = Number(String(selected[key] ?? "").replace(/,/g, ""));
  if (!Number.isFinite(raw) || raw <= 0) return null;
  return raw;
}

function money(value: number) {
  return Math.round(value * 100) / 100;
}

async function approvedCustomerId(shop: SupabaseClient, userId: string, companyId: string) {
  const profile = await shop
    .from("profiles")
    .select("company_tax_id")
    .eq("id", userId)
    .maybeSingle();
  if (profile.error) throw new Error(profile.error.message);
  const tax = taxDigits(profile.data?.company_tax_id);
  if (tax.length !== 13) {
    throw new Error("บัญชีนี้ยังไม่มีเลขผู้เสียภาษีที่ใช้เปิดดีล");
  }
  const db = erpAdmin();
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
  if (!ids.length) throw new Error("ไม่พบตัวแทนนี้ใน ERP");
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
  const customerId = settings.data?.customer_id as string | undefined;
  if (!customerId) throw new Error("ตัวแทนนี้ยังไม่ได้รับอนุมัติให้สั่งซื้อ");
  return customerId;
}

/**
 * WHY: WP ALL custom blinds are the same WSC products. The payable amount
 * has to come from sales._wsc_cart_line_pricing, not the flat shop price.
 * The form collects centimetres, matching the WSC configurator.
 */
export async function quoteWscCustomLine(
  shop: SupabaseClient,
  userId: string,
  input: {
    productId: string;
    sku: string;
    groups: ProductOptionGroupDto[];
    selected: SelectedProductOptions;
    qty: number;
  },
): Promise<WscCustomQuote> {
  const widthCm =
    centimeters(input.selected, "width_mm") ??
    centimeters(input.selected, "order_width_cm");
  const heightCm =
    centimeters(input.selected, "height_mm") ??
    centimeters(input.selected, "order_height_cm");
  const limits = limitsFor(input.sku);
  if (widthCm == null || heightCm == null) {
    throw new Error("ใส่ความกว้างและความสูงเป็นเซนติเมตร");
  }
  if (widthCm < limits.widthMin || widthCm > limits.widthMax) {
    throw new Error(`ความกว้างต้องอยู่ระหว่าง ${limits.widthMin} ถึง ${limits.widthMax} ซม.`);
  }
  if (heightCm < limits.heightMin || heightCm > limits.heightMax) {
    throw new Error(`ความสูงต้องอยู่ระหว่าง ${limits.heightMin} ถึง ${limits.heightMax} ซม.`);
  }
  const qty = Math.max(1, Math.round(input.qty));
  const widthMm = Math.round(widthCm * 10);
  const heightMm = Math.round(heightCm * 10);

  const attributes: Record<string, string> = {};
  const optionLabels: Record<string, string> = {};
  for (const group of input.groups) {
    if (
      group.groupKey === "width_mm" ||
      group.groupKey === "height_mm" ||
      group.groupKey === "order_width_cm" ||
      group.groupKey === "order_height_cm"
    ) {
      continue;
    }
    const picked = input.selected[group.groupKey];
    if (!picked) continue;
    const choice = group.choices.find((item) => item.key === picked);
    optionLabels[group.groupLabel] = choice?.label ?? picked;
    if (!choice?.id) continue;
    attributes[group.groupKey] = choice.id;
  }
  if (input.selected.sewing_type) optionLabels["แบบ"] = input.selected.sewing_type;
  if (input.selected.style) optionLabels["การเปิด"] = input.selected.style;
  if (input.selected.fabric) optionLabels["รหัสผ้า"] = input.selected.fabric;
  if (input.selected.fabric_width) {
    optionLabels["หน้าผ้า"] = `${input.selected.fabric_width} ซม.`;
  }

  const db = erpAdmin();
  const company = await db
    .schema("master")
    .from("companies")
    .select("id")
    .eq("company_code", "WSC")
    .maybeSingle();
  if (company.error) throw new Error(company.error.message);
  const wscCompanyId = company.data?.id as string | undefined;
  if (!wscCompanyId) throw new Error("ไม่พบบริษัท WSC");

  const wpall = await db
    .schema("master")
    .from("companies")
    .select("id")
    .eq("company_code", "WPALL")
    .maybeSingle();
  if (wpall.error) throw new Error(wpall.error.message);
  const wpallId = wpall.data?.id as string | undefined;
  if (!wpallId) throw new Error("ไม่พบบริษัท WPALL");
  const customerId = await approvedCustomerId(shop, userId, wpallId);

  const priced = await db.schema("sales").rpc("_wsc_cart_line_pricing", {
    p_company_id: wscCompanyId,
    p_customer_id: customerId,
    p_product_id: input.productId,
    p_width_mm: widthMm,
    p_height_mm: heightMm,
    p_selected_attributes: attributes,
    p_quantity: qty,
  });
  if (priced.error) {
    if (priced.error.message.includes("ERR_WSC_NO_PRICE")) {
      throw new Error("ยังไม่มีราคาขายของสินค้านี้ในสมุดราคา");
    }
    throw new Error("คิดราคาตามขนาดไม่สำเร็จ");
  }
  const row = (Array.isArray(priced.data) ? priced.data[0] : priced.data) as
    | { billable_qty?: number | string; unit_price?: number | string; line_total?: number | string; price_tier?: string }
    | undefined;
  const lineSubtotal = Number(row?.line_total ?? 0);
  if (!(lineSubtotal > 0)) throw new Error("ยังไม่มีราคาขายของสินค้านี้ในสมุดราคา");
  const vatAmount = money(lineSubtotal * 0.07);
  const lineTotal = money(lineSubtotal + vatAmount);
  return {
    widthMm,
    heightMm,
    billableQty: Number(row?.billable_qty ?? 0),
    unitPrice: money(lineTotal / qty),
    lineSubtotal,
    vatAmount,
    lineTotal,
    priceTier: String(row?.price_tier ?? ""),
    optionLabels,
  };
}
