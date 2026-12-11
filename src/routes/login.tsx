import {
  createFileRoute,
  Link,
  redirect as routerRedirect,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { GoogleAuthButton, PasswordInput } from "@/components/auth/auth-fields";
import { AuthWelcomeShell } from "@/components/auth/auth-welcome-shell";
import { ArrowFillLink } from "@/components/brand/arrow-fill-link";
import { PageLoading } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { useT } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { signInWithDealerCode } from "@/lib/api.functions";
import {
  looksLikeDealerCode,
  normalizeDealerCode,
} from "@/lib/dealer-provinces";
import {
  translateAuthError,
  navigateAfterAuth,
  POST_AUTH_PATH,
  authRedirectTarget,
} from "@/lib/auth-errors";
import { getSessionUser } from "@/lib/auth-session";
import { noIndexHead } from "@/lib/seo";

const loginSearchSchema = z.object({
  tab: z.enum(["login", "signup"]).optional().catch("login"),
  redirect: z.string().optional(),
});

type AuthView = "tabs" | "forgot" | "verify-email";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: noIndexHead,
  validateSearch: (search) => loginSearchSchema.parse(search),
  pendingComponent: () => (
    <PageLoading variant="detail" className="min-h-screen" />
  ),
  beforeLoad: async ({ search }) => {
    const user = await getSessionUser();
    if (user) {
      throw routerRedirect(
        search.redirect ? authRedirectTarget(search.redirect) : { to: POST_AUTH_PATH },
      );
    }
  },
  component: LoginPage,
});

function LoginPage() {
  const { t } = useT();
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/login" });
  const { signIn, resetPassword, signInWithGoogle } = useAuth();

  const [view, setView] = useState<AuthView>("tabs");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function goAfterAuth() {
    if (redirect) {
      void navigate(authRedirectTarget(redirect));
      return;
    }
    navigateAfterAuth(navigate);
  }

  function backToLogin() {
    setFieldErrors({});
    setView("tabs");
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    const identifier = email.trim();
    const isDealerCode = looksLikeDealerCode(identifier);
    const phoneDigits = identifier.replace(/\D/g, "");
    const isPhoneLogin =
      !isDealerCode && !identifier.includes("@") && phoneDigits.length >= 9;
    if (!identifier) nextErrors.email = "กรอกอีเมล เบอร์โทร หรือรหัสตัวแทน";
    else if (!isDealerCode && !isPhoneLogin && !identifier.includes("@")) {
      nextErrors.email = "กรอกอีเมล เบอร์โทร หรือรหัสตัวแทนแบบ WPD-BKK-0001";
    }
    if (!password) nextErrors.password = "กรอกรหัสผ่าน";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setLoading(true);
    try {
      if (isDealerCode) {
        const tokens = await signInWithDealerCode({
          data: { code: normalizeDealerCode(identifier), password },
        });
        const { error } = await supabase.auth.setSession({
          access_token: tokens.accessToken,
          refresh_token: tokens.refreshToken,
        });
        if (error) throw error;
      } else {
        const loginEmail = isPhoneLogin
          ? `p${phoneDigits}@member.wpall.local`
          : identifier;
        await signIn(loginEmail, password);
      }
      toast.success("เข้าสู่ระบบสำเร็จ");
      goAfterAuth();
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      const message =
        isDealerCode && /[\u0E00-\u0E7F]/.test(raw)
          ? raw
          : translateAuthError(raw, "เข้าสู่ระบบไม่สำเร็จ");
      setFieldErrors({ password: message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setFieldErrors({ email: "กรอกอีเมล" });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await resetPassword(email.trim());
      toast.success("ส่งลิงก์รีเซ็ตรหัสผ่านไปที่อีเมลแล้ว");
      backToLogin();
    } catch (err) {
      const message = translateAuthError(
        err instanceof Error ? err.message : "",
        "ส่งลิงก์ไม่สำเร็จ",
      );
      setFieldErrors({ email: message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  if (view === "verify-email") {
    return (
      <AuthWelcomeShell
        title="ยืนยันอีเมลของคุณ"
        subtitle={`เราส่งลิงก์ยืนยันไปที่ ${email} แล้ว เปิดอีเมลแล้วกดลิงก์เพื่อเปิดใช้งานบัญชี`}
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheck className="size-7" />
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 w-full rounded-2xl"
            onClick={() => backToLogin()}
          >
            {t("auth.backToLogin")}
          </Button>
        </div>
      </AuthWelcomeShell>
    );
  }

  if (view === "forgot") {
    return (
      <AuthWelcomeShell
        title="ลืมรหัสผ่าน"
        subtitle="กรอกอีเมลที่ใช้สมัคร เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้"
        showBack
        onBack={() => {
          setFieldErrors({});
          setView("tabs");
        }}
      >
        <form onSubmit={handleForgotPassword} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="forgot-email">{t("auth.email")}</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              className="h-12 rounded-2xl"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldErrors((prev) => ({ ...prev, email: "" }));
              }}
              required
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={
                fieldErrors.email ? "forgot-email-error" : undefined
              }
            />
            <FieldError id="forgot-email-error">
              {fieldErrors.email}
            </FieldError>
          </div>
          <Button
            type="submit"
            className="min-h-12 w-full rounded-2xl"
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              "ส่งลิงก์รีเซ็ตรหัสผ่าน"
            )}
          </Button>
        </form>
      </AuthWelcomeShell>
    );
  }

  return (
    <AuthWelcomeShell
      title="เข้าสู่ระบบ WP ALL"
      subtitle=""
    >
      <div className="space-y-4">
        <GoogleAuthButton
          disabled={loading}
          onClick={() => {
            void signInWithGoogle().catch((err) => {
              toast.error(
                translateAuthError(
                  err instanceof Error ? err.message : "",
                  "เข้าสู่ระบบด้วย Google ไม่สำเร็จ",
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

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login-email">
              อีเมล / เบอร์โทร / รหัสตัวแทน
            </Label>
            <Input
              id="login-email"
              type="text"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="username"
              className="h-12 rounded-2xl"
              placeholder="อีเมล, เบอร์โทร หรือ WPD-BKK-0001"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldErrors((prev) => ({ ...prev, email: "" }));
              }}
              required
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              aria-describedby={
                fieldErrors.email ? "login-email-error" : undefined
              }
            />
            <FieldError id="login-email-error">
              {fieldErrors.email}
            </FieldError>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">{t("auth.password")}</Label>
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => {
                  setFieldErrors({});
                  setView("forgot");
                }}
              >
                {t("auth.forgotPassword")}
              </button>
            </div>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                setFieldErrors((prev) => ({ ...prev, password: "" }));
              }}
              autoComplete="current-password"
              required
              invalid={Boolean(fieldErrors.password)}
              describedBy={
                fieldErrors.password ? "login-password-error" : undefined
              }
            />
            <FieldError id="login-password-error">
              {fieldErrors.password}
            </FieldError>
          </div>
          <Button
            type="submit"
            className="min-h-12 w-full rounded-2xl text-base font-medium"
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              t("auth.login.title")
            )}
          </Button>
        </form>

        <div className="border-t pt-4">
          <div className="grid grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] gap-2.5">
            <Button
              variant="outline"
              className="min-h-12 w-full rounded-full px-3 text-xs sm:text-sm"
              asChild
            >
              <Link to="/signup" search={{ redirect }}>
                <span className="truncate">สมัครลูกค้าทั่วไป</span>
              </Link>
            </Button>
            <ArrowFillLink
              to="/dealer/register"
              className="min-h-12 w-full text-xs whitespace-nowrap sm:text-sm"
            >
              สมัครเป็นพาร์ทเนอร์
            </ArrowFillLink>
          </div>
        </div>
      </div>
    </AuthWelcomeShell>
  );
}
