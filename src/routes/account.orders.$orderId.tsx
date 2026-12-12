import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { OrderPaymentSlipGallery } from "@/components/account/order-payment-slip";
import { OrderProductThumb } from "@/components/account/order-product-thumb";
import { OrderTrackBar } from "@/components/account/order-track-bar";
import { PeakScanPay } from "@/components/checkout/peak-scan-pay";
import { PageLoading } from "@/components/loading";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  cancelMyOrderFn,
  submitOrderRequestFn,
} from "@/lib/server-fns/order-requests";
import { useAuth } from "@/hooks/use-auth";
import {
  fetchOrderDetail,
  fetchOrderTaxInvoice,
  fetchTaxInvoiceDownloadUrl,
} from "@/lib/api.functions";
import { isOrderEligibleForTaxInvoice } from "@/services/tax-invoice.service";
import type { OrderTaxInvoiceDto } from "@/services/tax-invoice.service";
import { authServerFnOptions } from "@/lib/server-fn-auth";
import { formatDate, formatPrice } from "@/lib/format";
import { resolveOrderTrackIndex } from "@/lib/order-track";
import { useT } from "@/i18n";
import type { OrderDetailDto } from "@/types/api/orders";

export const Route = createFileRoute("/account/orders/$orderId")({
  component: AccountOrderDetailPage,
});

function shippingDisplay(order: OrderDetailDto) {
  const addr = order.shippingAddress;
  const name = String(
    addr?.recipient_name ??
      addr?.recipientName ??
      order.customerName ??
      "",
  );
  const street = addr
    ? [
        addr.line1,
        addr.line2,
        addr.district,
        addr.province,
        addr.postal_code ?? addr.postalCode,
      ]
        .filter((part) => typeof part === "string" && part.trim())
        .join(" ")
    : "";
  return { name, street };
}

const statusLabels: Record<string, string> = {
  pending_payment: "รอชำระ",
  awaiting_payment_verification: "รอตรวจสลิป",
  paid: "ชำระแล้ว",
  confirmed: "ยืนยันแล้ว",
  shipped: "จัดส่งแล้ว",
  completed: "สำเร็จ",
  cancelled: "ยกเลิก",
};

function AccountOrderDetailPage() {
  const { t } = useT();
  const { session, isDealer } = useAuth();
  const { orderId } = Route.useParams();
  const authOptions = authServerFnOptions(session);
  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [taxInvoice, setTaxInvoice] = useState<OrderTaxInvoiceDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [requestType, setRequestType] = useState<"cancel" | "return" | null>(
    null,
  );
  const [requestReason, setRequestReason] = useState("");
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function load() {
    const authOpts = authServerFnOptions(session);
    setLoadError(null);
    const orderData = await fetchOrderDetail({
      data: { orderId },
      ...authOpts,
    });
    setOrder(orderData);
    try {
      const invoiceData = await fetchOrderTaxInvoice({
        data: { orderId },
        ...authOpts,
      });
      setTaxInvoice(invoiceData);
    } catch {
      setTaxInvoice(null);
    }
  }

  useEffect(() => {
    void load()
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "โหลดไม่สำเร็จ");
        setOrder(null);
      })
      .finally(() => setLoading(false));
  }, [orderId, session]);

  async function handleSlipUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !session?.access_token || !order?.paymentId) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("paymentId", order.paymentId);
      form.append("orderId", order.id);
      const res = await fetch("/api/v1/payment-slip", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Upload failed");
      toast.success("อัปโหลดสลิปแล้ว — รอตรวจสอบ");
      const refreshed = await fetchOrderDetail({
        data: { orderId },
        ...authServerFnOptions(session),
      });
      setOrder(refreshed);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "อัปโหลดไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  async function handleDownloadInvoice() {
    if (!taxInvoice) return;
    setDownloadingInvoice(true);
    try {
      const { url } = await fetchTaxInvoiceDownloadUrl({
        data: { invoiceId: taxInvoice.id },
        ...authServerFnOptions(session),
      });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ดาวน์โหลดไม่สำเร็จ");
    } finally {
      setDownloadingInvoice(false);
    }
  }

  if (loading) return <PageLoading variant="detail" />;

  if (!order) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          {loadError ?? "ไม่พบคำสั่งซื้อ"} —{" "}
          <Link to="/account/orders" className="text-primary underline">
            กลับ
          </Link>
        </CardContent>
      </Card>
    );
  }

  const canUploadSlip =
    order.paymentId &&
    (order.status === "pending_payment" ||
      order.status === "awaiting_payment_verification");
  const showTaxInvoiceSection = isOrderEligibleForTaxInvoice(
    order.paymentStatus,
    order.status,
  );
  const ship = shippingDisplay(order);

  return (
    <div>
      <PageHeader
        title={order.orderNumber}
        description={formatDate(order.createdAt)}
        badge={statusLabels[order.status] ?? order.status}
      />

      <div className="space-y-4">
        <Card>
          <CardContent className="space-y-4 p-4">
            <h2 className="font-semibold">ติดตามสถานะคำสั่งซื้อ</h2>
            <OrderTrackBar
              currentIndex={resolveOrderTrackIndex({
                status: order.status,
                hasErpDeal: Boolean(order.erpTrack?.dealId),
                soStatus: order.erpTrack?.soStatus,
                jobStatuses:
                  order.erpTrack?.jobs.map((job) => job.status) ?? [],
                productionStepStatuses: order.productionSteps.map(
                  (step) => step.status,
                ),
              })}
              cancelled={order.status === "cancelled"}
            />
            {order.erpTrack?.dealNumber ? (
              <p className="text-xs text-muted-foreground">
                Deal {order.erpTrack.dealNumber}
              </p>
            ) : null}
            {order.statusHistory.length > 0 && (
              <div className="space-y-1.5 border-t pt-3">
                {order.statusHistory.map((h) => (
                  <div key={h.id} className="text-sm text-muted-foreground">
                    {formatDate(h.createdAt)} —{" "}
                    {statusLabels[h.status] ?? h.status}
                    {h.note ? ` (${h.note})` : ""}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-1 p-4 text-sm">
              <h2 className="font-semibold">ที่อยู่จัดส่ง</h2>
              {ship.name || ship.street ? (
                <>
                  {ship.name ? <p>{ship.name}</p> : null}
                  {order.customerPhone ? (
                    <p className="text-muted-foreground">
                      {order.customerPhone}
                    </p>
                  ) : null}
                  {ship.street ? (
                    <p className="text-muted-foreground">{ship.street}</p>
                  ) : null}
                </>
              ) : (
                <p className="text-muted-foreground">ไม่มีที่อยู่จัดส่ง</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-4">
              <h2 className="font-semibold">สลิปโอนเงิน</h2>
              {order.peakPay ? (
                <PeakScanPay
                  orderId={order.id}
                  peakPay={order.peakPay}
                  paid={order.paymentStatus === "paid"}
                  session={session}
                  onPaid={() => void load()}
                />
              ) : null}
              {canUploadSlip && order.bankAccounts.length > 0 ? (
                <div className="space-y-2 text-sm">
                  <p className="font-medium">ใช้บัญชีนี้โอน แล้วอัปสลิป</p>
                  {order.bankAccounts.map((b) => (
                    <div key={b.account_no} className="rounded border p-3">
                      <p>{b.bank}</p>
                      <p className="font-mono">{b.account_no}</p>
                      <p>{b.account_name}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              {order.slips.length > 0 ? (
                <OrderPaymentSlipGallery slips={order.slips} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  ยังไม่มีสลิปโอนเงิน
                </p>
              )}
              {canUploadSlip ? (
                <div className="space-y-2">
                  <Label htmlFor="slip">
                    {order.slips.length > 0
                      ? "อัปโหลดสลิปเพิ่ม"
                      : "อัปโหลดสลิปโอนเงิน"}
                  </Label>
                  <Input
                    id="slip"
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={(e) => void handleSlipUpload(e)}
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">รายการสินค้า</h2>
                {order.soNumber || order.erpTrack?.soNumber ? (
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    SO {order.erpTrack?.soNumber ?? order.soNumber}
                  </p>
                ) : null}
                {order.erpTrack?.jobs?.length ? (
                  <p className="font-mono text-xs text-muted-foreground">
                    JOB{" "}
                    {order.erpTrack.jobs.map((job) => job.number).join(", ")}
                  </p>
                ) : null}
              </div>
              <span className="text-xs text-muted-foreground">
                {order.items.length} รายการ
              </span>
            </div>
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 border-b pb-3 text-sm last:border-0 last:pb-0"
              >
                <OrderProductThumb
                  imageUrl={item.imageUrl}
                  alt={item.productName}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.productName}</p>
                  {item.sku ? (
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {item.sku}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">x{item.qty}</p>
                </div>
                <span className="shrink-0 tabular-nums">
                  {formatPrice(item.lineTotal)}
                </span>
              </div>
            ))}
            <div className="flex justify-between font-bold">
              <span>ยอดรวม</span>
              <span className="text-accent">
                {formatPrice(order.grandTotal)}
              </span>
            </div>
          </CardContent>
        </Card>

        {showTaxInvoiceSection && (
          <Card>
            <CardContent className="space-y-3 p-4">
              <h2 className="font-semibold">{t("account.taxInvoice")}</h2>
              {taxInvoice ? (
                <>
                  <p className="text-sm">
                    เลขที่ {taxInvoice.invoiceNumber} ·{" "}
                    {formatDate(taxInvoice.invoiceDate)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={downloadingInvoice}
                      onClick={() => void handleDownloadInvoice()}
                    >
                      {downloadingInvoice ? "กำลังเปิด..." : "ดาวน์โหลด PDF"}
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/account/tax-invoices">ดูทั้งหมด</Link>
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  รอทีมบัญชีออกใบกำกับ —{" "}
                  <Link
                    to="/account"
                    search={{ tab: "settings", section: "address-tax" }}
                    hash="section-tax-invoice"
                    className="text-primary underline"
                  >
                    ตรวจสอบข้อมูลออกใบกำกับ
                  </Link>
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {order.productionSteps.length > 0 && (
          <Card>
            <CardContent className="space-y-2 p-4">
              <h2 className="font-semibold">สถานะการผลิต</h2>
              {order.productionSteps.map((step) => (
                <div key={step.id} className="flex items-center gap-2 text-sm">
                  <Badge variant="outline">{step.stepName}</Badge>
                  <span className="text-muted-foreground">{step.status}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {order.fulfillment && (
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="space-y-2 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">ข้อมูลการจัดส่ง</h2>
                <Badge variant="outline">
                  {order.fulfillment === "pickup"
                    ? "รับสินค้าเอง"
                    : order.fulfillment === "own_fleet"
                      ? "รถขนส่งของร้าน"
                      : order.carrierName || "ขนส่งเอกชน"}
                </Badge>
              </div>
              {order.trackingNumber && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                  <div>
                    <p className="text-xs text-muted-foreground">เลขพัสดุ</p>
                    <p className="font-mono font-semibold">
                      {order.trackingNumber}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard?.writeText(
                        order.trackingNumber!,
                      );
                      toast.success("คัดลอกเลขพัสดุแล้ว");
                    }}
                  >
                    คัดลอก
                  </Button>
                </div>
              )}
              {order.driverName && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
                  <div>
                    <p className="text-xs text-muted-foreground">คนขับรถร้าน</p>
                    <p className="font-medium">
                      {order.driverName}
                      {order.driverPhone ? ` · ${order.driverPhone}` : ""}
                    </p>
                  </div>
                  {order.driverPhone ? (
                    <Button size="sm" variant="outline" asChild>
                      <a href={`tel:${order.driverPhone}`}>โทรหาคนขับ</a>
                    </Button>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {order.status !== "cancelled" && (
          <Card>
            <CardContent className="space-y-3 p-4 text-sm">
              <h2 className="font-semibold">การยกเลิกและคืนสินค้า</h2>
              {order.status === "pending_payment" ||
              order.status === "awaiting_payment_verification" ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-muted-foreground">
                    ยังไม่ได้ชำระเงิน สามารถยกเลิกคำสั่งซื้อนี้ได้ทันที
                  </p>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={cancelling}
                    onClick={async () => {
                      setCancelling(true);
                      try {
                        await cancelMyOrderFn({
                          data: { orderId: order.id },
                          ...authOptions,
                        });
                        toast.success("ยกเลิกคำสั่งซื้อแล้ว");
                        await load();
                      } catch (err) {
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "ยกเลิกไม่สำเร็จ",
                        );
                      } finally {
                        setCancelling(false);
                      }
                    }}
                  >
                    {cancelling ? "กำลังยกเลิก..." : "ยกเลิกคำสั่งซื้อ"}
                  </Button>
                </div>
              ) : isDealer ? (
                <p className="text-muted-foreground">
                  สำหรับลูกค้าตัวแทน
                  กรุณาติดต่อเซลล์ผู้ดูแลเพื่อดำเนินการยกเลิกหรือคืนสินค้า
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setRequestType(
                          requestType === "cancel" ? null : "cancel",
                        )
                      }
                    >
                      ขอยกเลิกคำสั่งซื้อ
                    </Button>
                    {(order.status === "shipped" ||
                      order.status === "completed") && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setRequestType(
                            requestType === "return" ? null : "return",
                          )
                        }
                      >
                        ขอคืนสินค้า
                      </Button>
                    )}
                  </div>
                  {requestType && (
                    <div className="space-y-2 rounded-md border p-3">
                      <p className="font-medium">
                        {requestType === "cancel"
                          ? "ระบุเหตุผลขอยกเลิก"
                          : "ระบุเหตุผลขอคืนสินค้า"}
                      </p>
                      <textarea
                        className="w-full rounded-md border bg-background p-2 text-sm"
                        rows={3}
                        value={requestReason}
                        onChange={(e) => setRequestReason(e.target.value)}
                        placeholder="กรอกรายละเอียด..."
                      />
                      <Button
                        size="sm"
                        disabled={
                          submittingRequest || requestReason.trim().length < 3
                        }
                        onClick={async () => {
                          setSubmittingRequest(true);
                          try {
                            await submitOrderRequestFn({
                              data: {
                                orderId: order.id,
                                requestType,
                                customerChannel: "retail",
                                reason: requestReason.trim(),
                              },
                              ...authOptions,
                            });
                            toast.success("ส่งคำขอแล้ว ทีมงานจะตรวจสอบให้");
                            setRequestType(null);
                            setRequestReason("");
                            await load();
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "ส่งคำขอไม่สำเร็จ",
                            );
                          } finally {
                            setSubmittingRequest(false);
                          }
                        }}
                      >
                        {submittingRequest ? "กำลังส่ง..." : "ส่งคำขอ"}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {order.requests.length > 0 && (
                <div className="space-y-1.5 border-t pt-3">
                  <p className="font-medium">คำขอที่ส่งไว้</p>
                  {order.requests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
                    >
                      <span>
                        {req.requestType === "cancel"
                          ? "ขอยกเลิก"
                          : "ขอคืนสินค้า"}
                        : {req.reason}
                      </span>
                      <Badge variant="secondary">{req.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Button asChild variant="outline">
          <Link to="/account/orders">กลับรายการคำสั่งซื้อ</Link>
        </Button>
      </div>
    </div>
  );
}
