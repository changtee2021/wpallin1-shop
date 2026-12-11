import { Loader2, MailWarning } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { requestEmailVerificationFn } from "@/lib/server-fns/email-verification";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";

export function isShopEmailVerified(
  user: { email?: string | null; app_metadata?: Record<string, unknown> } | null,
): boolean {
  if (!user?.email || user.email.endsWith("@member.wpall.local")) return true;
  const meta = user.app_metadata ?? {};
  return Boolean(
    meta.shop_email_verified_at && meta.shop_email_verified_email === user.email,
  );
}

export function EmailVerificationBanner() {
  const { user, session } = useAuth();
  const authOptions = useAuthServerFnOptions(session);
  const [sending, setSending] = useState(false);

  if (!user?.email || isShopEmailVerified(user)) return null;

  async function handleResend() {
    setSending(true);
    try {
      const res = await requestEmailVerificationFn({ ...authOptions });
      if (res.alreadyVerified) {
        toast.success("อีเมลนี้ยืนยันแล้ว");
      } else if (!res.sent) {
        toast.error("ระบบส่งอีเมลยังไม่พร้อมใช้งาน (ยังไม่ได้ตั้งค่า RESEND_API_KEY / EMAIL_FROM)");
      } else {
        toast.success(`ส่งลิงก์ยืนยันไปที่ ${user?.email} แล้ว`);
      }
    } catch {
      toast.error("ส่งลิงก์ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="border-amber-200 bg-amber-50">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
        <div className="flex items-start gap-2.5">
          <MailWarning className="mt-0.5 size-4 shrink-0" />
          <p>
            ยังไม่ยืนยันอีเมล ({user.email}) — ยืนยันไว้เพื่อกู้รหัสผ่านและรับสถานะออเดอร์
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="min-h-10"
          disabled={sending}
          onClick={() => void handleResend()}
        >
          {sending ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : null}
          ส่งลิงก์ยืนยันอีกครั้ง
        </Button>
      </CardContent>
    </Card>
  );
}
