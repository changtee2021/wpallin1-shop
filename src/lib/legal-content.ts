import type { Locale } from "@/i18n/types";
import { getPublicUrl } from "@/lib/public-url";
import { siteConfig } from "@/lib/site-config";

export type LegalSection = {
  title: string;
  paragraphs: string[];
};

export type LegalPageContent = {
  title: string;
  lastUpdated: string;
  sections: LegalSection[];
};

const PLACEHOLDERS = {
  company: "[[COMPANY_NAME]]",
  address: "[[ADDRESS]]",
  dpo: "[[DPO_EMAIL]]",
  phone: "[[PHONE]]",
  line: "[[LINE_ID]]",
  site: "https://wpallin1-shop.vercel.app",
};

export const legalPages: Record<
  "terms" | "privacy" | "cookies",
  Record<"th" | "en", LegalPageContent>
> = {
  terms: {
    th: {
      title: "เงื่อนไขการใช้บริการ",
      lastUpdated: "อัปเดตล่าสุด: 11 ธันวาคม 2569",
      sections: [
        {
          title: "1. บทนำและขอบเขตการให้บริการ",
          paragraphs: [
            `เว็บไซต์นี้ให้บริการโดย ${PLACEHOLDERS.company} ("บริษัท" หรือ "เรา") ผ่านทาง ${PLACEHOLDERS.site} เพื่อจำหน่ายสินค้าตกแต่งหน้าต่าง ผ้าม่าน มู่ลี่ รางม่าน และอุปกรณ์ที่เกี่ยวข้อง ทั้งสำหรับลูกค้าทั่วไป (Retail) และตัวแทนจำหน่าย/ลูกค้านิติบุคคล (Dealer / B2B)`,
            "การเข้าใช้งาน สมัครสมาชิก หรือสั่งซื้อสินค้าผ่านเว็บไซต์ ถือว่าคุณได้อ่าน เข้าใจ และยอมรับเงื่อนไขการใช้บริการฉบับนี้ รวมถึงนโยบายความเป็นส่วนตัว (PDPA) และนโยบายคุกกี้ของเรา",
          ],
        },
        {
          title: "2. บัญชีผู้ใช้และการรักษาความปลอดภัย",
          paragraphs: [
            "คุณสามารถสมัครใช้งานด้วยอีเมลหรือเข้าสู่ระบบผ่าน Google Account โดยต้องให้ข้อมูลที่เป็นความจริง ครบถ้วน และเป็นปัจจุบัน",
            "คุณมีหน้าที่รักษาความลับของรหัสผ่านและบัญชีผู้ใช้ หากพบการใช้งานโดยไม่ได้รับอนุญาต กรุณาแจ้งบริษัททันที เราไม่รับผิดชอบต่อความเสียหายที่เกิดจากการละเลยการรักษาความลับของบัญชี",
            "สำหรับบัญชีตัวแทนจำหน่าย (Dealer) หรือลูกค้านิติบุคคลที่ขอวงเงินเครดิต บริษัทสงวนสิทธิ์ในการตรวจสอบเอกสารยืนยันตัวตน (KYC) และอนุมัติหรือระงับสิทธิ์ตามเกณฑ์ของบริษัท",
          ],
        },
        {
          title: "3. สินค้า ราคา และการสั่งซื้อ",
          paragraphs: [
            "สินค้าบนเว็บไซต์แบ่งเป็น (1) สินค้าพร้อมส่งตามสต็อก และ (2) สินค้าสั่งตัด/สั่งผลิตตามขนาด (Made-to-Order) เช่น รางม่านตัดตามขนาด มู่ลี่ไม้ ม่านม้วน หรือม่านปรับแสง ซึ่งอาจมีระยะเวลาผลิตและเงื่อนไขแตกต่างจากสินค้าพร้อมส่ง",
            "ราคาที่แสดงอาจยังไม่รวมค่าจัดส่ง (ระบบจะแสดงค่าจัดส่งและยอดสุทธิก่อนยืนยันคำสั่งซื้อ) บริษัทสงวนสิทธิ์ในการปฏิเสธหรือยกเลิกคำสั่งซื้อกรณีสินค้าหมด ระบบคำนวณราคาผิดพลาด หรือมีเหตุอันควรสงสัยว่าเกิดการทุจริต โดยจะแจ้งให้ลูกค้าทราบและคืนเงินเต็มจำนวนหากมีการชำระแล้ว",
          ],
        },
        {
          title: "4. การชำระเงินและใบกำกับภาษี",
          paragraphs: [
            "ลูกค้าสามารถชำระเงินผ่านการโอนเข้าบัญชีธนาคารของบริษัท PromptPay หรือช่องทางอื่นที่ระบบเปิดให้บริการ (สำหรับตัวแทนจำหน่ายอาจใช้วงเงินกระเป๋าเงินหรือวงเงินเครดิตตามเงื่อนไขที่ได้รับอนุมัติ) โดยต้องแนบหลักฐานการโอนเงินภายในเวลาที่กำหนด",
            "คำสั่งซื้อจะเข้าสู่ขั้นตอนเตรียมจัดส่งหรือสั่งผลิตหลังจากบริษัทตรวจสอบยอดชำระเรียบร้อยแล้ว",
            "ลูกค้าที่ต้องการใบกำกับภาษีเต็มรูป กรุณากรอกข้อมูลผู้เสียภาษีให้ครบถ้วนก่อนยืนยันคำสั่งซื้อ บริษัทขอสงวนสิทธิ์ไม่ออกใบกำกับภาษีย้อนหลังเกินรอบเดือนภาษีที่กฎหมายกำหนด",
          ],
        },
        {
          title: "5. การจัดส่งและการรับสินค้าที่คลัง",
          paragraphs: [
            "ลูกค้าสามารถเลือกจัดส่งตามที่อยู่ที่ระบุ หรือเลือกรับสินค้าด้วยตนเองที่คลังสินค้าของบริษัทตามวันและเวลาทำการที่แจ้งในระบบ",
            "กรุณาตรวจสอบสภาพกล่องและสินค้าทันทีเมื่อได้รับ พร้อมถ่ายวิดีโอขณะเปิดกล่องโดยไม่ตัดต่อ หากพบสินค้าชำรุด เสียหาย หรือไม่ตรงตามคำสั่งซื้อ กรุณาแจ้งทีมงานภายใน 7 วันนับจากวันที่ได้รับสินค้า",
          ],
        },
        {
          title: "6. นโยบายการยกเลิก เปลี่ยน และคืนสินค้า",
          paragraphs: [
            "สินค้าพร้อมส่ง (ลูกค้าปลีก): สามารถขอยกเลิกคำสั่งซื้อได้ก่อนที่สถานะจะเปลี่ยนเป็นกำลังจัดส่ง หากได้รับสินค้าแล้วสามารถขอเปลี่ยนหรือคืนได้ภายใน 7 วัน เฉพาะกรณีสินค้าชำรุด เสียหายจากการขนส่ง หรือจัดส่งผิดรายการ โดยสินค้าต้องอยู่ในสภาพสมบูรณ์ไม่ผ่านการใช้งาน",
            "สินค้าสั่งตัด/สั่งผลิตตามขนาด (Made-to-Order): เมื่อลูกค้ายืนยันคำสั่งซื้อและชำระเงินจนเข้าสู่ขั้นตอนการผลิตแล้ว ไม่สามารถยกเลิก เปลี่ยนขนาด เปลี่ยนสี หรือขอคืนเงินได้ เว้นแต่สินค้ามีความบกพร่องจากการผลิตหรือไม่ตรงตามสเปกที่ระบุในคำสั่งซื้อ",
            "คำสั่งซื้อของตัวแทนจำหน่าย (B2B): การยกเลิก เคลม หรือคืนสินค้าเป็นไปตามข้อตกลงทางการค้าระหว่างบริษัทกับตัวแทนจำหน่าย",
          ],
        },
        {
          title: "7. ทรัพย์สินทางปัญญา",
          paragraphs: [
            "เนื้อหา รูปภาพสินค้า แบบจำลอง แคตตาล็อก โลโก้ เครื่องหมายการค้า และซอฟต์แวร์ทั้งหมดบนเว็บไซต์เป็นทรัพย์สินของบริษัทหรือผู้ให้อนุญาต ห้ามคัดลอก ดัดแปลง หรือนำไปใช้เพื่อการค้าโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร",
          ],
        },
        {
          title: "8. ข้อจำกัดความรับผิดและเหตุสุดวิสัย",
          paragraphs: [
            "บริษัทไม่รับผิดชอบต่อความเสียหายทางอ้อม การสูญเสียรายได้ หรือความล่าช้าอันเกิดจากเหตุสุดวิสัย เช่น ภัยธรรมชาติ ความล่าช้าของบริษัทขนส่ง หรือเหตุขัดข้องของเครือข่ายภายนอก ภายในขอบเขตที่กฎหมายอนุญาต",
          ],
        },
        {
          title: "9. กฎหมายที่ใช้บังคับและการติดต่อ",
          paragraphs: [
            "เงื่อนไขฉบับนี้อยู่ภายใต้บังคับและการตีความตามกฎหมายแห่งราชอาณาจักรไทย บริษัทอาจปรับปรุงเงื่อนไขเป็นครั้งคราวโดยแจ้งวันที่อัปเดตล่าสุดไว้ด้านบนของหน้านี้",
            `ติดต่อบริษัท: ${PLACEHOLDERS.company} ที่อยู่ ${PLACEHOLDERS.address}`,
            `อีเมล: ${PLACEHOLDERS.dpo} · โทร: ${PLACEHOLDERS.phone} · LINE: ${PLACEHOLDERS.line}`,
          ],
        },
      ],
    },
    en: {
      title: "Terms of Service",
      lastUpdated: "Last updated: 11 December 2026",
      sections: [
        {
          title: "1. Introduction and scope",
          paragraphs: [
            `This website is operated by ${PLACEHOLDERS.company} ("we" or "the Company") at ${PLACEHOLDERS.site} for the sale of curtains, blinds, tracks, and window-covering accessories to both retail customers and registered dealers (B2B).`,
            "By accessing, registering, or placing an order on this site, you agree to these Terms of Service, our Privacy Policy (PDPA), and our Cookie Policy.",
          ],
        },
        {
          title: "2. User accounts and security",
          paragraphs: [
            "You may register with email or sign in via Google Account and must provide accurate, up-to-date information.",
            "You are responsible for keeping your credentials confidential. Notify us immediately if you suspect unauthorized access. We are not liable for losses arising from failure to safeguard your account.",
            "For dealer or corporate credit accounts, we reserve the right to verify KYC documents and approve or suspend privileges according to company policy.",
          ],
        },
        {
          title: "3. Products, pricing, and orders",
          paragraphs: [
            "Products include (1) ready-stock items and (2) made-to-order / custom-sized items (such as cut-to-length tracks, wood blinds, and roller shades), which have separate production lead times.",
            "Displayed prices may exclude shipping fees, which are shown before order confirmation. We may refuse or cancel orders in the event of stock unavailability, pricing errors, or suspected fraud, and will refund any payment already received.",
          ],
        },
        {
          title: "4. Payment and tax invoices",
          paragraphs: [
            "Payments may be made via bank transfer, PromptPay, or other enabled methods (approved dealers may also use wallet balance or credit terms). Proof of transfer must be submitted within the stated timeframe.",
            "Orders enter fulfillment or production only after payment has been verified.",
            "If you require a full tax invoice, please provide accurate tax details before placing the order. Retroactive tax invoices outside the statutory tax period cannot be issued.",
          ],
        },
        {
          title: "5. Delivery and warehouse pickup",
          paragraphs: [
            "You may choose delivery to your designated address or self-pickup at our warehouse during stated business hours.",
            "Please inspect packages upon receipt and record an uncut unboxing video. Report any damage, missing items, or wrong specifications within 7 days of delivery.",
          ],
        },
        {
          title: "6. Cancellation, exchanges, and returns",
          paragraphs: [
            "Ready-stock retail items: Orders may be cancelled before shipping begins. Eligible items may be exchanged or returned within 7 days of receipt only if defective, damaged in transit, or incorrectly shipped, and must remain unused in original condition.",
            "Made-to-order / custom-sized items: Once confirmed, paid, and entered into production, custom items cannot be cancelled, altered, or refunded unless defective or not matching the confirmed order specification.",
            "Dealer (B2B) orders: Cancellations, claims, and returns are governed by the applicable dealer commercial terms.",
          ],
        },
        {
          title: "7. Intellectual property",
          paragraphs: [
            "All site content, product photos, configurators, catalogs, logos, and software belong to us or our licensors. Unauthorized copying or commercial use is prohibited.",
          ],
        },
        {
          title: "8. Limitation of liability and force majeure",
          paragraphs: [
            "To the extent permitted by law, we are not liable for indirect losses or delays caused by force majeure, third-party carriers, or external network disruptions.",
          ],
        },
        {
          title: "9. Governing law and contact",
          paragraphs: [
            "These terms are governed by the laws of the Kingdom of Thailand. We may update them from time to time with the effective date shown above.",
            `Contact: ${PLACEHOLDERS.company}, ${PLACEHOLDERS.address}`,
            `Email: ${PLACEHOLDERS.dpo} · Tel: ${PLACEHOLDERS.phone} · LINE: ${PLACEHOLDERS.line}`,
          ],
        },
      ],
    },
  },
  privacy: {
    th: {
      title: "นโยบายความเป็นส่วนตัว (PDPA)",
      lastUpdated: "อัปเดตล่าสุด: 11 ธันวาคม 2569",
      sections: [
        {
          title: "1. ผู้ควบคุมข้อมูลส่วนบุคคล",
          paragraphs: [
            `${PLACEHOLDERS.company} ("บริษัท") ให้ความสำคัญกับการคุ้มครองข้อมูลส่วนบุคคลของคุณตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)`,
            `ที่อยู่: ${PLACEHOLDERS.address}`,
            `ช่องทางติดต่อเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO): อีเมล ${PLACEHOLDERS.dpo} · โทร ${PLACEHOLDERS.phone} · LINE ${PLACEHOLDERS.line}`,
          ],
        },
        {
          title: "2. ข้อมูลส่วนบุคคลที่เราเก็บรวบรวม",
          paragraphs: [
            "ข้อมูลบัญชีและตัวตน: ชื่อ-นามสกุล อีเมล เบอร์โทรศัพท์ รูปโปรไฟล์ และรหัสผู้ใช้ รวมถึงข้อมูลพื้นฐานที่ได้รับจาก Google Account (ชื่อ อีเมล รูปโปรไฟล์) หากคุณเลือกเข้าสู่ระบบด้วย Google",
            "ข้อมูลคำสั่งซื้อและการจัดส่ง: ที่อยู่จัดส่ง ชื่อและเบอร์โทรผู้รับ รายการสินค้า ขนาดสั่งผลิต ประวัติคำสั่งซื้อ และหลักฐานการโอนเงิน (สลิป)",
            "ข้อมูลภาษีและเอกสารยืนยันตัวตน (เฉพาะเมื่อคุณให้ข้อมูล): เลขประจำตัวประชาชน เลขประจำตัวผู้เสียภาษี รหัสสาขา ที่อยู่ออกใบกำกับภาษี และเอกสารนิติบุคคล/KYC (เช่น ภ.พ.20 หนังสือรับรองบริษัท หน้าสมุดบัญชี) เฉพาะกรณีขอใบกำกับภาษีเต็มรูป สมัครตัวแทน หรือขอวงเงินเครดิต",
            "ข้อมูลทางเทคนิคและการใช้งาน: คุกกี้และ Local Storage ที่จำเป็นต่อการทำงานของเว็บไซต์ เช่น สถานะการเข้าสู่ระบบ ตะกร้าสินค้า ภาษาที่เลือก และบันทึกการตั้งค่าคุกกี้",
          ],
        },
        {
          title: "3. วัตถุประสงค์และฐานทางกฎหมายในการประมวลผล",
          paragraphs: [
            "เพื่อปฏิบัติตามสัญญา (Contract): สร้างบัญชี รับคำสั่งซื้อ ผลิตสินค้า ตรวจสอบการชำระเงิน จัดส่งสินค้า และให้บริการหลังการขาย",
            "เพื่อปฏิบัติตามหน้าที่ตามกฎหมาย (Legal Obligation): ออกใบกำกับภาษี จัดทำบัญชี และเก็บรักษาเอกสารตามประมวลรัษฎากรและกฎหมายที่เกี่ยวข้อง",
            "เพื่อประโยชน์โดยชอบด้วยกฎหมาย (Legitimate Interest): ป้องกันการทุจริต รักษาความปลอดภัยของระบบ และปรับปรุงคุณภาพการให้บริการ",
            "ตามความยินยอม (Consent): ส่งข่าวสาร โปรโมชัน หรือใช้งานคุกกี้เพื่อการวิเคราะห์/การตลาด ซึ่งคุณสามารถถอนความยินยอมได้ทุกเมื่อ",
          ],
        },
        {
          title: "4. การเปิดเผยข้อมูลและการโอนข้อมูลไปต่างประเทศ",
          paragraphs: [
            "บริษัทไม่ขายข้อมูลส่วนบุคคลของคุณให้แก่บุคคลภายนอก แต่จำเป็นต้องเปิดเผยข้อมูลเท่าที่จำเป็นให้แก่ผู้ให้บริการที่เกี่ยวข้อง เช่น Supabase (ระบบฐานข้อมูลและการยืนยันตัวตน), Vercel (ผู้ให้บริการโฮสติ้งเว็บไซต์), Resend (ระบบส่งอีเมลแจ้งเตือน), บริษัทขนส่งสินค้า, ผู้ให้บริการชำระเงิน และหน่วยงานราชการเมื่อมีกฎหมายกำหนด",
            "ผู้ให้บริการระบบคลาวด์บางรายอาจมีเซิร์ฟเวอร์ตั้งอยู่นอกประเทศไทย บริษัทจะคัดเลือกผู้ให้บริการที่มีมาตรฐานการคุ้มครองข้อมูลและความปลอดภัยที่เหมาะสมตามหลักเกณฑ์ของ PDPA",
          ],
        },
        {
          title: "5. ระยะเวลาในการเก็บรักษาข้อมูล",
          paragraphs: [
            "ข้อมูลบัญชีผู้ใช้: เก็บรักษาตลอดระยะเวลาที่คุณมีบัญชีใช้งานกับเรา และจะลบหรือทำให้ไม่สามารถระบุตัวตนได้ภายใน 30 วันหลังได้รับคำขอลบบัญชี เว้นแต่ข้อมูลที่มีหน้าที่ต้องเก็บตามกฎหมาย",
            "ข้อมูลคำสั่งซื้อ บัญชี และใบกำกับภาษี: เก็บรักษาไม่น้อยกว่า 5 ปี (และไม่เกิน 10 ปีตามอายุความทางกฎหมาย) ตามข้อกำหนดของประมวลรัษฎากรและ พ.ร.บ. การบัญชี",
          ],
        },
        {
          title: "6. สิทธิของเจ้าของข้อมูลส่วนบุคคล (ตาม PDPA)",
          paragraphs: [
            "ภายใต้ พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 คุณมีสิทธิดังต่อไปนี้: (1) สิทธิในการถอนความยินยอม (2) สิทธิขอเข้าถึงและขอรับสำเนาข้อมูล (3) สิทธิขอโอนย้ายข้อมูล (4) สิทธิคัดค้านการประมวลผล (5) สิทธิขอลบ ทำลาย หรือทำให้ข้อมูลไม่สามารถระบุตัวตนได้ (6) สิทธิขอระงับการใช้ข้อมูล (7) สิทธิขอแก้ไขข้อมูลให้ถูกต้องเป็นปัจจุบัน และ (8) สิทธิร้องเรียนต่อสำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (สคส.)",
            `คุณสามารถใช้สิทธิได้โดยส่งคำร้องมาที่อีเมล ${PLACEHOLDERS.dpo} พร้อมระบุชื่อและอีเมลบัญชีของคุณ บริษัทจะตรวจสอบตัวตนและดำเนินการตอบกลับภายใน 30 วันนับจากวันที่ได้รับคำร้องครบถ้วน`,
          ],
        },
        {
          title: "7. มาตรการรักษาความมั่นคงปลอดภัย",
          paragraphs: [
            "บริษัทใช้มาตรการทางเทคนิคและองค์กรที่เหมาะสมเพื่อปกป้องข้อมูลส่วนบุคคล ได้แก่ การเข้ารหัสข้อมูลระหว่างส่งผ่าน HTTPS/TLS, การเข้ารหัสรหัสผ่าน, การควบคุมสิทธิ์การเข้าถึงระดับแถวข้อมูล (Row Level Security), และการจำกัดการเข้าถึงข้อมูลเฉพาะเจ้าหน้าที่ที่เกี่ยวข้อง",
          ],
        },
        {
          title: "8. ข้อมูลของผู้เยาว์และการปรับปรุงนโยบาย",
          paragraphs: [
            "บริการของเราไม่ได้มุ่งเน้นสำหรับผู้เยาว์ที่อายุต่ำกว่า 20 ปีโดยไม่ได้รับความยินยอมจากผู้ใช้อำนาจปกครอง หากพบว่ามีการเก็บข้อมูลผู้เยาว์โดยไม่ได้รับความยินยอม กรุณาติดต่อเราเพื่อดำเนินการลบข้อมูล",
            "บริษัทอาจปรับปรุงนโยบายความเป็นส่วนตัวนี้เป็นครั้งคราว เพื่อให้สอดคล้องกับการเปลี่ยนแปลงของบริการและกฎหมาย โดยจะแจ้งวันที่อัปเดตล่าสุดไว้ด้านบนของหน้านี้",
          ],
        },
      ],
    },
    en: {
      title: "Privacy Policy (PDPA)",
      lastUpdated: "Last updated: 11 December 2026",
      sections: [
        {
          title: "1. Data controller",
          paragraphs: [
            `${PLACEHOLDERS.company} ("we" or "the Company") respects your privacy and protects personal data in accordance with Thailand's Personal Data Protection Act B.E. 2562 (PDPA).`,
            `Address: ${PLACEHOLDERS.address}`,
            `Data Protection Officer (DPO): ${PLACEHOLDERS.dpo} · Tel: ${PLACEHOLDERS.phone} · LINE: ${PLACEHOLDERS.line}`,
          ],
        },
        {
          title: "2. Personal data we collect",
          paragraphs: [
            "Account & identity data: name, email, phone number, profile photo, user ID, and basic profile details received from Google (name, email, avatar) when you choose Google Sign-In.",
            "Order & delivery data: shipping addresses, recipient name and phone, items and custom dimensions, order history, and payment slips.",
            "Tax & KYC data (only when provided): national ID, tax ID, branch code, billing address, and corporate KYC documents when requesting full tax invoices, dealer registration, or credit lines.",
            "Technical & usage data: essential cookies and local storage required for sign-in sessions, shopping cart, language preference, and cookie consent records.",
          ],
        },
        {
          title: "3. Purposes and legal bases",
          paragraphs: [
            "Contract performance: account creation, order fulfillment, custom production, payment verification, delivery, and after-sales support.",
            "Legal obligation: issuing tax invoices, bookkeeping, and statutory record retention.",
            "Legitimate interest: fraud prevention, platform security, and service improvement.",
            "Consent: marketing communications and optional analytics/marketing cookies, which you may withdraw at any time.",
          ],
        },
        {
          title: "4. Disclosure and cross-border transfers",
          paragraphs: [
            "We do not sell your personal data. We share data only as necessary with service providers including Supabase (database and authentication), Vercel (hosting), Resend (transactional email), shipping carriers, payment providers, and authorities where required by law.",
            "Some cloud infrastructure providers operate servers outside Thailand. We select providers that maintain appropriate data protection safeguards in line with PDPA requirements.",
          ],
        },
        {
          title: "5. Data retention",
          paragraphs: [
            "Account data is retained while your account remains active and deleted or anonymized within 30 days of a verified deletion request, except where retention is required by law.",
            "Order, accounting, and tax invoice records are retained for at least 5 years (and up to 10 years where required) in compliance with Thai tax and accounting laws.",
          ],
        },
        {
          title: "6. Your rights under PDPA",
          paragraphs: [
            "Under the PDPA, you have the right to: (1) withdraw consent, (2) access and obtain a copy of your data, (3) request data portability, (4) object to processing, (5) request deletion or anonymization, (6) request restriction of processing, (7) request correction, and (8) lodge a complaint with the Personal Data Protection Committee (PDPC).",
            `To exercise your rights, contact our DPO at ${PLACEHOLDERS.dpo} with your name and account email. We will verify your identity and respond within 30 days.`,
          ],
        },
        {
          title: "7. Security measures",
          paragraphs: [
            "We implement appropriate technical and organizational safeguards including HTTPS/TLS encryption in transit, hashed passwords, database Row Level Security (RLS), and role-based access control.",
          ],
        },
        {
          title: "8. Minors and policy updates",
          paragraphs: [
            "Our services are not intended for individuals under 20 without parental consent. Contact us if you believe a minor's data was collected without consent.",
            "We may update this Privacy Policy periodically to reflect legal or operational changes, with the revision date shown above.",
          ],
        },
      ],
    },
  },
  cookies: {
    th: {
      title: "นโยบายคุกกี้",
      lastUpdated: "อัปเดตล่าสุด: 11 ธันวาคม 2569",
      sections: [
        {
          title: "1. คุกกี้และ Local Storage คืออะไร",
          paragraphs: [
            "คุกกี้ (Cookies) และ Local Storage คือไฟล์ข้อมูลขนาดเล็กที่เบราว์เซอร์จัดเก็บบนอุปกรณ์ของคุณเมื่อเข้าชมเว็บไซต์ เพื่อช่วยให้เว็บไซต์ทำงานได้อย่างถูกต้อง จดจำสถานะการเข้าสู่ระบบ ตะกร้าสินค้า และภาษาที่คุณเลือก",
          ],
        },
        {
          title: "2. ประเภทของคุกกี้ที่เราใช้งาน",
          paragraphs: [
            "2.1 คุกกี้ที่จำเป็นอย่างยิ่ง (Strictly Necessary — ไม่ต้องขอความยินยอม): ใช้สำหรับการยืนยันตัวตนและการรักษาสถานะการเข้าสู่ระบบ (Supabase auth session), การเก็บรายการในตะกร้าสินค้า, และความปลอดภัยของระบบ หากปิดใช้งานเว็บไซต์อาจไม่สามารถทำงานได้ตามปกติ",
            "2.2 คุกกี้เพื่อการทำงานและการจดจำค่า (Functional): ใช้จดจำภาษาที่เลือก (locale), สินค้าที่ดูล่าสุด (recently-viewed), และบันทึกการเลือกความยินยอมคุกกี้ของคุณ (cookie-consent)",
            '2.3 คุกกี้เพื่อการวิเคราะห์ การแนะนำ และการตลาด (Analytics & Marketing — ต้องได้รับความยินยอม): ใช้สำหรับเครื่องมือวัดผลการใช้งาน หรือการติดตามลิงก์แนะนำจากตัวแทน (Affiliate) โดยจะเปิดใช้งานเฉพาะเมื่อคุณกด "ยอมรับทั้งหมด" ในแบนเนอร์คุกกี้',
          ],
        },
        {
          title: "3. ระยะเวลาการจัดเก็บคุกกี้",
          paragraphs: [
            "คุกกี้แบบชั่วคราว (Session Cookies) จะถูกลบเมื่อคุณปิดเบราว์เซอร์ ส่วนคุกกี้แบบถาวร (Persistent Cookies / Local Storage) เช่น การตั้งค่าภาษาและความยินยอมคุกกี้ จะถูกเก็บไว้จนกว่าจะหมดอายุหรือคุณลบข้อมูลในเบราว์เซอร์",
          ],
        },
        {
          title: "4. การจัดการและเปลี่ยนแปลงการตั้งค่าคุกกี้",
          paragraphs: [
            'คุณสามารถเปลี่ยนใจหรือถอนความยินยอมคุกกี้ได้ทุกเมื่อ โดยกดปุ่ม "ตั้งค่าคุกกี้" ด้านล่างของหน้านี้ หรือที่ส่วนท้ายของเว็บไซต์ รวมถึงสามารถตั้งค่าลบหรือบล็อกคุกกี้ผ่านเมนูการตั้งค่าของเบราว์เซอร์ที่คุณใช้งาน',
          ],
        },
      ],
    },
    en: {
      title: "Cookie Policy",
      lastUpdated: "Last updated: 11 December 2026",
      sections: [
        {
          title: "1. What are cookies and local storage",
          paragraphs: [
            "Cookies and local storage are small files saved in your browser when you visit a website so the site can function properly, keep you signed in, remember your cart, and save your language preference.",
          ],
        },
        {
          title: "2. Types of cookies we use",
          paragraphs: [
            "2.1 Strictly necessary cookies (no consent required): Used for authentication and session persistence (Supabase auth session), shopping cart state, and security. Disabling these may break core features.",
            "2.2 Functional cookies & storage: Remembers your chosen language (locale), recently viewed items, and your cookie consent choice (cookie-consent).",
            '2.3 Analytics, referral, and marketing cookies (consent required): Used for site analytics or affiliate referral tracking. These load only when you choose "Accept all" in the cookie banner.',
          ],
        },
        {
          title: "3. Cookie retention",
          paragraphs: [
            "Session cookies expire when you close your browser. Persistent cookies and local storage (such as language preference and consent choice) remain until they expire or you clear your browser data.",
          ],
        },
        {
          title: "4. Managing your cookie preferences",
          paragraphs: [
            'You can update or withdraw your cookie consent at any time using the "Cookie Settings" button below or in the website footer, or by clearing/blocking cookies in your browser settings.',
          ],
        },
      ],
    },
  },
};

const LEGACY_PUBLIC_SITE = "https://wpallin1-shop.vercel.app";

function applyLegalTokens(text: string, locale: "th" | "en"): string {
  const address =
    locale === "th"
      ? `${siteConfig.address.line1} ${siteConfig.address.line2} ${siteConfig.address.city}`
      : `${siteConfig.addressEn.line1}, ${siteConfig.addressEn.line2}, ${siteConfig.addressEn.city}, ${siteConfig.addressEn.country}`;
  const company =
    locale === "th" ? siteConfig.legalName : siteConfig.legalNameEn;
  return text
    .replaceAll(PLACEHOLDERS.company, company)
    .replaceAll(PLACEHOLDERS.address, address)
    .replaceAll(PLACEHOLDERS.dpo, siteConfig.emailTo)
    .replaceAll(PLACEHOLDERS.phone, siteConfig.phoneDisplay)
    .replaceAll(PLACEHOLDERS.line, siteConfig.lineId)
    .replaceAll(LEGACY_PUBLIC_SITE, getPublicUrl().replace(/\/$/, ""));
}

export function getLegalPage(
  page: keyof typeof legalPages,
  locale: Locale,
): LegalPageContent {
  const key = locale === "th" ? "th" : "en";
  const content = legalPages[page][key];
  return {
    title: applyLegalTokens(content.title, key),
    lastUpdated: content.lastUpdated,
    sections: content.sections.map((section) => ({
      title: applyLegalTokens(section.title, key),
      paragraphs: section.paragraphs.map((paragraph) =>
        applyLegalTokens(paragraph, key),
      ),
    })),
  };
}

export function legalPageMeta(
  page: keyof typeof legalPages,
  locale: Locale,
): { title: string; description: string } {
  const content = getLegalPage(page, locale);
  const raw = content.sections[0]?.paragraphs[0] ?? content.title;
  return {
    title: `${content.title} | WP ALL`,
    description: raw.replace(/\s+/g, " ").slice(0, 160),
  };
}
