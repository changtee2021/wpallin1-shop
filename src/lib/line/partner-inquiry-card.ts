import type {
  PartnerInquiry,
  PartnerInquiryType,
} from "@/services/partner-inquiry.service";

const BRAND = "#188F8B";
const INK = "#1F2937";
const MUTED = "#6B7280";

const CARD_TITLES: Record<PartnerInquiryType, string> = {
  dealer: "มีผู้สมัครพาร์ทเนอร์ใหม่",
  "factory-visit": "มีคำขอนัดเยี่ยมชมโรงงานใหม่",
};

function clip(value: string, max: number): string {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function bangkokDateTime(iso: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `${day} · ${time} น.`;
}

export function partnerInquiryLiffUrl(id: string): string | null {
  const liffId = import.meta.env.VITE_LINE_LIFF_ID as string | undefined;
  if (!liffId) return null;
  return `https://liff.line.me/${liffId}?id=${encodeURIComponent(id)}`;
}

function fieldRow(label: string, value: string | null, max = 80) {
  return {
    type: "box",
    layout: "baseline",
    spacing: "md",
    contents: [
      { type: "text", text: label, color: MUTED, size: "sm", flex: 3 },
      {
        type: "text",
        text: value ? clip(value, max) : "-",
        color: INK,
        size: "sm",
        flex: 6,
        wrap: true,
        weight: value ? "bold" : "regular",
      },
    ],
  };
}

const SUCCESS = "#15803D";

const TYPE_LABELS: Record<PartnerInquiryType, string> = {
  dealer: "สมัครพาร์ทเนอร์",
  "factory-visit": "นัดเยี่ยมชมโรงงาน",
};

function waitedText(fromIso: string, toIso: string): string | null {
  const minutes = Math.round(
    (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60_000,
  );
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 60) return `${minutes} นาที`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `${hours} ชม. ${rest} นาที` : `${hours} ชม.`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours ? `${days} วัน ${restHours} ชม.` : `${days} วัน`;
}

function footerButton(
  label: string,
  uri: string,
  style: "primary" | "secondary",
) {
  return {
    type: "button",
    style,
    height: "sm",
    ...(style === "primary" ? { color: BRAND } : {}),
    action: { type: "uri", label, uri },
  };
}

/** Group reply after a salesperson taps "ติดต่อแล้ว" in the LIFF page. */
export function partnerContactedLineCard(
  inquiry: PartnerInquiry,
): Record<string, unknown> {
  const contactedBy = inquiry.contactedBy ?? "-";
  const contactedAt = inquiry.contactedAt ?? new Date().toISOString();
  const waited = waitedText(inquiry.createdAt, contactedAt);
  const detailsUrl = partnerInquiryLiffUrl(inquiry.id);
  const phone = inquiry.phone?.replace(/[^\d+]/g, "");
  const buttons = [
    ...(phone
      ? [footerButton("โทรหาลูกค้า", `tel:${phone}`, "secondary")]
      : []),
    ...(detailsUrl
      ? [footerButton("ดูรายละเอียด", detailsUrl, "primary")]
      : []),
  ];

  return {
    type: "flex",
    altText: clip(
      `✅ ${contactedBy} ติดต่อแล้ว: ${inquiry.companyName || inquiry.contactName}`,
      380,
    ),
    contents: {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: SUCCESS,
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: `WP ALL · ${TYPE_LABELS[inquiry.inquiryType]}`,
            color: "#DCFCE7",
            size: "xs",
          },
          {
            type: "text",
            text: `✅ ${contactedBy} ติดต่อแล้ว`,
            color: "#FFFFFF",
            weight: "bold",
            size: "lg",
            wrap: true,
            margin: "sm",
          },
          {
            type: "text",
            text: bangkokDateTime(contactedAt),
            color: "#DCFCE7",
            size: "xs",
            margin: "sm",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        paddingAll: "16px",
        contents: [
          fieldRow("ผู้รับผิดชอบ", contactedBy),
          fieldRow("ผู้ติดต่อ", inquiry.contactName),
          fieldRow("บริษัท", inquiry.companyName),
          fieldRow("เบอร์โทร", inquiry.phone),
          fieldRow("ลูกค้าส่งเมื่อ", bangkokDateTime(inquiry.createdAt)),
          ...(waited ? [fieldRow("ติดต่อภายใน", waited)] : []),
          ...(inquiry.contactNote
            ? [fieldRow("โน้ต", inquiry.contactNote, 200)]
            : []),
        ],
      },
      ...(buttons.length
        ? {
            footer: {
              type: "box",
              layout: "horizontal",
              spacing: "sm",
              paddingAll: "12px",
              contents: buttons,
            },
          }
        : {}),
      styles: { body: { separator: true, separatorColor: "#E5E7EB" } },
    },
  };
}

/** Short LINE Flex card for the sales group; the full request opens in the LIFF list. */
export function partnerInquiryLineCard(
  inquiry: PartnerInquiry,
): Record<string, unknown> {
  const title = CARD_TITLES[inquiry.inquiryType];
  const detailsUrl = partnerInquiryLiffUrl(inquiry.id);

  return {
    type: "flex",
    altText: clip(
      `${title}: ${inquiry.companyName || inquiry.contactName}`,
      380,
    ),
    contents: {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: BRAND,
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: "WP ALL · เว็บไซต์",
            color: "#D1F0EE",
            size: "xs",
          },
          {
            type: "text",
            text: title,
            color: "#FFFFFF",
            weight: "bold",
            size: "lg",
            wrap: true,
            margin: "sm",
          },
          {
            type: "text",
            text: bangkokDateTime(inquiry.createdAt),
            color: "#D1F0EE",
            size: "xs",
            margin: "sm",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "md",
        paddingAll: "16px",
        contents: [
          fieldRow("ผู้ติดต่อ", inquiry.contactName),
          fieldRow("บริษัท", inquiry.companyName),
          fieldRow("ตำแหน่ง", inquiry.jobTitle),
          fieldRow("เบอร์โทร", inquiry.phone),
          fieldRow("อีเมล", inquiry.email),
          fieldRow("LINE", inquiry.lineId),
        ],
      },
      ...(detailsUrl
        ? {
            footer: {
              type: "box",
              layout: "vertical",
              paddingAll: "12px",
              contents: [
                {
                  type: "button",
                  style: "primary",
                  height: "sm",
                  color: BRAND,
                  action: {
                    type: "uri",
                    label: "ดูรายละเอียด",
                    uri: detailsUrl,
                  },
                },
              ],
            },
          }
        : {}),
      styles: { body: { separator: true, separatorColor: "#E5E7EB" } },
    },
  };
}
