import { createHmac, timingSafeEqual } from "node:crypto";
import { render } from "@react-email/render";

import { VerifyEmail } from "@/emails/verify-email";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { absoluteUrl } from "@/lib/public-url";
import { sendEmail } from "@/services/email.service";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

type VerificationPayload = {
  uid: string;
  email: string;
  exp: number;
};

function signingSecret(): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  return secret;
}

function signPayload(encoded: string): string {
  return createHmac("sha256", signingSecret())
    .update(`shop-email-verify:${encoded}`)
    .digest("base64url");
}

function createToken(payload: VerificationPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${signPayload(encoded)}`;
}

function parseToken(token: string): VerificationPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = signPayload(encoded);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<VerificationPayload>;
    if (
      typeof parsed.uid !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, email: parsed.email, exp: parsed.exp };
  } catch {
    return null;
  }
}

export async function sendVerificationEmail(
  userId: string,
): Promise<{ sent: boolean; alreadyVerified?: boolean; reason?: string }> {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data.user) {
    throw new Error(error?.message ?? "ไม่พบบัญชีผู้ใช้");
  }

  const email = data.user.email?.trim();
  if (!email) {
    throw new Error("บัญชีนี้ยังไม่มีอีเมล");
  }

  const appMeta = (data.user.app_metadata ?? {}) as Record<string, unknown>;
  if (
    appMeta.shop_email_verified_at &&
    appMeta.shop_email_verified_email === email
  ) {
    return { sent: false, alreadyVerified: true };
  }

  const token = createToken({
    uid: userId,
    email,
    exp: Date.now() + TOKEN_TTL_MS,
  });
  const href = absoluteUrl(`/auth/verify-email?token=${encodeURIComponent(token)}`);
  const fullName =
    typeof data.user.user_metadata?.full_name === "string"
      ? data.user.user_metadata.full_name
      : undefined;

  const html = await render(VerifyEmail({ fullName, href }));
  const delivered = await sendEmail(
    email,
    "ยืนยันอีเมลของคุณ — WP ALL Shop",
    html,
  );
  if (!delivered) {
    return { sent: false, reason: "not_configured" };
  }
  return { sent: true };
}

export async function verifyEmailToken(
  token: string,
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const payload = parseToken(token);
  if (!payload) {
    return { ok: false, error: "ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว" };
  }

  const { data, error } = await supabaseAdmin.auth.admin.getUserById(
    payload.uid,
  );
  if (error || !data.user) {
    return { ok: false, error: "ไม่พบบัญชีผู้ใช้" };
  }

  const currentEmail = data.user.email?.trim();
  if (!currentEmail || currentEmail.toLowerCase() !== payload.email.toLowerCase()) {
    return { ok: false, error: "อีเมลของบัญชีเปลี่ยนแปลงแล้ว กรุณาขอลิงก์ใหม่" };
  }

  const existingMeta = (data.user.app_metadata ?? {}) as Record<string, unknown>;
  const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
    payload.uid,
    {
      app_metadata: {
        ...existingMeta,
        shop_email_verified_at: new Date().toISOString(),
        shop_email_verified_email: currentEmail,
      },
    },
  );
  if (updateErr) {
    return { ok: false, error: "บันทึกการยืนยันไม่สำเร็จ" };
  }

  return { ok: true, email: currentEmail };
}
