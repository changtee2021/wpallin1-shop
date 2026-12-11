import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  sendVerificationEmail,
  verifyEmailToken,
} from "@/services/email-verification.service";

export const requestEmailVerificationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return sendVerificationEmail(context.userId);
  });

export const confirmEmailVerificationFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().min(10).max(2048) }).parse(input),
  )
  .handler(async ({ data }) => {
    return verifyEmailToken(data.token);
  });
