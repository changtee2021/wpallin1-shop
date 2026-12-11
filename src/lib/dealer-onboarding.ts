import { siteConfig } from "@/lib/site-config";

export type DealerIntentProduct = {
  name: string;
  sku: string;
  slug: string;
};

/**
 * Opens a chat with the LINE OA with the message pre-filled, so sales knows
 * which product the visitor wanted before they type anything.
 * Format: https://line.me/R/oaMessage/{LINE ID}/?{percent-encoded text}
 */
export function lineOaMessageUrl(text: string): string {
  const lineId = encodeURIComponent(siteConfig.lineId);
  return `https://line.me/R/oaMessage/${lineId}/?${encodeURIComponent(text)}`;
}

export function dealerSignupLineMessage(
  product?: DealerIntentProduct | null,
): string {
  const lines = [
    "สวัสดีครับ/ค่ะ สนใจเปิดบัญชีตัวแทน WP ALL เพื่อสั่งซื้อสินค้า",
  ];
  if (product) {
    lines.push(`สินค้าที่สนใจ: ${product.name} (SKU ${product.sku})`);
  }
  lines.push("ชื่อร้าน/บริษัท: ", "จังหวัด: ", "เบอร์โทร: ");
  return lines.join("\n");
}

export const DEALER_ONBOARDING_STEPS = [
  {
    title: "ส่งแบบฟอร์มสมัครพาร์ทเนอร์",
    body: "กรอกข้อมูลร้าน แอดมินหลังบ้านเป็นคนเปิดบัญชี",
  },
  {
    title: "รับรหัสจากแอดมิน",
    body: "ได้รหัสตัวแทนกับรหัสผ่านเมื่อบัญชีผ่าน",
  },
  {
    title: "ได้ราคาโรงงานเมื่ออนุมัติ",
    body: "ระหว่างรอ บัญชีนี้ยังสั่งราคาปลีกได้",
  },
] as const;
