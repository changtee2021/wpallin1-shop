import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { GoogleAuthButton, PasswordInput } from "@/components/auth/auth-fields";
import { AuthWelcomeShell } from "@/components/auth/auth-welcome-shell";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authRedirectTarget, translateAuthError } from "@/lib/auth-errors";
import { requireCommerce } from "@/lib/commerce-guard";
import { noIndexHead } from "@/lib/seo";
import { authServerFnOptions } from "@/lib/server-fn-auth";
import { requestEmailVerificationFn } from "@/lib/server-fns/email-verification";

const signupSearchSchema = z.object({
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/signup")({
  ssr: false,
  head: noIndexHead,
  validateSearch: (search) => signupSearchSchema.parse(search),
  beforeLoad: requireCommerce,
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/signup" });
  const { signUp, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) nextErrors.fullName = "กรอกชื่อลูกค้า";
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length < 9) nextErrors.phone = "กรอกเบอร์โทรให้ถูกต้อง";
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      nextErrors.email = "กรอกอีเมลให้ถูกต้อง";
    }
    if (password.length < 8) nextErrors.password = "รหัสผ่านอย่างน้อย 8 ตัว";
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = "รหัสผ่านไม่ตรงกัน";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      const result = await signUp(
        trimmedEmail,
        password,
        fullName.trim(),
        phoneDigits,
        companyName.trim() || undefined,
      );
      if (result.needsEmailConfirmation) {
        setNeedsConfirm(true);
        return;
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (user) {
        await supabase
          .from("profiles")
          .update({
            full_name: fullName.trim(),
            phone: phoneDigits,
            ...(companyName.trim() ? { company_name: companyName.trim() } : {}),
          })
          .eq("id", user.id)
          .then(() => undefined, () => undefined);
        if (trimmedEmail) {
          void requestEmailVerificationFn({
            ...authServerFnOptions(sessionData.session?.access_token),
          }).catch(() => undefined);
        }
      }
      toast.success("สมัครแล้ว");
      if (redirect) {
        void navigate(authRedirectTarget(redirect));
        return;
      }
      void navigate({ to: "/shop" });
    } catch (err) {
      const message = translateAuthError(
        err instanceof Error ? err.message : "",
        "สมัครไม่สำเร็จ",
      );
      setFieldErrors({ email: message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  if (needsConfirm) {
    return (
      <AuthWelcomeShell
        title="ยืนยันอีเมลของคุณ"
        subtitle={`เราส่งลิงก์ยืนยันไปที่ ${email} แล้ว เปิดอีเมลแล้วกดลิงก์ก่อนเข้าสู่ระบบ`}
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheck className="size-7" />
          </div>
          <Button variant="outline" className="min-h-12 w-full rounded-2xl" asChild>
            <Link to="/login" search={{ tab: "login", redirect }}>
              ไปหน้าเข้าสู่ระบบ
            </Link>
          </Button>
        </div>
      </AuthWelcomeShell>
    );
  }

  return (
    <AuthWelcomeShell
      title="สมัครลูกค้าทั่วไป"
      subtitle="สมัครฟรีเพื่อสั่งสินค้าในราคาปลีก และติดตามออเดอร์ได้ทุกขั้นตอน"
    >
      <div className="space-y-4">
        <GoogleAuthButton
          disabled={loading}
          onClick={() => {
            void signInWithGoogle().catch((err) => {
              toast.error(
                translateAuthError(
                  err instanceof Error ? err.message : "",
                  "สมัครด้วย Google ไม่สำเร็จ",
                ),
              );
            });
          }}
        >
          ดำเนินการต่อด้วย Google
        </GoogleAuthButton>

        <div className="relative flex items-center py-1">
          <div className="grow border-t" />
          <span className="mx-3 shrink text-xs text-muted-foreground">หรือ</span>
          <div className="grow border-t" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="signup-name">
              ชื่อลูกค้า <span className="text-destructive">*</span>
            </Label>
            <Input
              id="signup-name"
              className="h-12 rounded-2xl"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
              aria-invalid={Boolean(fieldErrors.fullName)}
            />
            <FieldError>{fieldErrors.fullName}</FieldError>
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-company">
              ชื่อร้านค้า / บริษัท / องค์กร{" "}
              <span className="text-xs font-normal text-muted-foreground">
                (ไม่บังคับ)
              </span>
            </Label>
            <Input
              id="signup-company"
              className="h-12 rounded-2xl"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              autoComplete="organization"
              placeholder="เช่น ร้านผ้าม่าน... หรือ บจก...."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-phone">
              เบอร์โทร <span className="text-destructive">*</span>
            </Label>
            <Input
              id="signup-phone"
              className="h-12 rounded-2xl"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              required
              aria-invalid={Boolean(fieldErrors.phone)}
            />
            <FieldError>{fieldErrors.phone}</FieldError>
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-email">
              อีเมล <span className="text-destructive">*</span>
            </Label>
            <Input
              id="signup-email"
              type="email"
              className="h-12 rounded-2xl"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              aria-invalid={Boolean(fieldErrors.email)}
            />
            <FieldError>{fieldErrors.email}</FieldError>
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-password">
              รหัสผ่าน <span className="text-destructive">*</span>
            </Label>
            <PasswordInput
              id="signup-password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              minLength={8}
              required
              invalid={Boolean(fieldErrors.password)}
            />
            <FieldError>{fieldErrors.password}</FieldError>
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-confirm-password">
              ยืนยันรหัสผ่าน <span className="text-destructive">*</span>
            </Label>
            <PasswordInput
              id="signup-confirm-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
              minLength={8}
              required
              invalid={Boolean(fieldErrors.confirmPassword)}
            />
            <FieldError>{fieldErrors.confirmPassword}</FieldError>
          </div>
          <Button
            type="submit"
            className="min-h-12 w-full rounded-2xl text-base font-medium"
            disabled={loading}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : "สมัคร"}
          </Button>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            การสมัครสมาชิกถือว่าคุณยอมรับ{" "}
            <Link
              to="/terms"
              className="underline underline-offset-2 hover:text-foreground"
            >
              เงื่อนไขการใช้บริการ
            </Link>{" "}
            และ{" "}
            <Link
              to="/privacy"
              className="underline underline-offset-2 hover:text-foreground"
            >
              นโยบายความเป็นส่วนตัว (PDPA)
            </Link>
          </p>
          <p className="pt-1 text-center text-sm text-muted-foreground">
            มีบัญชีแล้ว?{" "}
            <Link
              to="/login"
              search={{ tab: "login", redirect }}
              className="font-semibold text-foreground underline underline-offset-4"
            >
              เข้าสู่ระบบ
            </Link>
          </p>
        </form>
      </div>
    </AuthWelcomeShell>
  );
}
