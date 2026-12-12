import {
  createFileRoute,
  Link,
  Navigate,
  redirect,
} from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Store,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DealerRegisterBenefits } from "@/components/dealer/dealer-register-benefits";
import { DealerRegisterSteps } from "@/components/dealer/dealer-register-steps";
import { PageHeader } from "@/components/layout/page-header";
import { BusinessContactForm } from "@/components/storefront/business-contact-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useDealerApplication } from "@/hooks/use-dealer-application";
import {
  dealerApplicationStatusLabel,
  dealerBusinessTypeLabel,
} from "@/lib/dealer.constants";
import { COMMERCE_ENABLED } from "@/lib/features";
import { noIndexHead } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { getMyDealerApplication } from "@/services/dealer.service";

export const Route = createFileRoute("/_store/dealer/register")({
  head: noIndexHead,
  beforeLoad: () => {
    // Account-based applications need login; brand mode collects dealer leads on /partners.
    if (!COMMERCE_ENABLED) throw redirect({ to: "/partners", replace: true });
  },
  component: DealerRegisterPage,
});

function DealerRegisterPage() {
  const { user, isDealer, loading: authLoading } = useAuth();
  const {
    application,
    loading: loadingApp,
    error: loadError,
    setApplication,
  } = useDealerApplication(user?.id, isDealer);
  const [sent, setSent] = useState(false);

  async function refreshApplication() {
    if (!user?.id) return;
    try {
      const app = await getMyDealerApplication(supabase, user.id);
      setApplication(app);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "โหลดไม่สำเร็จ");
    }
  }

  if (!authLoading && isDealer) {
    return (
      <Navigate
        to="/account"
        search={{ tab: "partner", partner: "overview" }}
      />
    );
  }

  const currentStep =
    sent || application?.status === "pending"
      ? "review"
      : application?.status === "approved"
        ? "account"
        : "form";

  const pendingView = application?.status === "pending" ? application : null;
  const showForm =
    !sent && !isDealer && !pendingView && !(application?.status === "approved");

  const showInitialLoad =
    Boolean(user) && loadingApp && !application && !loadError;

  return (
    <div className="relative min-h-screen lg:min-h-0">
      {/* Mobile app-style gradient header matching /login */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-primary/85 via-primary/25 to-transparent lg:hidden"
      />
      <div className="relative z-10 mx-auto max-w-5xl px-4 pb-12 pt-6 sm:px-6 lg:py-12">
        <div className="mb-6 lg:hidden">
          <div className="mb-1 flex items-center">
            <Link
              to="/login"
              aria-label="ย้อนกลับ"
              className="inline-flex size-10 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft className="size-5" />
            </Link>
          </div>
          <div className="mt-2 flex flex-col items-center text-center">
            <div className="flex size-20 items-center justify-center rounded-[24px] border border-white/50 bg-white/80 p-3.5 shadow-lg shadow-primary/10 backdrop-blur-md">
              <img
                src="/brand/logo-color.png"
                alt="WP ALL"
                className="h-10 w-auto object-contain"
              />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
              สมัครเป็นพาร์ทเนอร์
            </h1>
          </div>
        </div>

        <div className="hidden lg:block">
          <PageHeader
            title="สมัครเป็นพาร์ทเนอร์"
            description="ใช้แบบฟอร์มเดียวกับหน้าติดต่อเรา กรอกข้อมูลร้านให้แอดมินเปิดบัญชีเวนเดอร์"
          />
        </div>

        <DealerRegisterSteps current={currentStep} />

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
          <div className="min-w-0 space-y-6">
            {sent ? (
              <Card className="border-amber-200 bg-amber-50/50">
                <CardContent className="space-y-3 p-6">
                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 size-6 text-amber-700" />
                    <div className="space-y-1">
                      <p className="font-semibold">ส่งใบสมัครแล้ว</p>
                      <p className="text-sm text-muted-foreground">
                        แอดมินจะเปิดบัญชีแล้วส่งรหัสให้ทางข้อมูลที่กรอกไว้
                        ระหว่างนี้ยังดูสินค้าและใส่ตะกร้าได้
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="outline">
                    <Link to="/shop">กลับไปดูสินค้า</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            {loadError ? (
              <Card className="border-amber-200 bg-amber-50/50">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                    <p>{loadError}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void refreshApplication()}
                  >
                    <RefreshCw className="size-4" />
                    ลองใหม่
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            {showInitialLoad ? (
              <Card>
                <CardContent className="flex items-center justify-center gap-2 p-8 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" />
                  กำลังตรวจสอบใบสมัครเดิม...
                </CardContent>
              </Card>
            ) : null}

            {pendingView ? (
              <Card className="border-amber-200 bg-amber-50/50">
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 size-6 text-amber-700" />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">
                          ใบสมัครอยู่ระหว่างตรวจสอบ
                        </p>
                        <Badge variant="secondary">
                          {dealerApplicationStatusLabel(pendingView.status)}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        ส่งเมื่อ {formatDate(pendingView.createdAt)}
                      </p>
                    </div>
                  </div>
                  <dl className="grid gap-2 rounded-lg border bg-background/80 p-4 text-sm">
                    <div>
                      <dt className="text-muted-foreground">บริษัท / ร้าน</dt>
                      <dd className="font-medium">{pendingView.companyName}</dd>
                    </div>
                    {pendingView.businessType ? (
                      <div>
                        <dt className="text-muted-foreground">ประเภทธุรกิจ</dt>
                        <dd>
                          {dealerBusinessTypeLabel(pendingView.businessType)}
                        </dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-muted-foreground">ผู้ติดต่อ</dt>
                      <dd>
                        {pendingView.contactName} · {pendingView.contactPhone}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs text-muted-foreground">
                    จะได้รับการแจ้งเตือนเมื่อมีผลการพิจารณา — สอบถามทีมขายได้ทาง
                    LINE
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {application?.status === "approved" && !isDealer ? (
              <Card className="border-emerald-200 bg-emerald-50/50">
                <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
                  <CheckCircle2 className="size-10 text-emerald-700" />
                  <div>
                    <p className="font-semibold">อนุมัติเป็นตัวแทนแล้ว</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {application.companyName}
                    </p>
                  </div>
                  <Button asChild>
                    <Link
                      to="/account"
                      search={{ tab: "partner", partner: "overview" }}
                    >
                      <Store className="size-4" />
                      เปิดเมนูพาร์ทเนอร์
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            {showForm && !showInitialLoad ? (
              <Card>
                <CardContent className="p-6">
                  {application?.status === "rejected" ? (
                    <div className="mb-4 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm">
                      <div className="flex items-start gap-2">
                        <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                        <div>
                          <p className="font-medium">ใบสมัครก่อนหน้าไม่ผ่าน</p>
                          {application.reviewNote ? (
                            <p className="mt-1 text-muted-foreground">
                              {application.reviewNote}
                            </p>
                          ) : null}
                          <p className="mt-1 text-xs text-muted-foreground">
                            แก้ไขข้อมูลแล้วส่งใหม่ได้
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="mb-4 text-sm text-muted-foreground">
                      ข้อมูลเดียวกับหน้าติดต่อเรา — ที่อยู่ ลักษณะธุรกิจ
                      และเอกสารที่แอดมินใช้เปิดบัญชีเวนเดอร์
                    </p>
                  )}

                  <BusinessContactForm
                    initialTopic="dealer"
                    lockTopic
                    onSubmitted={() => setSent(true)}
                  />
                </CardContent>
              </Card>
            ) : null}
          </div>

          <DealerRegisterBenefits />
        </div>
      </div>
    </div>
  );
}
