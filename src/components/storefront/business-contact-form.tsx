import { Link } from "@tanstack/react-router";
import {
  Building2,
  Check,
  Factory,
  FileText,
  Handshake,
  Loader2,
  MapPin,
  Paperclip,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import {
  useMemo,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import {
  EMPTY_CATALOG_ADDRESS,
  PartnerAddressFields,
  formatCatalogAddress,
  type CatalogAddress,
} from "@/components/storefront/partner-address-fields";
import { FieldError } from "@/components/ui/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { countriesForLocale } from "@/data/countries";
import { CATALOG_PRODUCTS, getCatalogProduct } from "@/data/products-catalog";
import { useOptionalAuth } from "@/hooks/use-auth";
import { useT, type Locale } from "@/i18n";
import { submitContactForm } from "@/lib/api.functions";
import { bi, type Bi } from "@/lib/bi";
import { COMMERCE_ENABLED } from "@/lib/features";
import { siteConfig } from "@/lib/site-config";
import {
  CONTACT_FORM_TOPICS,
  PARTNER_BUSINESS_TYPES,
  PARTNER_PRODUCTS,
  VISIT_PURPOSES,
  VISIT_SITES,
  VISIT_SITE_IDS,
  formatBusinessContact,
  isContactTopic,
  todayInputValue,
  topicHint,
  topicLabel,
  type ContactTopic,
  type VisitSession,
  type VisitSiteId,
} from "@/lib/contact-inquiry";
import {
  UPLOAD_ALLOWED_MIME_TYPES,
  UPLOAD_MAX_BYTES,
  UPLOAD_TOTAL_MAX_BYTES,
} from "@/lib/upload-validation";
import { compressImageFile } from "@/lib/compress-image";
import { authServerFnOptions } from "@/lib/server-fn-auth";
import { cn } from "@/lib/utils";

const TOPIC_ICONS = {
  "factory-visit": Factory,
  dealer: Handshake,
} as const;

type FieldErrors = Partial<Record<string, string>>;

/** Topics where we deal with a company, so the company name is required. */
const COMPANY_TOPICS: ContactTopic[] = [
  "project",
  "factory-visit",
  "dealer",
  "profile",
];

type BusinessContactFormProps = {
  initialTopic?: ContactTopic;
  /** Catalogue slug from `/contact?product=` — pre-selects the product of interest. */
  initialProduct?: string;
};

export function BusinessContactForm({
  initialTopic,
  initialProduct,
}: BusinessContactFormProps) {
  const { locale } = useT();
  const pick = (value: Bi) => bi(locale, value);
  const initialProductName = initialProduct
    ? getCatalogProduct(initialProduct)?.name
    : undefined;
  const auth = useOptionalAuth();
  const session = auth?.session ?? null;
  const user = auth?.user ?? null;
  const minDate = useMemo(() => todayInputValue(), []);

  const [inquiryType, setInquiryType] = useState<ContactTopic | "">(
    initialTopic ?? "",
  );
  const [visitSession, setVisitSession] = useState<VisitSession>("morning");
  const [visitSites, setVisitSites] = useState<VisitSiteId[]>([]);
  const [businessTypes, setBusinessTypes] = useState<string[]>([]);
  const [productsSold, setProductsSold] = useState<string[]>([]);
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [documentFiles, setDocumentFiles] = useState<File[]>([]);
  const [nationality, setNationality] = useState("TH");
  const [address, setAddress] = useState<CatalogAddress>(EMPTY_CATALOG_ADDRESS);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const [reference, setReference] = useState<string | null>(null);

  const activeTopicIndex = CONTACT_FORM_TOPICS.findIndex(
    (topic) => topic === inquiryType,
  );
  const isVisit = inquiryType === "factory-visit";
  const isQuote = inquiryType === "quote";
  const isDealer = inquiryType === "dealer";
  const needsCompany =
    inquiryType !== "" && COMPANY_TOPICS.includes(inquiryType);

  function toggleSite(id: VisitSiteId) {
    setVisitSites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleAllSites() {
    setVisitSites((prev) =>
      prev.length === VISIT_SITE_IDS.length ? [] : [...VISIT_SITE_IDS],
    );
  }

  function toggleId(
    list: string[],
    id: string,
    setList: (next: string[]) => void,
  ) {
    setList(
      list.includes(id) ? list.filter((item) => item !== id) : [...list, id],
    );
  }

  const totalTooLargeMessage = bi(locale, {
    th: "ไฟล์รวมกันต้องไม่เกิน 3MB — ลดขนาดไฟล์ PDF หรือแนบน้อยลง",
    en: "All files together must be 3MB or smaller. Use smaller PDFs or fewer files.",
  });

  async function onProfileFile(picked: File | null) {
    setProfileFile(null);
    if (!picked) {
      setErrors((prev) => ({ ...prev, profileFile: undefined }));
      return;
    }
    const file = await compressImageFile(picked);
    const others = documentFiles.reduce((sum, item) => sum + item.size, 0);
    if (file.size + others > UPLOAD_TOTAL_MAX_BYTES) {
      setErrors((prev) => ({ ...prev, profileFile: totalTooLargeMessage }));
      return;
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      setErrors((prev) => ({
        ...prev,
        profileFile: bi(locale, {
          th: "ไฟล์ต้องไม่เกิน 5MB",
          en: "File must be 5MB or smaller",
        }),
      }));
      return;
    }
    if (
      !UPLOAD_ALLOWED_MIME_TYPES.includes(
        file.type as (typeof UPLOAD_ALLOWED_MIME_TYPES)[number],
      )
    ) {
      setErrors((prev) => ({
        ...prev,
        profileFile: bi(locale, {
          th: "ใช้ไฟล์ JPG, PNG, WEBP หรือ PDF",
          en: "Use a JPG, PNG, WEBP, or PDF",
        }),
      }));
      return;
    }
    setErrors((prev) => ({ ...prev, profileFile: undefined }));
    setProfileFile(file);
  }

  async function addDocumentFiles(list: FileList | null) {
    if (!list?.length) return;
    const accepted: File[] = [];
    let error: string | undefined;
    let used =
      (profileFile?.size ?? 0) +
      documentFiles.reduce((sum, item) => sum + item.size, 0);
    for (const picked of Array.from(list)) {
      const file = await compressImageFile(picked);
      if (documentFiles.length + accepted.length >= 5) {
        error = bi(locale, {
          th: "อัปโหลดได้ไม่เกิน 5 ไฟล์",
          en: "Up to 5 files",
        });
        break;
      }
      if (file.size > UPLOAD_MAX_BYTES) {
        error = bi(locale, {
          th: `${file.name} ต้องไม่เกิน 5MB`,
          en: `${file.name} must be 5MB or smaller`,
        });
        continue;
      }
      if (
        !UPLOAD_ALLOWED_MIME_TYPES.includes(
          file.type as (typeof UPLOAD_ALLOWED_MIME_TYPES)[number],
        )
      ) {
        error = bi(locale, {
          th: `${file.name} ใช้ได้เฉพาะ JPG, PNG, WEBP หรือ PDF`,
          en: `${file.name} must be a JPG, PNG, WEBP, or PDF`,
        });
        continue;
      }
      if (used + file.size > UPLOAD_TOTAL_MAX_BYTES) {
        error = totalTooLargeMessage;
        continue;
      }
      used += file.size;
      accepted.push(file);
    }
    if (accepted.length > 0) {
      setDocumentFiles((prev) => [...prev, ...accepted].slice(0, 5));
    }
    setErrors((prev) => ({ ...prev, documentFiles: error }));
  }

  function removeDocumentFile(index: number) {
    setDocumentFiles((prev) => prev.filter((_, item) => item !== index));
    setErrors((prev) => ({ ...prev, documentFiles: undefined }));
  }

  function validate(form: HTMLFormElement): FieldErrors {
    const data = new FormData(form);
    const next: FieldErrors = {};
    const companyName = String(data.get("companyName") ?? "").trim();
    const name = String(data.get("name") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    const pdpa = data.get("pdpaAccepted") === "on";

    if (needsCompany && !companyName)
      next.companyName = bi(locale, {
        th: "กรอกชื่อบริษัท",
        en: "Enter company name",
      });
    if (!name)
      next.name = bi(locale, {
        th: "กรอกชื่อผู้ติดต่อ",
        en: "Enter contact name",
      });
    if (!phone)
      next.phone = bi(locale, {
        th: "กรอกเบอร์โทร",
        en: "Enter a phone number",
      });
    if (!email && !isQuote)
      next.email = bi(locale, { th: "กรอกอีเมล", en: "Enter email" });
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      next.email = bi(locale, {
        th: "รูปแบบอีเมลไม่ถูกต้อง",
        en: "Check the email address",
      });
    }
    if (!inquiryType)
      next.inquiryType = bi(locale, {
        th: "เลือกเรื่องที่ติดต่อ",
        en: "Choose a topic",
      });
    if (inquiryType === "other" && !message) {
      next.message = bi(locale, {
        th: "บอกเพิ่มเติมหน่อย",
        en: "Tell us a bit more",
      });
    }
    if (!pdpa)
      next.pdpaAccepted = bi(locale, {
        th: "กรุณายินยอมนโยบายความเป็นส่วนตัว",
        en: "Please accept the privacy policy",
      });

    if (isVisit) {
      const jobTitle = String(data.get("jobTitle") ?? "").trim();
      const lineId = String(data.get("lineId") ?? "").trim();
      const taxId = String(data.get("taxId") ?? "").replace(/\D/g, "");
      const visitDate = String(data.get("visitDate") ?? "").trim();
      const visitorCount = Number(data.get("visitorCount"));
      const purpose = String(data.get("purpose") ?? "").trim();
      const productInterest = String(data.get("productInterest") ?? "").trim();

      if (!jobTitle)
        next.jobTitle = bi(locale, {
          th: "กรอกตำแหน่ง",
          en: "Enter job title",
        });
      if (!lineId)
        next.lineId = bi(locale, { th: "กรอก LINE ID", en: "Enter LINE ID" });
      if (taxId.length !== 13) {
        next.taxId = bi(locale, {
          th: "กรอกเลข 13 หลัก",
          en: "Enter 13-digit tax or ID number",
        });
      }
      if (!visitDate)
        next.visitDate = bi(locale, { th: "เลือกวันที่", en: "Pick a date" });
      if (!visitorCount || visitorCount < 1) {
        next.visitorCount = bi(locale, {
          th: "กรอกจำนวนผู้เข้าชม",
          en: "Enter visitor count",
        });
      }
      if (visitSites.length === 0) {
        next.visitSites = bi(locale, {
          th: "เลือกสายผลิตอย่างน้อย 1 ที่",
          en: "Pick at least one production line",
        });
      }
      if (!purpose)
        next.purpose = bi(locale, {
          th: "เลือกวัตถุประสงค์",
          en: "Pick a purpose",
        });
      if (!productInterest) {
        next.productInterest = bi(locale, {
          th: "บอกสินค้าที่สนใจ",
          en: "Tell us which products",
        });
      }
    }

    if (isDealer) {
      const lineId = String(data.get("lineId") ?? "").trim();
      const taxId = String(data.get("taxId") ?? "").replace(/\D/g, "");
      const businessTypeOther = String(
        data.get("businessTypeOther") ?? "",
      ).trim();
      const productsSoldOther = String(
        data.get("productsSoldOther") ?? "",
      ).trim();

      if (!lineId)
        next.lineId = bi(locale, { th: "กรอก LINE ID", en: "Enter LINE ID" });
      if (taxId.length !== 13) {
        next.taxId = bi(locale, {
          th: "กรอกเลข 13 หลัก",
          en: "Enter 13-digit tax or ID number",
        });
      }
      if (businessTypes.length === 0) {
        next.businessTypes = bi(locale, {
          th: "เลือกลักษณะธุรกิจอย่างน้อย 1 ข้อ",
          en: "Pick at least one business type",
        });
      }
      if (businessTypes.includes("other") && !businessTypeOther) {
        next.businessTypeOther = bi(locale, {
          th: "ระบุลักษณะธุรกิจ",
          en: "Describe the business type",
        });
      }
      if (productsSold.length === 0) {
        next.productsSold = bi(locale, {
          th: "เลือกสินค้าที่ขายอย่างน้อย 1 ข้อ",
          en: "Pick at least one product",
        });
      }
      if (productsSold.includes("other") && !productsSoldOther) {
        next.productsSoldOther = bi(locale, {
          th: "ระบุสินค้า",
          en: "Name the products",
        });
      }
      if (!nationality) {
        next.nationality = bi(locale, {
          th: "เลือกสัญชาติ",
          en: "Choose a nationality",
        });
      }
      if (address.country === "TH") {
        if (!address.provinceCode) {
          next.addressProvince = bi(locale, {
            th: "เลือกจังหวัด",
            en: "Select a province",
          });
        }
        if (!address.districtCode) {
          next.addressDistrict = bi(locale, {
            th: "เลือกอำเภอ / เขต",
            en: "Select a district",
          });
        }
        if (!address.subdistrictCode) {
          next.addressSubdistrict = bi(locale, {
            th: "เลือกตำบล / แขวง",
            en: "Select a subdistrict",
          });
        }
        if (!address.postalCode) {
          next.addressPostal = bi(locale, {
            th: "รหัสไปรษณีย์จะมากับตำบลที่เลือก",
            en: "Postal code comes from the subdistrict",
          });
        }
      } else {
        if (!address.city.trim()) {
          next.addressCity = bi(locale, {
            th: "กรอกเมือง",
            en: "Enter the city",
          });
        }
        if (!address.postalCode.trim()) {
          next.addressPostal = bi(locale, {
            th: "กรอกรหัสไปรษณีย์",
            en: "Enter the postal code",
          });
        }
      }
      if (!address.line.trim()) {
        next.addressLine = bi(locale, {
          th: "กรอกบ้านเลขที่และถนน",
          en: "Enter the street address",
        });
      }
      if (!profileFile) {
        next.profileFile = bi(locale, {
          th: "แนบนามบัตรหรือโปรไฟล์ 1 ไฟล์",
          en: "Attach one business card or profile file",
        });
      }
      if (documentFiles.length === 0) {
        next.documentFiles = bi(locale, {
          th: "แนบเอกสารอย่างน้อย 1 ไฟล์",
          en: "Attach at least one document",
        });
      }
    }

    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const nextErrors = validate(form);
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const data = new FormData(form);
    if (!isContactTopic(inquiryType)) return;

    let profileFilePayload:
      | {
          name: string;
          mimeType:
            "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
          dataBase64: string;
        }
      | undefined;
    let documentFilePayload:
      | {
          name: string;
          mimeType:
            "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
          dataBase64: string;
        }[]
      | undefined;
    if (isDealer && (profileFile || documentFiles.length > 0)) {
      try {
        if (profileFile) {
          profileFilePayload = await toUploadPayload(profileFile);
        }
        if (documentFiles.length > 0) {
          documentFilePayload = await Promise.all(
            documentFiles.map(toUploadPayload),
          );
        }
      } catch {
        setFormError(
          bi(locale, {
            th: "อ่านไฟล์ไม่สำเร็จ",
            en: "Could not read a file",
          }),
        );
        return;
      }
    }

    const payload = {
      companyName: String(data.get("companyName") ?? "").trim(),
      name: String(data.get("name") ?? "").trim(),
      jobTitle: String(data.get("jobTitle") ?? "").trim() || undefined,
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      lineId: String(data.get("lineId") ?? "").trim() || undefined,
      taxId: String(data.get("taxId") ?? "").replace(/\D/g, "") || undefined,
      inquiryType,
      message: String(data.get("message") ?? "").trim() || undefined,
      officePhone: isDealer
        ? String(data.get("officePhone") ?? "").trim() || undefined
        : undefined,
      website: isDealer
        ? String(data.get("website") ?? "").trim() || undefined
        : undefined,
      nationality: isDealer ? nationality : undefined,
      catalogAddress: isDealer
        ? formatCatalogAddress(address, locale) || undefined
        : undefined,
      addressCountry: isDealer ? address.country : undefined,
      addressProvince: isDealer
        ? address.country === "TH"
          ? address.provinceName
          : address.region.trim() || undefined
        : undefined,
      addressDistrict: isDealer ? address.districtName || undefined : undefined,
      addressSubdistrict: isDealer
        ? address.subdistrictName || undefined
        : undefined,
      addressCity: isDealer ? address.city.trim() || undefined : undefined,
      addressPostal: isDealer
        ? address.postalCode.trim() || undefined
        : undefined,
      addressLine: isDealer ? address.line.trim() || undefined : undefined,
      businessTypes: isDealer ? businessTypes : undefined,
      businessTypeOther: isDealer
        ? String(data.get("businessTypeOther") ?? "").trim() || undefined
        : undefined,
      productsSold: isDealer ? productsSold : undefined,
      productsSoldOther: isDealer
        ? String(data.get("productsSoldOther") ?? "").trim() || undefined
        : undefined,
      profileFileName: profileFilePayload?.name,
      documentFileNames: documentFilePayload?.map((file) => file.name),
      visitDate: isVisit ? String(data.get("visitDate") ?? "") : undefined,
      visitSession: isVisit ? visitSession : undefined,
      visitorCount: isVisit ? Number(data.get("visitorCount")) : undefined,
      visitSites: isVisit ? visitSites : undefined,
      purpose: isVisit ? String(data.get("purpose") ?? "") : undefined,
      productInterest:
        isVisit || isQuote
          ? String(data.get("productInterest") ?? "").trim() || undefined
          : undefined,
    };

    const formatted = formatBusinessContact(payload, locale);

    setSubmitting(true);
    try {
      const result = await submitContactForm({
        data: {
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          subject: formatted.subject,
          message: formatted.message,
          category: "contact",
          sourceUrl: window.location.href,
          companyWebsite: honeypot,
          companyName: payload.companyName,
          jobTitle: payload.jobTitle,
          lineId: payload.lineId,
          taxId: payload.taxId,
          inquiryType: payload.inquiryType,
          visitDate: payload.visitDate,
          visitSession: payload.visitSession,
          visitorCount: payload.visitorCount,
          visitSites: payload.visitSites,
          purpose: payload.purpose,
          productInterest: payload.productInterest,
          officePhone: payload.officePhone,
          website: payload.website,
          nationality: payload.nationality,
          catalogAddress: payload.catalogAddress,
          addressCountry: payload.addressCountry,
          addressProvince: payload.addressProvince,
          addressDistrict: payload.addressDistrict,
          addressSubdistrict: payload.addressSubdistrict,
          addressCity: payload.addressCity,
          addressPostal: payload.addressPostal,
          addressLine: payload.addressLine,
          businessTypes: payload.businessTypes,
          businessTypeOther: payload.businessTypeOther,
          productsSold: payload.productsSold,
          productsSoldOther: payload.productsSoldOther,
          profileFile: profileFilePayload,
          documentFiles: documentFilePayload,
          note: payload.message,
        },
        ...authServerFnOptions(session),
      });
      const shortRef =
        result.referenceId.length > 16
          ? result.referenceId.slice(0, 8)
          : result.referenceId;
      toast.success(
        bi(locale, {
          th: `รับเรื่องแล้ว (Ref: ${shortRef})`,
          en: `Received (Ref: ${shortRef})`,
          "zh-hans": `已收到（编号：${shortRef}）`,
          "zh-hant": `已收到（編號：${shortRef}）`,
        }),
      );
      setReference(shortRef);
      setSubmitted(true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : bi(locale, { th: "ส่งไม่สำเร็จ", en: "Could not send" });
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div
        className="rounded-2xl border border-border bg-white p-6 text-center sm:p-8"
        role="status"
      >
        <svg
          viewBox="0 0 52 52"
          className="success-check mx-auto size-20 text-primary"
          aria-hidden
        >
          <circle cx="26" cy="26" r="24" className="fill-primary/10" />
          <circle
            cx="26"
            cy="26"
            r="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="success-check-ring"
            transform="rotate(-90 26 26)"
          />
          <path
            d="M15 27 l7.5 7.5 L37 19"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="success-check-mark"
          />
        </svg>
        <div className="success-fade-up">
          <h2 className="mt-5 text-xl font-semibold sm:text-2xl">
            {isDealer
              ? bi(locale, {
                  th: "ขอบคุณที่สมัครเป็นพาร์ทเนอร์กับเรา",
                  en: "Thank you for applying to partner with us",
                })
              : bi(locale, {
                  th: "ได้รับคำขอของท่านแล้ว",
                  en: "We received your request",
                })}
          </h2>
          {isDealer ? (
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-foreground sm:text-base">
              {bi(locale, {
                th: "ทางเราจะรีบติดต่อกลับให้เร็วที่สุด และอาจมีการขอเอกสารเพิ่มเติมภายหลัง",
                en: "We will get back to you as soon as possible, and may ask for more documents later.",
              })}
            </p>
          ) : null}
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {isVisit
              ? bi(locale, {
                  th: "คำขอนี้ยังไม่ใช่การยืนยันการนัด — ทีมขายจะติดต่อกลับภายใน 1 วันทำการ เพื่อยืนยันวันเวลา",
                  en: "This is not a confirmed booking yet. The sales team will call back within 1 business day to confirm the date and time.",
                })
              : isDealer
                ? bi(locale, {
                    th: "ระหว่างรอ เปิดดูแคตตาล็อกมู่ลี่ไม้ 2026 ออนไลน์ได้ก่อน",
                    en: "While you wait, you can read the Wooden Blinds Catalog 2026 online.",
                  })
                : bi(locale, {
                    th: "ทีมขาย WP ALL จะติดต่อกลับทางโทร อีเมล หรือ LINE",
                    en: "The WP ALL sales team will get back to you by phone, email, or LINE.",
                  })}
          </p>
          {reference ? (
            <p className="mx-auto mt-4 inline-flex rounded-full bg-muted px-4 py-1.5 text-sm">
              {bi(locale, { th: "เลขอ้างอิง", en: "Reference" })}:{" "}
              <span className="ml-1 font-semibold">{reference}</span>
            </p>
          ) : null}
          {isDealer ? (
            <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2 text-sm leading-relaxed text-muted-foreground">
              <Link
                to="/catalogs/$id"
                params={{ id: "wp-all-wooden-blinds" }}
                className="font-semibold text-primary underline"
              >
                {bi(locale, {
                  th: "แคตตาล็อกมู่ลี่ไม้ออนไลน์",
                  en: "Wooden blinds catalog online",
                })}
              </Link>
              {" · "}
              <a
                href={siteConfig.lineUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline"
              >
                LINE {siteConfig.lineId}
              </a>
            </p>
          ) : null}
          {isQuote ? (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {bi(locale, {
                th: "มีรูปหน้าต่างหรือหน้างาน ส่งให้เราทาง LINE พร้อมเลขอ้างอิงได้เลย",
                en: "Have photos of the windows or the site? Send them to us on LINE with your reference number.",
              })}{" "}
              <a
                href={siteConfig.lineUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline"
              >
                LINE {siteConfig.lineId}
              </a>
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="mt-6 min-h-11"
            onClick={() => {
              setSubmitted(false);
              setReference(null);
              setInquiryType(initialTopic ?? "");
              setVisitSites([]);
              setVisitSession("morning");
              setBusinessTypes([]);
              setProductsSold([]);
              setProfileFile(null);
              setDocumentFiles([]);
              setNationality("TH");
              setAddress(EMPTY_CATALOG_ADDRESS);
              setErrors({});
            }}
          >
            {bi(locale, {
              th: "ส่งข้อความอีกครั้ง",
              en: "Send another message",
            })}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      id="contact-form"
      className="space-y-6 text-left"
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
    >
      <div className="sr-only" aria-hidden>
        <Label htmlFor="biz-company-website">Company website</Label>
        <Input
          id="biz-company-website"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      <fieldset>
        <legend className="text-sm font-semibold">
          {bi(locale, { th: "เรื่องที่ติดต่อ", en: "What can we help with?" })}
          <span className="ml-1 text-destructive">*</span>
        </legend>
        <div
          role="radiogroup"
          aria-label={bi(locale, {
            th: "เรื่องที่ติดต่อ",
            en: "What can we help with?",
          })}
          className="relative mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-0 sm:rounded-full sm:border sm:border-border sm:bg-muted/60 sm:p-1"
        >
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-1 left-1 hidden w-[calc(50%-0.25rem)] rounded-full bg-primary shadow-sm transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none sm:block",
              activeTopicIndex < 0 && "opacity-0",
            )}
            style={{
              transform: `translateX(${Math.max(activeTopicIndex, 0) * 100}%)`,
            }}
          />
          {CONTACT_FORM_TOPICS.map((topic) => {
            const Icon = TOPIC_ICONS[topic];
            const selected = inquiryType === topic;
            return (
              <button
                key={topic}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setInquiryType(topic);
                  setErrors({});
                  setFormError(null);
                }}
                className={cn(
                  "relative z-10 flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-3 py-2 text-center text-sm leading-snug font-semibold transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:border-0",
                  selected
                    ? "bg-primary text-primary-foreground sm:bg-transparent"
                    : "bg-background text-foreground hover:text-primary sm:bg-transparent",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span>{topicLabel(topic, locale)}</span>
              </button>
            );
          })}
        </div>
        {inquiryType ? (
          <p className="mt-2 px-1 text-xs text-muted-foreground">
            {topicHint(inquiryType, locale)}
          </p>
        ) : null}
        <FieldError className="mt-2">{errors.inquiryType}</FieldError>
      </fieldset>

      <section className="space-y-4">
        <SectionTitle icon={UserRound}>
          {bi(locale, { th: "ข้อมูลผู้ติดต่อ", en: "Contact details" })}
        </SectionTitle>
        {isDealer ? null : (
          <Field
            id="companyName"
            name="companyName"
            label={
              needsCompany
                ? bi(locale, {
                    th: "ชื่อบริษัท / องค์กร",
                    en: "Company / organization",
                  })
                : bi(locale, {
                    th: "ชื่อบริษัท / ร้าน (ถ้ามี)",
                    en: "Company / shop (optional)",
                  })
            }
            autoComplete="organization"
            required={needsCompany}
            error={errors.companyName}
          />
        )}
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <Field
            id="name"
            name="name"
            label={bi(locale, { th: "ชื่อผู้ติดต่อ", en: "Contact name" })}
            autoComplete="name"
            required
            defaultValue={(user?.user_metadata?.full_name as string) ?? ""}
            error={errors.name}
          />
          {isDealer ? (
            <div className="space-y-1.5">
              <Label htmlFor="nationality">
                {bi(locale, { th: "สัญชาติ", en: "Nationality" })}
                <span className="ml-1 text-destructive">*</span>
              </Label>
              <select
                id="nationality"
                value={nationality}
                onChange={(event) => setNationality(event.target.value)}
                className="flex h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:text-sm"
              >
                {countriesForLocale(locale).map((country) => (
                  <option key={country.code} value={country.code}>
                    {locale === "th" ? country.th : country.en}
                  </option>
                ))}
              </select>
              <FieldError>{errors.nationality}</FieldError>
            </div>
          ) : (
            <Field
              id="jobTitle"
              name="jobTitle"
              label={bi(locale, { th: "ตำแหน่ง", en: "Job title" })}
              autoComplete="organization-title"
              required={isVisit}
              placeholder={bi(locale, {
                th: "เช่น ผู้จัดการฝ่ายจัดซื้อ",
                en: "e.g. Purchasing manager",
              })}
              error={errors.jobTitle}
            />
          )}
        </div>
        {isDealer ? (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <Field
              id="jobTitle"
              name="jobTitle"
              label={bi(locale, { th: "ตำแหน่ง", en: "Job title" })}
              autoComplete="organization-title"
              placeholder={bi(locale, {
                th: "เช่น ผู้จัดการฝ่ายจัดซื้อ",
                en: "e.g. Purchasing manager",
              })}
              error={errors.jobTitle}
            />
            <Field
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              label={bi(locale, {
                th: "เบอร์โทรผู้ติดต่อ",
                en: "Contact phone",
              })}
              required
              error={errors.phone}
            />
          </div>
        ) : null}
        {isDealer ? null : (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <Field
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              label={bi(locale, { th: "เบอร์โทร", en: "Phone" })}
              required
              error={errors.phone}
            />
            <Field
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              label={bi(locale, { th: "อีเมล", en: "Email" })}
              required={!isQuote}
              defaultValue={user?.email ?? ""}
              error={errors.email}
            />
          </div>
        )}
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          {isDealer ? (
            <Field
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              label={bi(locale, { th: "อีเมล", en: "Email" })}
              required
              defaultValue={user?.email ?? ""}
              error={errors.email}
            />
          ) : null}
          <Field
            id="lineId"
            name="lineId"
            label="LINE ID"
            required={isVisit || isDealer}
            error={errors.lineId}
          />
          {isVisit ? (
            <Field
              id="taxId"
              name="taxId"
              inputMode="numeric"
              label={bi(locale, {
                th: "เลขนิติบุคคล หรือเลขบัตรประชาชน",
                en: "Tax ID or national ID",
              })}
              placeholder="1-2345-67890-12-3"
              required
              error={errors.taxId}
            />
          ) : null}
        </div>
      </section>

      {isDealer ? (
        <PartnerFields
          locale={locale}
          businessTypes={businessTypes}
          productsSold={productsSold}
          profileFile={profileFile}
          errors={errors}
          onToggleBusiness={(id) =>
            toggleId(businessTypes, id, setBusinessTypes)
          }
          onToggleProduct={(id) => toggleId(productsSold, id, setProductsSold)}
          onProfileFile={onProfileFile}
          address={address}
          onAddressChange={setAddress}
        />
      ) : null}

      {isQuote ? (
        <div className="space-y-1.5">
          <Label htmlFor="productInterest">
            {bi(locale, { th: "สินค้าที่สนใจ", en: "Product of interest" })}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              {bi(locale, { th: "(ไม่บังคับ)", en: "(optional)" })}
            </span>
          </Label>
          <select
            id="productInterest"
            name="productInterest"
            defaultValue={initialProductName ? pick(initialProductName) : ""}
            className="flex h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:text-sm"
          >
            <option value="">
              {bi(locale, {
                th: "ยังไม่แน่ใจ / หลายรายการ",
                en: "Not sure yet / several products",
              })}
            </option>
            {CATALOG_PRODUCTS.map((product) => (
              <option key={product.slug} value={pick(product.name)}>
                {pick(product.name)}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {isVisit ? (
        <section className="space-y-4 border-t border-border pt-5">
          <SectionTitle icon={Factory}>
            {bi(locale, {
              th: "สถานที่และรอบเยี่ยมชม",
              en: "Visit date and production lines",
            })}
          </SectionTitle>
          <p className="text-xs text-muted-foreground">
            {bi(locale, {
              th: "โรงงาน WP ALL มี 3 สายผลิต — เลือกได้มากกว่า 1 ที่ หรือไปทั้ง 3 ที่",
              en: "WP ALL has 3 production lines. Pick one or all.",
            })}
          </p>

          <button
            type="button"
            onClick={toggleAllSites}
            className={cn(
              "flex min-h-11 w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left",
              visitSites.length === VISIT_SITE_IDS.length
                ? "border-primary bg-primary/8"
                : "border-border bg-white hover:border-primary/40",
            )}
          >
            <span className="block text-sm font-semibold">
              {bi(locale, { th: "ไปทั้ง 3 ที่", en: "Visit all 3 lines" })}
            </span>
          </button>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
            {VISIT_SITES.map((site) => {
              const checked = visitSites.includes(site.id);
              return (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => toggleSite(site.id)}
                  className={cn(
                    "flex min-h-11 flex-col items-start rounded-xl border px-3.5 py-3 text-left",
                    checked
                      ? "border-primary bg-primary/8"
                      : "border-border bg-white hover:border-primary/40",
                  )}
                >
                  <span className="text-xs font-semibold text-muted-foreground">
                    {site.no}
                  </span>
                  <span className="mt-1 text-sm font-semibold">
                    {bi(locale, site.title)}
                  </span>
                  <span className="mt-0.5 text-xs text-muted-foreground">
                    {bi(locale, site.desc)}
                  </span>
                </button>
              );
            })}
          </div>
          <FieldError>{errors.visitSites}</FieldError>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">
              {bi(locale, { th: "เลือกรอบเยี่ยมชม", en: "Session" })}
              <span className="ml-1 text-destructive">*</span>
            </legend>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2 [&>*]:min-w-0">
              {(["morning", "evening"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setVisitSession(value)}
                  className={cn(
                    "min-h-11 rounded-xl border px-3.5 py-3 text-left",
                    visitSession === value
                      ? "border-primary bg-primary/8"
                      : "border-border bg-white hover:border-primary/40",
                  )}
                >
                  <span className="block text-sm font-semibold">
                    {value === "morning"
                      ? bi(locale, { th: "รอบเช้า", en: "Morning" })
                      : bi(locale, { th: "รอบเย็น", en: "Afternoon" })}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {value === "morning" ? "09:00–12:00" : "13:00–16:00"}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <Field
              id="visitDate"
              name="visitDate"
              type="date"
              min={minDate}
              label={bi(locale, {
                th: "วันที่ต้องการเข้าเยี่ยมชม",
                en: "Preferred date",
              })}
              required
              error={errors.visitDate}
            />
            <Field
              id="visitorCount"
              name="visitorCount"
              type="number"
              min={1}
              max={100}
              defaultValue="1"
              label={bi(locale, {
                th: "จำนวนผู้เข้าเยี่ยมชม (คน)",
                en: "Number of visitors",
              })}
              required
              error={errors.visitorCount}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="purpose">
              {bi(locale, {
                th: "วัตถุประสงค์การเยี่ยมชม",
                en: "Purpose of visit",
              })}
              <span className="ml-1 text-destructive">*</span>
            </Label>
            <select
              id="purpose"
              name="purpose"
              defaultValue=""
              className="flex h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] md:text-sm"
            >
              <option value="" disabled>
                {bi(locale, {
                  th: "เลือกวัตถุประสงค์",
                  en: "Select a purpose",
                })}
              </option>
              {VISIT_PURPOSES.map((purpose) => (
                <option key={purpose.id} value={purpose.id}>
                  {bi(locale, purpose.label)}
                </option>
              ))}
            </select>
            <FieldError>{errors.purpose}</FieldError>
          </div>

          <Field
            id="productInterest"
            name="productInterest"
            label={bi(locale, {
              th: "สินค้าที่สนใจ",
              en: "Products of interest",
            })}
            placeholder={bi(locale, {
              th: "เช่น ม่านม้วนมอเตอร์, ผ้าม่านทึบแสง",
              en: "e.g. motorized roller, blackout curtains",
            })}
            required
            error={errors.productInterest}
          />
        </section>
      ) : null}

      {isDealer ? (
        <section className="space-y-4 border-t border-border pt-5">
          <SectionTitle icon={FileText}>
            {bi(locale, { th: "เอกสารเพิ่มเติม", en: "Extra documents" })}
          </SectionTitle>
          <div className="space-y-1.5">
            <Label htmlFor="documentFiles">
              {bi(locale, {
                th: "ภพ.20 / เอกสารนิติบุคคล",
                en: "VAT certificate / company documents",
              })}
              <span className="ml-1 text-destructive">*</span>
            </Label>
            <p className="text-xs text-muted-foreground">
              {bi(locale, {
                th: "เช่น ภพ.20 หนังสือรับรองบริษัท หรือเอกสารเกี่ยวกับนิติบุคคล ต้องแนบอย่างน้อย 1 ไฟล์ สูงสุด 5 ไฟล์",
                en: "For example a VAT certificate or company papers. At least 1 file, up to 5.",
              })}
            </p>
            {documentFiles.length < 5 ? (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:border-primary/40">
                <Paperclip
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <span className="min-w-0 leading-5">
                  {bi(locale, {
                    th: "เลือกไฟล์ JPG, PNG, WEBP หรือ PDF (ทุกไฟล์รวมกันไม่เกิน 3MB)",
                    en: "JPG, PNG, WEBP, or PDF (3MB total for all files)",
                  })}
                </span>
                <input
                  id="documentFiles"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="sr-only"
                  onChange={(event) => {
                    void addDocumentFiles(event.target.files);
                    event.target.value = "";
                  }}
                />
              </label>
            ) : null}
            {documentFiles.length > 0 ? (
              <ul className="space-y-2">
                {documentFiles.map((file, index) => (
                  <li
                    key={`${file.name}-${file.size}-${index}`}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-md border border-border px-3 text-sm"
                  >
                    <span className="min-w-0 truncate">{file.name}</span>
                    <button
                      type="button"
                      className="shrink-0 font-medium text-primary underline"
                      onClick={() => removeDocumentFile(index)}
                    >
                      {bi(locale, { th: "เอาออก", en: "Remove" })}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <FieldError>{errors.documentFiles}</FieldError>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="message">
              {bi(locale, { th: "หมายเหตุ", en: "Note" })}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {bi(locale, { th: "(ไม่บังคับ)", en: "(optional)" })}
              </span>
            </Label>
            <Textarea
              id="message"
              name="message"
              rows={4}
              placeholder={bi(locale, {
                th: "ช่วงเวลาที่สะดวกให้ติดต่อกลับ หรือข้อมูลเพิ่มเติม",
                en: "A good time to call back, or anything else we should know",
              })}
            />
          </div>
        </section>
      ) : null}

      {isDealer ? null : (
        <div className="space-y-1.5">
          <Label htmlFor="message">
            {bi(locale, { th: "รายละเอียด", en: "Details" })}
            {inquiryType === "other" ? (
              <span className="ml-1 text-destructive">*</span>
            ) : (
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {bi(locale, { th: "(ไม่บังคับ)", en: "(optional)" })}
              </span>
            )}
          </Label>
          <Textarea
            id="message"
            name="message"
            rows={4}
            placeholder={
              isVisit
                ? bi(locale, {
                    th: "เช่น ต้องการล่าม มีผู้สูงอายุร่วมเยี่ยมชม",
                    en: "e.g. need an interpreter, guests with mobility needs",
                  })
                : isDealer
                  ? bi(locale, {
                      th: "ช่วงเวลาที่สะดวกให้ติดต่อกลับ หรือข้อมูลเพิ่มเติม",
                      en: "A good time to call back, or anything else we should know",
                    })
                  : isQuote
                    ? bi(locale, {
                        th: "ขนาดหน้าต่าง (กว้าง × สูง) จำนวนบาน ห้องที่ติดตั้ง พื้นที่ติดตั้ง",
                        en: "Window sizes (width × height), number of windows, room, installation area…",
                      })
                    : bi(locale, {
                        th: "บอกโปรเจกต์ จำนวนสาขา ช่วงเวลาที่ต้องการติดต่อกลับ",
                        en: "Project size, number of sites, when to call back…",
                      })
            }
          />
          <FieldError>{errors.message}</FieldError>
        </div>
      )}

      {inquiryType === "dealer" && COMMERCE_ENABLED ? (
        <p className="rounded-xl bg-muted/70 px-3 py-2.5 text-sm text-muted-foreground">
          {bi(locale, {
            th: "อยากสมัครตัวแทนเต็มรูปแบบ?",
            en: "Want a full dealer account?",
          })}{" "}
          <Link
            to="/dealer/register"
            className="font-semibold text-primary underline"
          >
            {bi(locale, {
              th: "ไปที่ฟอร์มสมัครตัวแทน",
              en: "Go to dealer registration",
            })}
          </Link>
        </p>
      ) : null}

      <label className="flex min-h-11 items-start gap-3 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="pdpaAccepted"
          className="mt-1 size-5 shrink-0 rounded border-input"
        />
        <span>
          {bi(locale, {
            th: "ข้าพเจ้ายินยอมให้เก็บข้อมูลตาม ",
            en: "I agree to the ",
          })}
          <Link to="/privacy" className="font-medium text-primary underline">
            {bi(locale, { th: "นโยบายความเป็นส่วนตัว", en: "privacy policy" })}
          </Link>
          <span className="ml-1 text-destructive">*</span>
        </span>
      </label>
      <FieldError>{errors.pdpaAccepted}</FieldError>

      {formError ? <FieldError>{formError}</FieldError> : null}

      <Button
        type="submit"
        disabled={submitting}
        className="min-h-11 w-full bg-accent text-accent-foreground hover:bg-accent/90 sm:w-auto"
      >
        {submitting ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {bi(locale, { th: "กำลังส่ง...", en: "Sending…" })}
          </>
        ) : isVisit ? (
          bi(locale, {
            th: "ส่งคำขอนัดเยี่ยมชม",
            en: "Request a factory visit",
          })
        ) : isDealer ? (
          bi(locale, {
            th: "ส่งข้อมูลสมัครพาร์ตเนอร์",
            en: "Send partner application",
          })
        ) : (
          bi(locale, { th: "ส่งข้อความถึงเรา", en: "Send message" })
        )}
      </Button>
      {isVisit ? (
        <p className="text-xs text-muted-foreground">
          {bi(locale, {
            th: "ทีมงานจะติดต่อยืนยันวันเวลาก่อนวันเยี่ยมชมจริง — คำขอนี้ยังไม่ใช่การยืนยันการนัด",
            en: "The team will confirm the visit before the date — this request is not a booking yet.",
          })}
        </p>
      ) : null}
    </form>
  );
}

function Field({
  id,
  name,
  label,
  error,
  required,
  ...props
}: {
  id: string;
  name: string;
  label: string;
  error?: string;
  required?: boolean;
} & ComponentProps<typeof Input>) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? <span className="ml-1 text-destructive">*</span> : null}
      </Label>
      <Input
        id={id}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        {...props}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

type UploadPayload = {
  name: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  dataBase64: string;
};

async function toUploadPayload(file: File): Promise<UploadPayload> {
  return {
    name: file.name,
    mimeType: file.type as UploadPayload["mimeType"],
    dataBase64: await readFileBase64(file),
  };
}

function readFileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      {children}
    </h2>
  );
}

function ChoiceButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm leading-snug font-medium",
        selected
          ? "border-primary bg-primary/8"
          : "border-border bg-white hover:border-primary/40",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-[4px] border",
          selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input bg-white",
        )}
      >
        {selected ? <Check className="size-3.5" strokeWidth={3} /> : null}
      </span>
      {children}
    </button>
  );
}

function PartnerFields({
  locale,
  businessTypes,
  productsSold,
  profileFile,
  errors,
  onToggleBusiness,
  onToggleProduct,
  onProfileFile,
  address,
  onAddressChange,
}: {
  locale: Locale;
  businessTypes: string[];
  productsSold: string[];
  profileFile: File | null;
  errors: FieldErrors;
  onToggleBusiness: (id: string) => void;
  onToggleProduct: (id: string) => void;
  onProfileFile: (file: File | null) => void;
  address: CatalogAddress;
  onAddressChange: (next: CatalogAddress) => void;
}) {
  return (
    <>
      <section className="space-y-4 border-t border-border pt-5">
        <SectionTitle icon={Building2}>
          {bi(locale, { th: "ข้อมูลธุรกิจ", en: "Business" })}
        </SectionTitle>
        <Field
          id="companyName"
          name="companyName"
          label={bi(locale, {
            th: "ชื่อบริษัท / ร้านค้า / แบรนด์",
            en: "Company / shop / brand",
          })}
          autoComplete="organization"
          required
          error={errors.companyName}
        />
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
          <Field
            id="taxId"
            name="taxId"
            inputMode="numeric"
            label={bi(locale, {
              th: "เลขนิติบุคคล หรือเลขบัตรประชาชน",
              en: "Tax ID or national ID",
            })}
            placeholder="1-2345-67890-12-3"
            required
            error={errors.taxId}
          />
          <Field
            id="officePhone"
            name="officePhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            label={bi(locale, { th: "เบอร์โทรออฟฟิศ", en: "Office phone" })}
            error={errors.officePhone}
          />
        </div>
      </section>

      <section className="space-y-4 border-t border-border pt-5">
        <SectionTitle icon={MapPin}>
          {bi(locale, { th: "ที่อยู่", en: "Address" })}
        </SectionTitle>
        <p className="text-xs text-muted-foreground">
          {bi(locale, {
            th: "เลือกประเทศ แล้วไล่ลงไปจนถึงตำบล",
            en: "Choose the country, then the area below it.",
          })}
        </p>
        <PartnerAddressFields
          locale={locale}
          value={address}
          errors={errors}
          onChange={onAddressChange}
        />
      </section>

      <section className="space-y-4 border-t border-border pt-5">
        <Field
          id="website"
          name="website"
          label={bi(locale, {
            th: "เว็บไซต์ / โซเชียล",
            en: "Website / social",
          })}
          placeholder={bi(locale, {
            th: "เช่น facebook.com/ร้าน หรือ @line",
            en: "e.g. facebook.com/shop or @line",
          })}
          error={errors.website}
        />
        <div className="space-y-1.5">
          <Label htmlFor="profileFile">
            {bi(locale, {
              th: "นามบัตร / Profile / Proposal",
              en: "Business card / profile",
            })}
            <span className="ml-1 text-destructive">*</span>
          </Label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:border-primary/40">
            <Paperclip
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="min-w-0 leading-5">
              {profileFile
                ? profileFile.name
                : bi(locale, {
                    th: "เลือกไฟล์ JPG, PNG, WEBP หรือ PDF (ทุกไฟล์รวมกันไม่เกิน 3MB)",
                    en: "JPG, PNG, WEBP, or PDF (3MB total for all files)",
                  })}
            </span>
            <input
              id="profileFile"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="sr-only"
              onChange={(event) => {
                void onProfileFile(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
          </label>
          {profileFile ? (
            <button
              type="button"
              className="text-sm font-medium text-primary underline"
              onClick={() => void onProfileFile(null)}
            >
              {bi(locale, { th: "เอาไฟล์ออก", en: "Remove file" })}
            </button>
          ) : null}
          <FieldError>{errors.profileFile}</FieldError>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium">
            {bi(locale, { th: "ลักษณะธุรกิจ", en: "Business type" })}
            <span className="ml-1 text-destructive">*</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {bi(locale, {
              th: "เลือกได้มากกว่า 1 ข้อ",
              en: "Choose all that apply",
            })}
          </p>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2 [&>*]:min-w-0">
            {PARTNER_BUSINESS_TYPES.map((item) => (
              <ChoiceButton
                key={item.id}
                selected={businessTypes.includes(item.id)}
                onClick={() => onToggleBusiness(item.id)}
              >
                {bi(locale, item.label)}
              </ChoiceButton>
            ))}
          </div>
          <FieldError>{errors.businessTypes}</FieldError>
          {businessTypes.includes("other") ? (
            <Field
              id="businessTypeOther"
              name="businessTypeOther"
              label={bi(locale, {
                th: "ระบุลักษณะธุรกิจ",
                en: "Other business type",
              })}
              required
              error={errors.businessTypeOther}
            />
          ) : null}
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium">
            {bi(locale, {
              th: "สินค้าหลักที่ขาย",
              en: "Main products you sell",
            })}
            <span className="ml-1 text-destructive">*</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {bi(locale, {
              th: "เลือกได้มากกว่า 1 ข้อ",
              en: "Choose all that apply",
            })}
          </p>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2 [&>*]:min-w-0">
            {PARTNER_PRODUCTS.map((item) => (
              <ChoiceButton
                key={item.id}
                selected={productsSold.includes(item.id)}
                onClick={() => onToggleProduct(item.id)}
              >
                {bi(locale, item.label)}
              </ChoiceButton>
            ))}
          </div>
          <FieldError>{errors.productsSold}</FieldError>
          {productsSold.includes("other") ? (
            <Field
              id="productsSoldOther"
              name="productsSoldOther"
              label={bi(locale, { th: "ระบุสินค้า", en: "Other products" })}
              required
              error={errors.productsSoldOther}
            />
          ) : null}
        </div>
      </section>
    </>
  );
}
