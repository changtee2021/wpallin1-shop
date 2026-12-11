import type { SupabaseClient } from "@supabase/supabase-js";

import type { ChatAiAccess } from "@/lib/chat-ai-eligibility";
import {
  getChatSettings,
  incrementDailyAiUsage,
} from "@/lib/chat-ai-eligibility";
import type { ChatMessageDto, ChatProductCard } from "@/services/chat.service";
import { smartSearchProducts } from "@/services/smart-search.service";
import { listPublicProducts } from "@/services/catalog.service";

export type FaqItem = {
  id: string;
  keywords: string[];
  answerTh: string;
  answerEn?: string;
};

export type BotReply = {
  body: string;
  metadata?: Record<string, unknown>;
  usedLlm: boolean;
  suggestHandoff?: boolean;
};

const HANDOFF_KEYWORDS = [
  "คุยกับคน",
  "เจ้าหน้าที่",
  "พนักงาน",
  "โทรกลับ",
  "ติดต่อคน",
  "human",
  "staff",
  "agent",
];

function isOrderStatusQuestion(message: string): boolean {
  const q = message.toLowerCase();
  if (/ออเดอร์|คำสั่งซื้อ|เลขพัสดุ|ส่งหรือยัง|ส่งยัง|ของถึง|ติดตาม/.test(q)) {
    return true;
  }
  return /\b(order status|order number|tracking|track my order|where is my order)\b/.test(q);
}

const ORDER_STATUS_TH: Record<string, string> = {
  pending_payment: "รอชำระเงิน",
  paid: "ชำระเงินแล้ว",
  confirmed: "ยืนยันคำสั่งซื้อแล้ว",
  processing: "กำลังเตรียมสินค้า",
  shipped: "จัดส่งแล้ว",
  delivered: "จัดส่งสำเร็จ",
  cancelled: "ยกเลิกแล้ว",
};

const PAYMENT_STATUS_TH: Record<string, string> = {
  unpaid: "ยังไม่ชำระ",
  pending: "รอตรวจสอบ",
  paid: "ชำระแล้ว",
  refunded: "คืนเงินแล้ว",
};

const DEFAULT_FAQ: FaqItem[] = [
  {
    id: "shipping",
    keywords: ["จัดส่ง", "ส่งของ", "ค่าส่ง", "กี่วัน", "shipping", "delivery"],
    answerTh:
      "จัดส่งทั่วประเทศ ระยะเวลา 3–7 วันทำการ (สินค้าสั่งทำ 7–14 วัน) สามารถเลือกรับเองที่โรงงานหรือให้จัดส่งตามที่อยู่ได้ในหน้าชำระเงินค่ะ",
  },
  {
    id: "payment",
    keywords: ["ชำระ", "โอน", "promptpay", "จ่ายเงิน", "payment"],
    answerTh:
      "รองรับโอนผ่านธนาคารและ PromptPay — หลังสั่งซื้อสามารถอัปโหลดสลิปได้ที่หน้า «คำสั่งซื้อ» (/account/orders) ค่ะ",
  },
  {
    id: "tax_invoice",
    keywords: ["ใบกำกับภาษี", "ใบเสร็จ", "vat", "tax", "นิติบุคคล"],
    answerTh:
      "ออกใบกำกับภาษีเต็มรูปแบบได้ค่ะ ตั้งค่าข้อมูลได้ที่ «บัญชีของฉัน → ตั้งค่า → ที่อยู่และภาษี» (นิติบุคคลกรอกเลขผู้เสียภาษี 13 หลัก / บุคคลธรรมดาไม่บังคับเลขบัตร)",
  },
  {
    id: "dealer",
    keywords: ["ตัวแทน", "พาร์ทเนอร์", "ราคาส่ง", "ราคาโรงงาน", "dealer", "สมัคร"],
    answerTh:
      "สมัครเป็นพาร์ทเนอร์/ตัวแทนเพื่อรับราคาโรงงานและวงเงินเครดิตได้ที่ /dealer/register (สำหรับนิติบุคคล) ค่ะ",
  },
  {
    id: "custom",
    keywords: ["สั่งทำ", "ออกแบบ", "วัดขนาด", "configurator", "custom"],
    answerTh:
      "สามารถสั่งทำม่าน/มู่ลี่ตามขนาดพร้อมดูราคาทันทีได้ที่หน้า Custom (/shop/custom) ค่ะ",
  },
  {
    id: "return_cancel",
    keywords: ["ยกเลิก", "คืนสินค้า", "เคลม", "เปลี่ยนสินค้า", "ชำรุด", "return", "cancel"],
    answerTh:
      "สินค้ามาตรฐานสามารถแจ้งยกเลิกก่อนจัดส่ง หรือแจ้งคืน/เคลมภายใน 7 วันหลังได้รับสินค้า (กรณีชำรุดถ่ายรูปส่งในแชทนี้ได้เลยค่ะ)",
  },
  {
    id: "hours",
    keywords: ["เวลาทำการ", "เปิดกี่โมง", "ปิดกี่โมง", "ติดต่อ", "เบอร์โทร"],
    answerTh:
      "เวลาทำการ จันทร์–เสาร์ 08:30–17:30 น. นอกเวลาทำการสามารถฝากข้อความไว้ในแชทนี้ หรือกด «แชท LINE» ด้านบนได้เลยค่ะ",
  },
];

async function loadFaqItems(supabase: SupabaseClient): Promise<FaqItem[]> {
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "chat.faq_items")
    .maybeSingle();

  if (!data?.value || !Array.isArray(data.value)) return DEFAULT_FAQ;
  return data.value as FaqItem[];
}

function matchFaq(query: string, items: FaqItem[]): FaqItem | null {
  const q = query.toLowerCase();
  for (const item of items) {
    if (item.keywords.some((kw) => q.includes(kw.toLowerCase()))) {
      return item;
    }
  }
  return null;
}

function productSearchQuery(message: string): string {
  const q = message.trim();
  if (
    /^(ช่วยค้นหาสินค้า|ค้นหาสินค้า|หาสินค้า|แนะนำสินค้า|มีสินค้าอะไรบ้าง)$/.test(q)
  ) {
    return "มู่ลี่";
  }
  return q;
}

function wantsHandoff(query: string): boolean {
  const q = query.toLowerCase();
  return HANDOFF_KEYWORDS.some((kw) => q.includes(kw));
}

const CHAT_SYSTEM_PROMPT = `You are a female WP ALL shop assistant for curtains and blinds.
Answer in Thai unless the user writes in English. Always speak as a woman: use ค่ะ or นะคะ, never ครับ.
Be concise (2-4 sentences). Use at most one emoji, and only when it helps (shipping, payment, greeting).
Suggest relevant site paths when helpful.
If asked about dealer pricing, wholesale, or complex quotes, suggest talking to staff.
If you recommend products, mention you can show product cards.
Do not invent prices or stock — use search_products tool for product questions.`;

async function callChatLlm(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  userMessage: string,
): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          { role: "system", content: CHAT_SYSTEM_PROMPT },
          ...messages.slice(-8),
          { role: "user", content: userMessage },
        ],
      }),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content?.trim() ?? null;
  } catch {
    return null;
  }
}

function toProductCards(
  products: Awaited<ReturnType<typeof smartSearchProducts>>["data"],
): ChatProductCard[] {
  return products.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    imageUrl: p.imageUrl ?? null,
    price: p.retailPrice,
  }));
}

async function draftBotReply(
  supabase: SupabaseClient,
  input: {
    userMessage: string;
    aiAccess: ChatAiAccess;
    userId?: string | null;
    locale?: string;
    history: ChatMessageDto[];
    context?: Record<string, unknown>;
  },
): Promise<BotReply> {
  if (wantsHandoff(input.userMessage)) {
    return {
      body: "ได้เลยค่ะ กดปุ่ม «คุยเจ้าหน้าที่» ด้านล่าง หรือแจ้งชื่อกับเบอร์โทร ทีมจะติดต่อกลับเร็ว ๆ นี้",
      usedLlm: false,
      suggestHandoff: true,
    };
  }

  const faqItems = await loadFaqItems(supabase);
  const faqHit =
    matchFaq(input.userMessage, faqItems) ??
    (faqItems === DEFAULT_FAQ
      ? null
      : matchFaq(input.userMessage, DEFAULT_FAQ));

  // Order tracking only when the message is about an order and no FAQ fits.
  if (isOrderStatusQuestion(input.userMessage) && !faqHit) {
    if (input.userId) {
      const summary = await getOrderStatusSummary(supabase, input.userId);
      if (summary) {
        return {
          body: `นี่คือสถานะคำสั่งซื้อล่าสุดของคุณค่ะ:\n\n${summary}\n\nดูรายละเอียดเพิ่มเติมหรืออัปโหลดสลิปได้ที่ /account/orders`,
          metadata: { intent: "order_tracking" },
          usedLlm: false,
        };
      }
      return {
        body: "ยังไม่พบคำสั่งซื้อในบัญชีของคุณค่ะ หากสั่งซื้อผ่านช่องทางอื่น สามารถแจ้งเลขออเดอร์และกด «คุยเจ้าหน้าที่» เพื่อให้ทีมช่วยเช็กได้เลย",
        metadata: { intent: "order_tracking" },
        usedLlm: false,
      };
    }
    return {
      body: "กรุณาเข้าสู่ระบบ (/login) เพื่อให้บอทช่วยเช็กสถานะคำสั่งซื้อให้อัตโนมัติ หรือพิมพ์เลขออเดอร์แล้วกด «คุยเจ้าหน้าที่» ค่ะ",
      metadata: { intent: "order_tracking" },
      usedLlm: false,
      suggestHandoff: true,
    };
  }

  // Open product search for ALL users (no spend paywall)
  const productSearchFallback = async (): Promise<ChatProductCard[]> => {
    const asked = input.userMessage.trim();
    if (asked.length < 2) return [];
    const query = productSearchQuery(asked);
    try {
      if (query !== asked) {
        const list = await listPublicProducts(supabase, { pageSize: 4 });
        return list.data.slice(0, 4).map((product) => ({
          id: product.id,
          name: product.name,
          slug: product.slug,
          imageUrl: product.imageUrl,
          price: product.retailPrice,
        }));
      }
      const search = await smartSearchProducts(supabase, query, {
        pageSize: 4,
      });
      return toProductCards(search.data);
    } catch {
      return [];
    }
  };

  if (!input.aiAccess.canUseLlm) {
    if (faqHit) {
      const answer =
        input.locale && input.locale !== "th" && faqHit.answerEn
          ? faqHit.answerEn
          : faqHit.answerTh;
      return {
        body: answer,
        metadata: { faqId: faqHit.id },
        usedLlm: false,
      };
    }

    const cards = await productSearchFallback();
    if (cards.length) {
      const browsing =
        productSearchQuery(input.userMessage.trim()) !==
        input.userMessage.trim();
      return {
        body: browsing
          ? "นี่คือสินค้าในร้านค่ะ กดการ์ดเพื่อเปิดหน้ารายละเอียด หรือพิมพ์ชื่อรุ่นที่ต้องการค้นหาเพิ่มได้เลย"
          : `พบสินค้าที่เกี่ยวข้อง ${cards.length} รายการค่ะ กดที่การ์ดสินค้าเพื่อดูรายละเอียดและสั่งซื้อได้เลย`,
        metadata: { kind: "product", productCards: cards },
        usedLlm: false,
      };
    }

    return {
      body: "ลองพิมพ์ชื่อสินค้าที่ต้องการค้นหา (เช่น ใบเต็ม, ใบมือจับ, ม่านม้วน) หรือถามเรื่องจัดส่ง ชำระเงิน ใบกำกับภาษี ติดตามออเดอร์ หรือกด «คุยเจ้าหน้าที่» ได้เลยค่ะ",
      usedLlm: false,
      suggestHandoff: true,
    };
  }

  const historyForLlm = input.history
    .filter((m) => m.senderType === "visitor" || m.senderType === "bot")
    .map((m) => ({
      role: (m.senderType === "visitor" ? "user" : "assistant") as
        "user" | "assistant",
      content: m.body,
    }));

  let productCards: ChatProductCard[] = [];
  const productIntent =
    /ม่าน|มู่ลี่|blind|curtain|zebra|ผ้า|ราง|สินค้า|แนะนำ|หา|อยากได้|product/i.test(
      input.userMessage,
    );

  if (productIntent) {
    try {
      const search = await smartSearchProducts(
        supabase,
        productSearchQuery(input.userMessage),
        { pageSize: 4 },
      );
      productCards = toProductCards(search.data);
    } catch {
      // fallback to LLM only
    }
  }

  const llmReply = await callChatLlm(historyForLlm, input.userMessage);

  if (input.userId && llmReply) {
    await incrementDailyAiUsage(supabase, input.userId);
  }

  if (llmReply) {
    const metadata: Record<string, unknown> = { aiSource: "openai" };
    if (productCards.length) {
      metadata.kind = "product";
      metadata.productCards = productCards;
    }
    return {
      body: llmReply,
      metadata,
      usedLlm: true,
    };
  }

  if (faqHit) {
    return {
      body: faqHit.answerTh,
      metadata: { faqId: faqHit.id, aiSource: "fallback" },
      usedLlm: false,
    };
  }

  if (productCards.length) {
    return {
      body: "นี่คือสินค้าที่น่าจะตรงกับที่คุณต้องการค่ะ",
      metadata: { kind: "product", productCards },
      usedLlm: false,
    };
  }

  return {
    body: "ขออภัยค่ะ ยังไม่แน่ใจเรื่องนี้ กด «คุยเจ้าหน้าที่» เพื่อให้ทีมช่วยต่อได้เลยนะคะ",
    usedLlm: false,
    suggestHandoff: true,
  };
}

const FAQ_EMOJI: Record<string, string> = {
  shipping: "📦",
  payment: "💳",
  tax_invoice: "🧾",
  hours: "🕐",
};

function asAssistant(body: string, emoji?: string): string {
  let text = body
    .replaceAll("ค่ะ/ครับ", "ค่ะ")
    .replaceAll("ครับ/ค่ะ", "ค่ะ")
    .replaceAll("นะครับ", "นะคะ")
    .replaceAll("ครับ", "ค่ะ");
  const trimmed = text.trimEnd();
  const latin = trimmed.match(/[A-Za-z]/g)?.length ?? 0;
  const thai = trimmed.match(/[\u0E00-\u0E7F]/g)?.length ?? 0;
  const alreadyPolite = /ค่ะ|นะคะ|คะ\s*$/.test(trimmed);
  if (!trimmed.includes("\n") && !alreadyPolite && thai >= latin) {
    text = `${trimmed.replace(/[.\s]+$/, "")}ค่ะ`;
  }
  if (!emoji || /\p{Extended_Pictographic}/u.test(text)) return text;
  return `${emoji} ${text}`;
}

function replyEmoji(reply: BotReply): string | undefined {
  const faqId = reply.metadata?.faqId;
  if (typeof faqId === "string" && FAQ_EMOJI[faqId]) return FAQ_EMOJI[faqId];
  if (reply.metadata?.intent === "order_tracking") return "📋";
  return undefined;
}

export async function generateBotReply(
  supabase: SupabaseClient,
  input: {
    userMessage: string;
    aiAccess: ChatAiAccess;
    userId?: string | null;
    locale?: string;
    history: ChatMessageDto[];
    context?: Record<string, unknown>;
  },
): Promise<BotReply> {
  const reply = await draftBotReply(supabase, input);
  return { ...reply, body: asAssistant(reply.body, replyEmoji(reply)) };
}

export async function getOrderStatusSummary(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "order_number, status, payment_status, grand_total, tracking_number, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(3);

  if (error || !data?.length) return null;

  return data
    .map((o) => {
      const statusLabel = ORDER_STATUS_TH[o.status] ?? o.status;
      const payLabel = PAYMENT_STATUS_TH[o.payment_status] ?? o.payment_status;
      const totalStr =
        o.grand_total != null
          ? ` · ฿${Number(o.grand_total).toLocaleString("th-TH", { minimumFractionDigits: 2 })}`
          : "";
      const trackingStr = o.tracking_number
        ? ` · พัสดุ: ${o.tracking_number}`
        : "";
      return `• #${o.order_number} — ${statusLabel} (${payLabel})${totalStr}${trackingStr}`;
    })
    .join("\n");
}

export { getChatSettings };
