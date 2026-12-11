import { Text } from "@react-email/components";

import { BaseEmailLayout, emailTextStyle } from "./base-layout";

type VerifyEmailProps = {
  fullName?: string;
  href: string;
};

export function VerifyEmail({ fullName, href }: VerifyEmailProps) {
  return (
    <BaseEmailLayout
      preview="ยืนยันอีเมลสำหรับบัญชี WP ALL Shop"
      title="ยืนยันอีเมลของคุณ"
      ctaHref={href}
      ctaLabel="ยืนยันอีเมล"
    >
      <Text style={emailTextStyle}>
        สวัสดี{fullName ? `คุณ ${fullName}` : ""}
      </Text>
      <Text style={emailTextStyle}>
        กดปุ่มด้านล่างเพื่อยืนยันอีเมลสำหรับใช้กู้รหัสผ่านและรับแจ้งเตือนสถานะคำสั่งซื้อ
        ลิงก์นี้มีอายุ 24 ชั่วโมง
      </Text>
    </BaseEmailLayout>
  );
}
