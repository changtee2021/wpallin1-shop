import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

import { navigateAfterAuth } from "@/lib/auth-errors";
import { noIndexHead } from "@/lib/seo";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: noIndexHead,
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    let settled = false;
    const finish = (hasSession: boolean) => {
      if (settled) return;
      settled = true;
      if (hasSession) {
        navigateAfterAuth(navigate);
      } else {
        void navigate({ to: "/login" });
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) finish(true);
    });

    void (async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          console.warn("[auth] exchangeCodeForSession:", error.message);
          finish(false);
          return;
        }
        window.history.replaceState({}, "", "/auth/callback");
        finish(true);
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (data.session) finish(true);
    })();

    const timer = window.setTimeout(() => {
      void supabase.auth.getSession().then(({ data }) => {
        finish(Boolean(data.session));
      });
    }, 8000);

    return () => {
      window.clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}
