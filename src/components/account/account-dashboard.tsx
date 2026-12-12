import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  CreditCard,
  Heart,
  Loader2,
  Package,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";

import { InlineRowsSkeleton } from "@/components/loading";
import { isShopEmailVerified } from "@/components/account/email-verification-banner";
import { DealerApplicationBannerSection } from "@/components/dealer/dealer-application-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/hooks/use-auth";
import { useT } from "@/i18n";
import { formatDate, formatPrice } from "@/lib/format";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";
import { requestEmailVerificationFn } from "@/lib/server-fns/email-verification";
import { cn } from "@/lib/utils";
import type { CreditAccountDto } from "@/services/credit.service";
import type { OrderStatus, OrderSummaryDto } from "@/types/api/orders";
import type { AccountProfileDto } from "@/types/api/profile";

// Same wording as /account/orders so the same order never shows two different labels.
const statusLabels: Record<string, string> = {
  pending_payment: "ที่ต้องชำระ",
  awaiting_payment_verification: "รอตรวจสลิป",
  paid: "กำลังเตรียมสินค้า",
  confirmed: "เตรียมจัดส่ง",
  shipped: "กำลังจัดส่ง",
  completed: "สำเร็จแล้ว",
  cancelled: "ยกเลิกแล้ว",
};

type OrderTab =
  "all" | "pay" | "processing" | "shipping" | "completed" | "cancelled";

const orderTabs: {
  id: OrderTab;
  label: string;
  statuses: OrderStatus[] | null;
}[] = [
  { id: "all", label: "ทั้งหมด", statuses: null },
  {
    id: "pay",
    label: "ที่ต้องชำระ",
    statuses: ["pending_payment", "awaiting_payment_verification"],
  },
  {
    id: "processing",
    label: "ที่ต้องจัดส่ง",
    statuses: ["paid", "confirmed"],
  },
  { id: "shipping", label: "ที่ต้องได้รับ", statuses: ["shipped"] },
  { id: "completed", label: "สำเร็จแล้ว", statuses: ["completed"] },
  { id: "cancelled", label: "ยกเลิก", statuses: ["cancelled"] },
];

type AccountDashboardProps = {
  profile: AccountProfileDto;
  creditAccount: CreditAccountDto | null;
  recentOrders: OrderSummaryDto[];
  addressCount: number;
  loading: boolean;
};

export function AccountDashboard({
  profile,
  creditAccount,
  recentOrders,
  addressCount,
  loading,
}: AccountDashboardProps) {
  const { t } = useT();
  const { user, session, isDealer, isAdmin } = useAuth();
  const authOptions = useAuthServerFnOptions(session);
  const isPartnerAccount = isDealer || isAdmin;
  const [orderTab, setOrderTab] = useState<OrderTab>("all");
  const [sendingVerify, setSendingVerify] = useState(false);

  const tabCounts = useMemo(() => {
    const counts: Record<OrderTab, number> = {
      all: recentOrders.length,
      pay: 0,
      processing: 0,
      shipping: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const order of recentOrders) {
      for (const tab of orderTabs) {
        if (tab.id === "all") continue;
        if (tab.statuses?.includes(order.status)) {
          counts[tab.id]++;
        }
      }
    }
    return counts;
  }, [recentOrders]);

  const filteredOrders = useMemo(() => {
    const active = orderTabs.find((tab) => tab.id === orderTab);
    if (!active?.statuses) return recentOrders;
    return recentOrders.filter((order) =>
      active.statuses!.includes(order.status),
    );
  }, [recentOrders, orderTab]);

  const displayOrders = filteredOrders.slice(0, 5);

  const emailVerified = isShopEmailVerified(user);
  const hasContactInfo = Boolean(
    profile.fullName?.trim() && profile.phone?.trim(),
  );
  const hasAddress = addressCount > 0;
  const isJuristic = profile.customerType === "juristic" || isDealer;
  const hasJuristicTaxId = /^\d{13}$/.test(
    (profile.companyTaxId ?? "").replace(/\D/g, ""),
  );

  const missions = [
    ...(user?.email && !user.email.endsWith("@member.wpall.local")
      ? [
          {
            id: "email",
            title: "ยืนยันอีเมล",
            hint: "เพื่อกู้รหัสผ่านและรับแจ้งเตือนสถานะออเดอร์",
            done: emailVerified,
          },
        ]
      : []),
    {
      id: "contact",
      title: "กรอกชื่อและเบอร์โทร",
      hint: "ให้ทีมงานและขนส่งติดต่อได้สะดวก",
      done: hasContactInfo,
    },
    {
      id: "address",
      title: "เพิ่มที่อยู่จัดส่ง",
      hint: "กดเลือกใช้งานได้ทันทีตอนสั่งซื้อ",
      done: hasAddress,
    },
    // Tax ID is only a required mission for juristic accounts (dealers are always juristic).
    ...(isJuristic
      ? [
          {
            id: "tax",
            title: "เลขประจำตัวผู้เสียภาษี 13 หลัก",
            hint: "ตัวแทนและนิติบุคคลต้องมีเพื่อออกใบกำกับภาษีและขอวงเงินเครดิต",
            done: hasJuristicTaxId,
          },
        ]
      : []),
  ];
  const doneCount = missions.filter((m) => m.done).length;
  const missionPct = Math.round((doneCount / missions.length) * 100);

  async function handleResendEmail() {
    setSendingVerify(true);
    try {
      const res = await requestEmailVerificationFn({ ...authOptions });
      if (res.alreadyVerified) {
        toast.success("อีเมลนี้ยืนยันแล้ว");
      } else if (!res.sent) {
        toast.error(
          "ระบบส่งอีเมลยังไม่พร้อมใช้งาน (ยังไม่ได้ตั้งค่า RESEND_API_KEY / EMAIL_FROM)",
        );
      } else {
        toast.success(`ส่งลิงก์ยืนยันไปที่ ${user?.email} แล้ว`);
      }
    } catch {
      toast.error("ส่งลิงก์ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSendingVerify(false);
    }
  }

  return (
    <div className="space-y-6">
      {missionPct < 100 && (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">ภารกิจตั้งค่าบัญชี</CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  สำเร็จแล้ว {doneCount} จาก {missions.length} รายการ
                </p>
              </div>
              <Badge
                variant="secondary"
                className="text-sm font-semibold text-accent"
              >
                {missionPct}%
              </Badge>
            </div>
            <Progress value={missionPct} className="mt-2 h-2" />
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {missions.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm",
                  item.done
                    ? "border-transparent bg-muted/30 text-muted-foreground"
                    : "bg-background",
                )}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  {item.done ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/60" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={cn("font-medium", item.done && "line-through")}
                    >
                      {item.title}
                    </p>
                    {!item.done && (
                      <p className="text-xs text-muted-foreground">
                        {item.hint}
                      </p>
                    )}
                  </div>
                </div>
                {!item.done && item.id === "email" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={sendingVerify}
                    onClick={() => void handleResendEmail()}
                  >
                    {sendingVerify && (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    )}
                    ส่งลิงก์ยืนยัน
                  </Button>
                )}
                {!item.done && (item.id === "contact" || item.id === "tax") && (
                  <Button size="sm" variant="outline" asChild>
                    <Link
                      to="/account"
                      search={{ tab: "settings", section: "personal" }}
                    >
                      กรอกข้อมูล
                    </Link>
                  </Button>
                )}
                {!item.done && item.id === "address" && (
                  <Button size="sm" variant="outline" asChild>
                    <Link
                      to="/account"
                      search={{ tab: "settings", section: "address-tax" }}
                    >
                      เพิ่มที่อยู่
                    </Link>
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {isPartnerAccount && <DealerApplicationBannerSection />}

      {/* Mobile only: desktop already shows these in the sidebar. */}
      <section className="md:hidden">
        <div className="grid grid-cols-3 gap-x-4 gap-y-6">
          <ShortcutLink
            to="/account/wishlist"
            icon={Heart}
            label="รายการโปรด"
          />
          <ShortcutLink
            to="/account/tax-invoices"
            icon={Receipt}
            label={t("account.taxInvoice")}
          />
          <ShortcutLink
            to="/account/orders"
            icon={Package}
            label={t("account.orders")}
          />
        </div>
      </section>

      {isPartnerAccount && creditAccount && (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="size-4 text-accent" />
              {t("account.credit")}
            </CardTitle>
            <Button variant="link" size="sm" className="h-auto p-0" asChild>
              <Link
                to="/account"
                search={{ tab: "settings", section: "personal" }}
              >
                รายละเอียด
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-muted-foreground">วงเงิน</p>
              <p className="font-medium">
                {formatPrice(creditAccount.creditLimit)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">คงค้าง</p>
              <p>{formatPrice(creditAccount.outstandingBalance)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">ใช้ได้</p>
              <p className="font-semibold text-accent">
                {formatPrice(creditAccount.availableCredit)}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-border/60 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="size-4 text-accent" />
            คำสั่งซื้อล่าสุด
          </CardTitle>
          <Button
            variant="link"
            size="sm"
            className="h-auto shrink-0 p-0"
            asChild
          >
            <Link to="/account/orders">ดูทั้งหมด</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4 pt-4">
          <div className="-mx-1 overflow-x-auto pb-1">
            <div className="flex min-w-max gap-1 border-b px-1">
              {orderTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOrderTab(tab.id)}
                  className={cn(
                    "relative shrink-0 px-3 py-2.5 text-sm font-medium transition-colors",
                    orderTab === tab.id
                      ? "text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                  {tabCounts[tab.id] > 0 && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      ({tabCounts[tab.id]})
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <InlineRowsSkeleton rows={4} />
          ) : displayOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {orderTab === "all"
                ? "ยังไม่มีคำสั่งซื้อ"
                : "ไม่มีคำสั่งซื้อในสถานะนี้"}
            </p>
          ) : (
            <div className="space-y-2">
              {displayOrders.map((order) => (
                <Link
                  key={order.id}
                  to="/account/orders/$orderId"
                  params={{ orderId: order.id }}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      {order.itemsPreview?.[0]?.productName
                        ? `${order.itemsPreview[0].productName}${
                            (order.itemCount ?? 0) > 1
                              ? ` · อีก ${(order.itemCount ?? 1) - 1} รายการ`
                              : ""
                          }`
                        : formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge variant="outline" className="mb-1">
                      {statusLabels[order.status] ?? order.status}
                    </Badge>
                    <p className="font-medium">
                      {formatPrice(order.grandTotal)}
                    </p>
                  </div>
                </Link>
              ))}
              {filteredOrders.length > 5 && (
                <Button variant="outline" size="sm" className="w-full" asChild>
                  <Link to="/account/orders">
                    ดูอีก {filteredOrders.length - 5} รายการ
                  </Link>
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="คำสั่งซื้อทั้งหมด"
          value={`${profile.orderCount} รายการ`}
        />
        <StatCard label="ยอดซื้อสะสม" value={formatPrice(profile.totalSpent)} />
        <StatCard label="สถานะบัญชี" value={profile.accountStatus ?? "-"} />
      </div>
    </div>
  );
}

function ShortcutLink({
  to,
  search,
  hash,
  icon: Icon,
  label,
}: {
  to: string;
  search?: { tab: string };
  hash?: string;
  icon: typeof Heart;
  label: string;
}) {
  return (
    <Link
      to={to}
      search={search}
      hash={hash}
      className="flex flex-col items-center gap-2 text-center text-sm text-foreground transition-colors hover:text-accent"
    >
      <Icon className="size-6 text-accent" />
      <span>{label}</span>
    </Link>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}
