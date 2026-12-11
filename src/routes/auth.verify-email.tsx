import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { confirmEmailVerificationFn } from "@/lib/server-fns/email-verification";
import { noIndexHead } from "@/lib/seo";

const verifySearchSchema = z.object({
  token: z.string().optional(),
});

export const Route = createFileRoute("/auth/verify-email")({
  ssr: false,
  head: noIndexHead,
  validateSearch: (search) => verifySearchSchema.parse(search),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { token } = useSearch({ from: "/auth/verify-email" });
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("ไม่พบลิงก์ยืนยันอีเมล");
      return;
    }
    let cancelled = false;
    void confirmEmailVerificationFn({ data: { token } })
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          await supabase.auth.refreshSession().catch(() => undefined);
          setStatus("ok");
          setMessage(
            res.email
              ? `ยืนยันอีเมล ${res.email} เรียบร้อยแล้ว`
              : "ยืนยันอีเมลเรียบร้อยแล้ว",
          );
        } else {
          setStatus("error");
          setMessage(res.error ?? "ยืนยันอีเมลไม่สำเร็จ");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus("error");
          setMessage("ยืนยันอีเมลไม่สำเร็จ กรุณาลองใหม่");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
      {status === "loading" && (
        <>
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="mt-4 text-sm text-muted-foreground">
            กำลังยืนยันอีเมล...
          </p>
        </>
      )}
      {status === "ok" && (
        <>
          <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="size-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold">ยืนยันอีเมลแล้ว</h1>
          <p className="mt-2 text-sm text-muted-foreground">{message}</p>
          <div className="mt-6 flex gap-3">
            <Button className="min-h-11" asChild>
              <Link to="/account">ไปหน้าบัญชีของฉัน</Link>
            </Button>
            <Button className="min-h-11" variant="outline" asChild>
              <Link to="/shop">กลับหน้าร้าน</Link>
            </Button>
          </div>
        </>
      )}
      {status === "error" && (
        <>
          <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <XCircle className="size-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold">ยืนยันอีเมลไม่สำเร็จ</h1>
          <p className="mt-2 text-sm text-muted-foreground">{message}</p>
          <div className="mt-6 flex gap-3">
            <Button className="min-h-11" asChild>
              <Link to="/account">ไปหน้าบัญชีเพื่อขอลิงก์ใหม่</Link>
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
