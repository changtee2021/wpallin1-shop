import type { OrderLineInput } from "@/lib/order-share";

const TEMPLATE_FILENAME = "WPALL-order-template.xlsx";

const SKU_HEADERS = new Set([
  "sku",
  "รหัส",
  "รหัสสินค้า",
  "สินค้า",
  "product",
  "item",
]);
const QTY_HEADERS = new Set([
  "qty",
  "quantity",
  "จำนวน",
  "qty.",
  "จำนวนสั่ง",
]);

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "object") {
    const rec = value as { v?: unknown; w?: unknown };
    if (rec.v != null) return String(rec.v).trim();
    if (rec.w != null) return String(rec.w).trim();
    return "";
  }
  const text = String(value).trim();
  return text === "[object Object]" ? "" : text;
}

function cellQty(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(1, Math.floor(value));
  }
  const parsed = Number.parseInt(cellText(value).replace(/,/g, ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function isHeaderSku(text: string): boolean {
  return SKU_HEADERS.has(text.toLowerCase());
}

function isHeaderQty(text: string): boolean {
  return QTY_HEADERS.has(text.toLowerCase());
}

export function rowsToOrderLines(rows: unknown[][]): OrderLineInput[] {
  if (!rows.length) return [];

  let skuCol = 0;
  let qtyCol = 1;
  let start = 0;
  const first = (rows[0] ?? []).map(cellText);
  const skuIdx = first.findIndex(isHeaderSku);
  const qtyIdx = first.findIndex(isHeaderQty);
  if (skuIdx >= 0) {
    skuCol = skuIdx;
    qtyCol = qtyIdx >= 0 ? qtyIdx : skuIdx + 1;
    start = 1;
  }

  const lines: OrderLineInput[] = [];
  for (const row of rows.slice(start)) {
    const sku = cellText(row?.[skuCol]);
    if (!sku || isHeaderSku(sku)) continue;
    if (sku.startsWith("#") || sku.startsWith("ตัวอย่าง")) continue;
    lines.push({ sku, qty: cellQty(row?.[qtyCol]) });
  }
  return lines;
}

async function loadXlsx() {
  return import("xlsx");
}

export async function downloadOrderExcelTemplate() {
  const { fetchOrderExcelCatalog } = await import("@/lib/api.functions");
  const file = await fetchOrderExcelCatalog();
  const binary = atob(file.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.filename || TEMPLATE_FILENAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function parseOrderExcelFile(
  file: File,
): Promise<OrderLineInput[]> {
  const XLSX = await loadXlsx();
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName =
    workbook.SheetNames.find((name) => name === "สั่งสินค้า") ??
    workbook.SheetNames.find((name) => name === "รายการสั่ง") ??
    workbook.SheetNames.find((name) => name !== "วิธีใช้" && name !== "สินค้า") ??
    workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: "",
  }) as unknown[][];
  return rowsToOrderLines(rows);
}
