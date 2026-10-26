import type { SupabaseClient } from "@supabase/supabase-js";

import { UPLOAD_MAX_BYTES } from "@/lib/upload-validation";

export const PARTNER_INQUIRY_TYPES = ["dealer", "factory-visit"] as const;
export type PartnerInquiryType = (typeof PARTNER_INQUIRY_TYPES)[number];

export const PARTNER_FILES_BUCKET = "wpall-retail-partner-files";
const FILE_URL_TTL_SEC = 60 * 60;
const LIST_LIMIT = 100;

export function isPartnerInquiryType(
  value: string | undefined,
): value is PartnerInquiryType {
  return PARTNER_INQUIRY_TYPES.includes(value as PartnerInquiryType);
}

export type PartnerInquiryInput = {
  inquiryType: PartnerInquiryType;
  userId?: string | null;
  companyName?: string;
  name: string;
  jobTitle?: string;
  phone?: string;
  email?: string;
  lineId?: string;
  note?: string;
  sourceUrl?: string;
  taxId?: string;
  visitDate?: string;
  visitSession?: string;
  visitorCount?: number;
  visitSites?: string[];
  purpose?: string;
  productInterest?: string;
  /** Every answer as "label: value" lines, so fields added to the form later still show in LIFF. */
  summary?: string;
  nationality?: string;
  addressCountry?: string;
  addressProvince?: string;
  addressDistrict?: string;
  addressSubdistrict?: string;
  addressCity?: string;
  addressPostal?: string;
  addressLine?: string;
  attachments?: PartnerInquiryAttachment[];
  profileFile?: PartnerUploadFile;
  /** Extra company papers such as ภพ.20. Stored with the business card, not in the note. */
  documentFiles?: PartnerUploadFile[];
};

export type PartnerUploadFile = {
  name: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  dataBase64: string;
};

export type PartnerInquiryAttachment = {
  path: string;
  name: string;
  mimeType?: string;
  size?: number;
};

export type PartnerInquiry = {
  id: string;
  inquiryType: PartnerInquiryType;
  companyName: string | null;
  contactName: string;
  jobTitle: string | null;
  phone: string | null;
  email: string | null;
  lineId: string | null;
  note: string | null;
  details: Record<string, unknown>;
  createdAt: string;
  contactedAt: string | null;
  contactedBy: string | null;
  contactNote: string | null;
};

export type PartnerInquiryListItem = Pick<
  PartnerInquiry,
  | "id"
  | "inquiryType"
  | "companyName"
  | "contactName"
  | "phone"
  | "createdAt"
  | "contactedBy"
>;

export type PartnerInquiryDetail = PartnerInquiry & {
  sourceUrl: string | null;
  files: Array<{ name: string; mimeType: string | null; url: string }>;
};

const CONTACT_COLUMNS = "contacted_at, contacted_by, contact_note";
const DETAIL_COLUMNS = `id, inquiry_type, company_name, contact_name, job_title, phone, email, line_id, note, details, attachments, source_url, created_at, ${CONTACT_COLUMNS}`;
const CONTACT_NOTE_MAX = 500;

type InquiryRow = {
  id: string;
  inquiry_type: PartnerInquiryType;
  company_name: string | null;
  contact_name: string;
  job_title: string | null;
  phone: string | null;
  email: string | null;
  line_id: string | null;
  note: string | null;
  details: Record<string, unknown> | null;
  attachments?: PartnerInquiryAttachment[] | null;
  source_url?: string | null;
  created_at: string;
  contacted_at?: string | null;
  contacted_by?: string | null;
  contact_note?: string | null;
};

function blankToNull(value: string | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

const PROFILE_MIME_EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

function decodeBase64(value: string, label: string): Uint8Array {
  const cleaned = value.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error(`ไฟล์${label}ไม่ถูกต้อง`);
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function storePartnerFile(
  supabase: SupabaseClient,
  file: PartnerUploadFile,
  folder: "profiles" | "documents",
): Promise<PartnerInquiryAttachment> {
  const label = folder === "profiles" ? "นามบัตร" : "เอกสาร";
  const bytes = decodeBase64(file.dataBase64, label);
  if (bytes.byteLength === 0 || bytes.byteLength > UPLOAD_MAX_BYTES) {
    throw new Error(`ไฟล์${label}ต้องไม่เกิน 5MB`);
  }
  const ext = PROFILE_MIME_EXT[file.mimeType];
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(PARTNER_FILES_BUCKET)
    .upload(path, new Blob([bytes as BlobPart], { type: file.mimeType }), {
      contentType: file.mimeType,
      upsert: false,
    });
  if (error) {
    console.error("[partner-inquiry] file upload failed", error);
    throw new Error(`อัปโหลด${label}ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง`);
  }
  const name = file.name.replace(/[^\w.\- ()\u0E00-\u0E7F]/g, "").slice(0, 120);
  return {
    path,
    name: name || `${folder}.${ext}`,
    mimeType: file.mimeType,
    size: bytes.byteLength,
  };
}

function toInquiry(row: InquiryRow): PartnerInquiry {
  return {
    id: row.id,
    inquiryType: row.inquiry_type,
    companyName: row.company_name,
    contactName: row.contact_name,
    jobTitle: row.job_title,
    phone: row.phone,
    email: row.email,
    lineId: row.line_id,
    note: row.note,
    details: row.details ?? {},
    createdAt: row.created_at,
    contactedAt: row.contacted_at ?? null,
    contactedBy: row.contacted_by ?? null,
    contactNote: row.contact_note ?? null,
  };
}

/**
 * Names sales can pick as the owner, from `PARTNER_SALES_PICKERS` (comma separated)
 * so the team list changes without a code release.
 */
export function partnerSalesPickers(): string[] {
  return (process.env.PARTNER_SALES_PICKERS ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

export type MarkContactedResult =
  | { ok: true; inquiry: PartnerInquiry }
  | {
      ok: false;
      reason: "not_found" | "already_contacted";
      contactedBy?: string;
    };

/** First tap wins, so two salespeople cannot both claim the same applicant. */
export async function markPartnerInquiryContacted(
  supabase: SupabaseClient,
  input: { id: string; contactedBy: string; lineUserId: string; note?: string },
): Promise<MarkContactedResult> {
  const note = input.note?.trim().slice(0, CONTACT_NOTE_MAX) || null;
  const { data, error } = await supabase
    .from("partner_inquiries")
    .update({
      contacted_at: new Date().toISOString(),
      contacted_by: input.contactedBy,
      contacted_by_line_user_id: input.lineUserId,
      contact_note: note,
    })
    .eq("id", input.id)
    .is("contacted_at", null)
    .select(
      `id, inquiry_type, company_name, contact_name, job_title, phone, email, line_id, note, details, created_at, ${CONTACT_COLUMNS}`,
    )
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (data) return { ok: true, inquiry: toInquiry(data as InquiryRow) };

  const { data: existing } = await supabase
    .from("partner_inquiries")
    .select("contacted_by")
    .eq("id", input.id)
    .maybeSingle();
  if (!existing) return { ok: false, reason: "not_found" };
  return {
    ok: false,
    reason: "already_contacted",
    contactedBy: (existing.contacted_by as string | null) ?? undefined,
  };
}

export async function createPartnerInquiry(
  supabase: SupabaseClient,
  input: PartnerInquiryInput,
): Promise<PartnerInquiry> {
  const uploaded = input.profileFile
    ? [await storePartnerFile(supabase, input.profileFile, "profiles")]
    : [];
  for (const file of input.documentFiles ?? []) {
    uploaded.push(await storePartnerFile(supabase, file, "documents"));
  }
  const details = Object.fromEntries(
    Object.entries({
      taxId: input.taxId,
      visitDate: input.visitDate,
      visitSession: input.visitSession,
      visitorCount: input.visitorCount,
      visitSites: input.visitSites,
      purpose: input.purpose,
      productInterest: input.productInterest,
      summary: input.summary,
      nationality: input.nationality,
      addressCountry: input.addressCountry,
      addressProvince: input.addressProvince,
      addressDistrict: input.addressDistrict,
      addressSubdistrict: input.addressSubdistrict,
      addressCity: input.addressCity,
      addressPostal: input.addressPostal,
      addressLine: input.addressLine,
    }).filter(([, value]) => value !== undefined && value !== ""),
  );

  const { data, error } = await supabase
    .from("partner_inquiries")
    .insert({
      inquiry_type: input.inquiryType,
      user_id: input.userId ?? null,
      company_name: blankToNull(input.companyName),
      contact_name: input.name.trim(),
      job_title: blankToNull(input.jobTitle),
      phone: blankToNull(input.phone),
      email: blankToNull(input.email),
      line_id: blankToNull(input.lineId),
      note: blankToNull(input.note),
      details,
      attachments: [...uploaded, ...(input.attachments ?? [])],
      source_url: blankToNull(input.sourceUrl),
    })
    .select(
      "id, inquiry_type, company_name, contact_name, job_title, phone, email, line_id, note, details, created_at",
    )
    .single();

  if (error) throw new Error(error.message);
  return toInquiry(data as InquiryRow);
}

export async function listPartnerInquiries(
  supabase: SupabaseClient,
): Promise<PartnerInquiryListItem[]> {
  const { data, error } = await supabase
    .from("partner_inquiries")
    .select(
      "id, inquiry_type, company_name, contact_name, phone, created_at, contacted_by",
    )
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    inquiryType: row.inquiry_type as PartnerInquiryType,
    companyName: row.company_name as string | null,
    contactName: row.contact_name as string,
    phone: row.phone as string | null,
    createdAt: row.created_at as string,
    contactedBy: row.contacted_by as string | null,
  }));
}

export async function getPartnerInquiry(
  supabase: SupabaseClient,
  id: string,
): Promise<PartnerInquiryDetail | null> {
  const { data, error } = await supabase
    .from("partner_inquiries")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as InquiryRow;
  const attachments = Array.isArray(row.attachments) ? row.attachments : [];
  const files = await Promise.all(
    attachments
      .filter((file) => typeof file?.path === "string" && file.path)
      .map(async (file) => {
        const { data: signed } = await supabase.storage
          .from(PARTNER_FILES_BUCKET)
          .createSignedUrl(file.path, FILE_URL_TTL_SEC);
        return signed?.signedUrl
          ? {
              name: file.name || file.path.split("/").pop() || "file",
              mimeType: file.mimeType ?? null,
              url: signed.signedUrl,
            }
          : null;
      }),
  );

  return {
    ...toInquiry(row),
    sourceUrl: row.source_url ?? null,
    files: files.filter((file) => file !== null),
  };
}
