import {
  buildScanInvoiceBody,
  readClientToken,
  readCreatedInvoice,
  readInvoiceSettlement,
  readPeakResDesc,
} from "./peak-payment.logic";

export type PeakRuntime = {
  baseUrl: string;
  connectId: string;
  password: string;
  userToken: string;
  contactCode: string;
  live: boolean;
};

type TokenCache = { token: string; expiresAt: number };
let clientTokenCache: TokenCache | null = null;

export function readPeakRuntime(): PeakRuntime | null {
  if (process.env.INTEGRATIONS_ENABLED === "false") return null;
  if (process.env.PEAK_SCAN_ENABLED !== "true") return null;
  const baseUrl = process.env.PEAK_API_BASE_URL?.trim().replace(/\/$/, "");
  const connectId = process.env.PEAK_CONNECT_ID?.trim();
  const password = process.env.PEAK_CONNECT_KEY?.trim();
  const userToken = process.env.PEAK_USER_TOKEN_WP?.trim();
  if (!baseUrl || !connectId || !password || !userToken) return null;
  let host = "";
  try {
    host = new URL(baseUrl).hostname;
  } catch {
    return null;
  }
  return {
    baseUrl,
    connectId,
    password,
    userToken,
    contactCode: process.env.PEAK_CONTACT_CODE?.trim() || "WPSHOP",
    live: host === "api.peakaccount.com",
  };
}

function timestampUtc(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const mm = String(now.getUTCMinutes()).padStart(2, "0");
  const ss = String(now.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}${hh}${mm}${ss}`;
}

async function hmacSha1Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message),
  );
  return [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function peakFetch(
  runtime: PeakRuntime,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; clientToken?: string },
): Promise<unknown> {
  const stamp = timestampUtc();
  const signature = await hmacSha1Hex(runtime.connectId, stamp);
  const headers: Record<string, string> = {
    "Time-Stamp": stamp,
    "Time-Signature": signature,
    "User-Token": runtime.userToken,
    Accept: "application/json",
  };
  if (init.clientToken) headers["Client-Token"] = init.clientToken;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${runtime.baseUrl}${path}`, {
    method: init.method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Peak ${path} ไม่ใช่ JSON (${res.status})`);
  }
  if (!res.ok) {
    const desc = readPeakResDesc(json);
    throw new Error(desc?.desc || `Peak ${path} HTTP ${res.status}`);
  }
  return json;
}

async function getClientToken(runtime: PeakRuntime): Promise<string> {
  const now = Date.now();
  if (clientTokenCache && clientTokenCache.expiresAt > now) {
    return clientTokenCache.token;
  }
  const body = await peakFetch(runtime, "/ClientToken", {
    method: "POST",
    body: {
      PeakClientToken: {
        connectId: runtime.connectId,
        password: runtime.password,
      },
    },
  });
  const desc = readPeakResDesc(body);
  if (desc && desc.code !== "200") {
    throw new Error(desc.desc || "ขอ Client Token ไม่สำเร็จ");
  }
  const token = readClientToken(body);
  if (!token) throw new Error("Peak ไม่ได้ส่ง Client Token");
  clientTokenCache = { token, expiresAt: now + 23 * 60 * 60 * 1000 };
  return token;
}

async function ensureShopContact(runtime: PeakRuntime, clientToken: string) {
  const body = await peakFetch(runtime, "/Contacts", {
    method: "POST",
    clientToken,
    body: {
      PeakContacts: {
        contacts: [
          {
            name: "ลูกค้าร้าน WP",
            type: 5,
            code: runtime.contactCode,
          },
        ],
      },
    },
  });
  const desc = readPeakResDesc(body);
  if (!desc || desc.code === "200") return;
  const text = desc.desc.toLowerCase();
  if (text.includes("exist") || text.includes("duplicate") || text.includes("ซ้ำ")) {
    return;
  }
  throw new Error(desc.desc || "สร้างผู้ติดต่อ Peak ไม่สำเร็จ");
}

async function postScanInvoice(
  runtime: PeakRuntime,
  clientToken: string,
  input: { orderNumber: string; grandTotal: number; taxInvoice: boolean },
) {
  const body = await peakFetch(runtime, "/Invoices", {
    method: "POST",
    clientToken,
    body: buildScanInvoiceBody({
      orderNumber: input.orderNumber,
      grandTotal: input.grandTotal,
      contactCode: runtime.contactCode,
      taxInvoice: input.taxInvoice,
    }),
  });
  const desc = readPeakResDesc(body);
  if (desc && desc.code !== "200") {
    throw new Error(desc.desc || "สร้างใบ Peak ไม่สำเร็จ");
  }
  const created = readCreatedInvoice(body);
  const url = created?.onlineViewLink ?? created?.documentLink ?? null;
  if (!created || !url) throw new Error("Peak ไม่ได้ส่งลิงก์เอกสาร");
  return created;
}

export async function createPeakScanInvoice(
  runtime: PeakRuntime,
  input: { orderNumber: string; grandTotal: number },
): Promise<{
  id: string;
  code: string;
  url: string;
  live: boolean;
  amount: number;
}> {
  const clientToken = await getClientToken(runtime);
  await ensureShopContact(runtime, clientToken);
  const amount = Math.round(input.grandTotal * 100) / 100;
  let created;
  try {
    created = await postScanInvoice(runtime, clientToken, {
      ...input,
      grandTotal: amount,
      taxInvoice: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (!message.includes("isTaxInvoice must be 0")) throw err;
    created = await postScanInvoice(runtime, clientToken, {
      ...input,
      grandTotal: amount,
      taxInvoice: false,
    });
  }
  const url = created.onlineViewLink ?? created.documentLink;
  if (!url) throw new Error("Peak ไม่ได้ส่งลิงก์เอกสาร");
  return {
    id: created.id,
    code: created.code,
    url,
    live: runtime.live,
    amount,
  };
}

export async function getPeakInvoice(
  runtime: PeakRuntime,
  invoiceId: string,
): Promise<ReturnType<typeof readInvoiceSettlement>> {
  const clientToken = await getClientToken(runtime);
  const body = await peakFetch(
    runtime,
    `/Invoices?id=${encodeURIComponent(invoiceId)}`,
    { method: "GET", clientToken },
  );
  const desc = readPeakResDesc(body);
  if (desc && desc.code !== "200") {
    throw new Error(desc.desc || "อ่านใบ Peak ไม่สำเร็จ");
  }
  return readInvoiceSettlement(body);
}
