export type PeakPayDto = {
  invoiceId: string;
  invoiceCode: string;
  url: string;
  live: boolean;
  amount: number;
};

export function peakBangkokDate(now = new Date(), plusDays = 0): string {
  const shifted = new Date(now.getTime() + plusDays * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted);
  return parts.replaceAll("-", "");
}

export function moneyEquals(a: number, b: number): boolean {
  return Math.round(a * 100) === Math.round(b * 100);
}

function toMoney(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function buildScanInvoiceBody(input: {
  orderNumber: string;
  grandTotal: number;
  contactCode: string;
  now?: Date;
  taxInvoice?: boolean;
}): Record<string, unknown> {
  const amount = Math.round(input.grandTotal * 100) / 100;
  const reference = input.orderNumber.replace(/\s+/g, "").slice(0, 32);
  const taxInvoice = input.taxInvoice !== false;
  return {
    PeakInvoices: {
      invoices: [
        {
          issuedDate: peakBangkokDate(input.now, 0),
          dueDate: peakBangkokDate(input.now, 7),
          contactCode: input.contactCode,
          reference,
          remark: `WP shop ${reference}`.slice(0, 1000),
          status: "Approve",
          taxStatus: taxInvoice ? 1 : 0,
          isTaxInvoice: taxInvoice ? 1 : 0,
          products: [
            {
              description: `คำสั่งซื้อ ${reference}`.slice(0, 1000),
              quantity: 1,
              price: amount,
              vatType: taxInvoice ? 3 : 1,
            },
          ],
        },
      ],
    },
  };
}

function walk(node: unknown, visit: (row: Record<string, unknown>) => void) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, visit);
    return;
  }
  const row = node as Record<string, unknown>;
  visit(row);
  for (const value of Object.values(row)) walk(value, visit);
}

function httpUrl(value: unknown): string | null {
  return typeof value === "string" && /^https?:\/\//i.test(value) ? value : null;
}

export function readCreatedInvoice(body: unknown): {
  id: string;
  code: string;
  onlineViewLink: string | null;
  documentLink: string | null;
} | null {
  let found: {
    id: string;
    code: string;
    onlineViewLink: string | null;
    documentLink: string | null;
  } | null = null;
  walk(body, (row) => {
    if (found) return;
    const id = typeof row.id === "string" ? row.id : "";
    const code = typeof row.code === "string" ? row.code : "";
    const onlineViewLink = httpUrl(row.onlineViewLink);
    const documentLink = httpUrl(row.documentLink);
    if (id && code && (onlineViewLink || documentLink || code.startsWith("IV"))) {
      found = { id, code, onlineViewLink, documentLink };
    }
  });
  return found;
}

export function readPeakResDesc(body: unknown): { code: string; desc: string } | null {
  let found: { code: string; desc: string } | null = null;
  walk(body, (row) => {
    if (typeof row.resCode !== "string") return;
    const next = {
      code: row.resCode,
      desc: typeof row.resDesc === "string" ? row.resDesc : "",
    };
    if (!found || (found.code === "200" && next.code !== "200")) found = next;
  });
  return found;
}

export function readClientToken(body: unknown): string | null {
  let token: string | null = null;
  walk(body, (row) => {
    if (token) return;
    if (typeof row.token === "string" && row.token.length >= 20) token = row.token;
  });
  return token;
}

export function readInvoiceSettlement(body: unknown): {
  status: string;
  netAmount: number | null;
  remainAmount: number | null;
} | null {
  let found: {
    status: string;
    netAmount: number | null;
    remainAmount: number | null;
  } | null = null;
  walk(body, (row) => {
    if (found) return;
    const netAmount = toMoney(row.netAmount);
    const remainAmount = toMoney(row.remainAmount ?? row.remain);
    if (netAmount == null && remainAmount == null) return;
    if (typeof row.status !== "string" && typeof row.status !== "number") return;
    found = {
      status: String(row.status),
      netAmount,
      remainAmount,
    };
  });
  return found;
}

export function invoiceIsSettled(input: {
  status: string;
  netAmount: number | null;
  remainAmount: number | null;
  expectedAmount: number;
}): boolean {
  if (input.netAmount == null || !moneyEquals(input.netAmount, input.expectedAmount)) {
    return false;
  }
  const status = input.status.trim().toLowerCase();
  if (
    status === "draft" ||
    status === "void" ||
    status === "voided" ||
    status === "1" ||
    status === "2"
  ) {
    return false;
  }
  if (status === "5" || status === "paid" || status.includes("paid")) return true;
  const remain = input.remainAmount;
  return (
    remain != null &&
    moneyEquals(remain, 0) &&
    (status === "approve" || status === "approved" || status === "3" || status === "4")
  );
}

export function readStoredPeakPay(metadata: unknown): PeakPayDto | null {
  if (!metadata || typeof metadata !== "object") return null;
  const peak = (metadata as { peakPay?: unknown }).peakPay;
  if (!peak || typeof peak !== "object") return null;
  const row = peak as Record<string, unknown>;
  const url = httpUrl(row.url);
  const invoiceCode = typeof row.invoiceCode === "string" ? row.invoiceCode : "";
  const invoiceId = typeof row.invoiceId === "string" ? row.invoiceId : "";
  const amount = toMoney(row.amount);
  if (!url || !invoiceCode || !invoiceId || amount == null) return null;
  return {
    invoiceId,
    invoiceCode,
    url,
    live: row.live === true,
    amount,
  };
}
