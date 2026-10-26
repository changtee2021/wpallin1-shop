import { createFileRoute } from "@tanstack/react-router";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "cache-control": "no-store" };

export const Route = createFileRoute("/api/liff/partner-inquiries")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { authorizeLiffStaff } =
          await import("@/services/line-liff-auth.service");
        const auth = await authorizeLiffStaff(request);
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status });
        }

        const { getAdminClient } = await import("@/lib/server-fns/_shared");
        const { getPartnerInquiry, listPartnerInquiries, partnerSalesPickers } =
          await import("@/services/partner-inquiry.service");
        const supabase = await getAdminClient();
        const id = new URL(request.url).searchParams.get("id");

        try {
          if (id) {
            if (!UUID_RE.test(id)) {
              return Response.json({ error: "not_found" }, { status: 404 });
            }
            const inquiry = await getPartnerInquiry(supabase, id);
            if (!inquiry) {
              return Response.json({ error: "not_found" }, { status: 404 });
            }
            return Response.json(
              { inquiry, salesPickers: partnerSalesPickers() },
              { headers: NO_STORE },
            );
          }
          const inquiries = await listPartnerInquiries(supabase);
          return Response.json({ inquiries }, { headers: NO_STORE });
        } catch (err) {
          console.error("[api/liff/partner-inquiries]", err);
          return Response.json({ error: "server_error" }, { status: 500 });
        }
      },
      POST: async ({ request }) => {
        const { authorizeLiffStaff } =
          await import("@/services/line-liff-auth.service");
        const auth = await authorizeLiffStaff(request);
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status });
        }

        let body: { id?: unknown; contactedBy?: unknown; note?: unknown };
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "bad_request" }, { status: 400 });
        }

        const { getAdminClient } = await import("@/lib/server-fns/_shared");
        const {
          getPartnerInquiry,
          markPartnerInquiryContacted,
          partnerSalesPickers,
        } = await import("@/services/partner-inquiry.service");

        const id = typeof body.id === "string" ? body.id : "";
        const contactedBy =
          typeof body.contactedBy === "string" ? body.contactedBy.trim() : "";
        const note = typeof body.note === "string" ? body.note : undefined;
        if (
          !UUID_RE.test(id) ||
          !partnerSalesPickers().includes(contactedBy) ||
          (note !== undefined && note.length > 500)
        ) {
          return Response.json({ error: "bad_request" }, { status: 400 });
        }

        const supabase = await getAdminClient();
        try {
          const result = await markPartnerInquiryContacted(supabase, {
            id,
            contactedBy,
            lineUserId: auth.userId,
            note,
          });
          if (!result.ok) {
            return Response.json(
              { error: result.reason, contactedBy: result.contactedBy ?? null },
              { status: result.reason === "not_found" ? 404 : 409 },
            );
          }

          const [{ partnerContactedLineCard }, { pushLineStaffFlex }] =
            await Promise.all([
              import("@/lib/line/partner-inquiry-card"),
              import("@/services/line-push.service"),
            ]);
          const notified = await pushLineStaffFlex(
            partnerContactedLineCard(result.inquiry),
          );
          const inquiry = await getPartnerInquiry(supabase, id);
          return Response.json(
            { inquiry, salesPickers: partnerSalesPickers(), notified },
            { headers: NO_STORE },
          );
        } catch (err) {
          console.error("[api/liff/partner-inquiries] contacted", err);
          return Response.json({ error: "server_error" }, { status: 500 });
        }
      },
    },
  },
});
