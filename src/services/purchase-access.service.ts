import type { SupabaseClient } from "@supabase/supabase-js";

export const SIGN_IN_TO_PAY_MESSAGE = "กรุณาเข้าสู่ระบบก่อนชำระเงิน";

const PARTNER_PAYMENT_ROLES = new Set(["dealer", "admin", "super_admin"]);

/**
 * Any signed-in customer can place a retail order. Rejected or suspended
 * accounts cannot. A dealer who still has a temporary password must replace
 * it first. Dealer price is decided separately in the price resolver.
 */
export async function assertCanPurchase(
  supabase: SupabaseClient,
  userId: string | null | undefined,
): Promise<void> {
  if (!userId) throw new Error(SIGN_IN_TO_PAY_MESSAGE);

  const { data: profile } = await supabase
    .from("profiles")
    .select("account_status, must_change_password")
    .eq("id", userId)
    .maybeSingle();

  if (
    profile?.account_status === "rejected" ||
    profile?.account_status === "suspended"
  ) {
    throw new Error("บัญชีนี้ยังสั่งซื้อไม่ได้ ติดต่อร้านค้า");
  }
  if (profile?.must_change_password) {
    throw new Error("กรุณาตั้งรหัสผ่านใหม่ก่อนเริ่มสั่งซื้อ");
  }
}

/** Wallet and credit stay on approved partner accounts. Retail pays by transfer. */
export async function assertPartnerPaymentMethod(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  const allowed = (roles ?? []).some((row) =>
    PARTNER_PAYMENT_ROLES.has(row.role as string),
  );
  if (!allowed) {
    throw new Error("กระเป๋าเงินและเครดิตใช้ได้เฉพาะบัญชีพาร์ทเนอร์");
  }
}
