import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, MapPin, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { InlineRowsSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Price } from "@/components/ui/price";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import {
  calcSelectedSubtotal,
  filterCartItems,
  parseItemIds,
  proportionalDiscount,
} from "@/lib/cart-selection";
import {
  checkoutOrder,
  fetchAccountAddresses,
  fetchAccountProfile,
  fetchCreditAccount,
  fetchOrderDetail,
  fetchPromptPayId,
  fetchWalletSummary,
  saveAccountAddress,
} from "@/lib/api.functions";
import { PromptPayPanel } from "@/components/checkout/promptpay-panel";
import { PeakScanPay } from "@/components/checkout/peak-scan-pay";
import { authServerFnOptions } from "@/lib/server-fn-auth";
import { getAffiliateRef } from "@/lib/affiliate-cookie";
import { requireCommerce } from "@/lib/commerce-guard";
import { formatPrice } from "@/lib/format";
import type { BankAccountDto } from "@/types/api/orders";
import type { AddressDto } from "@/types/api/profile";

const checkoutSearchSchema = z.object({
  orderId: z.string().uuid().optional(),
  paymentId: z.string().uuid().optional(),
  orderNumber: z.string().optional(),
  items: z.string().optional(),
});

export const Route = createFileRoute("/_store/checkout")({
  validateSearch: checkoutSearchSchema,
  beforeLoad: requireCommerce,
  head: () => ({
    meta: [
      { title: "ชำระเงิน | WP ALL Shop" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { session, user, isDealer, isAdmin, loading: authLoading } = useAuth();
  const { cart, refresh } = useCart();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const selectedIds = useMemo(() => parseItemIds(search.items), [search.items]);
  const selectedItems = useMemo(
    () => filterCartItems(cart.items, selectedIds),
    [cart.items, selectedIds],
  );
  const checkoutItems = selectedIds.length ? selectedItems : cart.items;
  const checkoutSubtotal =
    selectedIds.length > 0
      ? calcSelectedSubtotal(selectedItems)
      : cart.subtotal;
  const checkoutDiscount =
    selectedIds.length > 0
      ? proportionalDiscount(cart.subtotal, cart.discount, checkoutSubtotal)
      : cart.discount;
  const checkoutTotal = Math.max(0, checkoutSubtotal - checkoutDiscount);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<
    "bank_transfer" | "wallet" | "credit"
  >("bank_transfer");
  const [deliveryMode, setDeliveryMode] = useState<"deliver" | "pickup">("deliver");
  const [walletBalance, setWalletBalance] = useState(0);
  const [creditAvailable, setCreditAvailable] = useState(0);
  const [hasCredit, setHasCredit] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<AddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [addAddrOpen, setAddAddrOpen] = useState(false);
  const [savingNewAddr, setSavingNewAddr] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: "",
    recipientName: user?.user_metadata?.full_name ?? "",
    phone: "",
    line1: "",
    district: "",
    province: "",
    postalCode: "",
    isDefault: false,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [form, setForm] = useState({
    recipientName: user?.user_metadata?.full_name ?? "",
    phone: "",
    line1: "",
    district: "",
    province: "",
    postalCode: "",
    note: "",
  });

  function applyAddress(addr: AddressDto) {
    setForm((prev) => ({
      recipientName: addr.recipientName ?? "",
      phone: addr.phone ?? "",
      line1: addr.line1,
      district: addr.district ?? "",
      province: addr.province ?? "",
      postalCode: addr.postalCode ?? "",
      note: prev.note,
    }));
  }

  async function handleSaveNewAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!newAddr.recipientName.trim() || !newAddr.phone.trim() || !newAddr.line1.trim()) {
      toast.error("กรอกชื่อผู้รับ เบอร์โทร และที่อยู่ให้ครบ");
      return;
    }
    setSavingNewAddr(true);
    try {
      const opts = authServerFnOptions(session);
      const created = await saveAccountAddress({
        data: {
          label: newAddr.label.trim() || undefined,
          recipientName: newAddr.recipientName.trim(),
          phone: newAddr.phone.trim(),
          line1: newAddr.line1.trim(),
          district: newAddr.district.trim() || undefined,
          province: newAddr.province.trim() || undefined,
          postalCode: newAddr.postalCode.trim() || undefined,
          isDefault: newAddr.isDefault || savedAddresses.length === 0,
        },
        ...opts,
      });
      const updated = await fetchAccountAddresses(opts);
      setSavedAddresses(updated);
      setSelectedAddressId(created.id);
      applyAddress(created);
      setFieldErrors((prev) => ({ ...prev, line1: "", recipientName: "", phone: "" }));
      setAddAddrOpen(false);
      setNewAddr({
        label: "",
        recipientName: user?.user_metadata?.full_name ?? "",
        phone: form.phone,
        line1: "",
        district: "",
        province: "",
        postalCode: "",
        isDefault: false,
      });
      toast.success("เพิ่มที่อยู่จัดส่งแล้ว");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "บันทึกที่อยู่ไม่สำเร็จ");
    } finally {
      setSavingNewAddr(false);
    }
  }

  useEffect(() => {
    if (!session) return;
    const opts = authServerFnOptions(session);
    void fetchWalletSummary(opts).then((w) =>
      setWalletBalance(w.availableBalance),
    );
    void fetchCreditAccount(opts).then((acct) => {
      if (acct && acct.status === "active") {
        setHasCredit(true);
        setCreditAvailable(acct.availableCredit);
      }
    });
    void Promise.all([
      fetchAccountAddresses(opts),
      fetchAccountProfile(opts),
    ]).then(([addresses, profile]) => {
      setSavedAddresses(addresses);
      if (profile.phone && !form.phone) {
        setForm((prev) => ({ ...prev, phone: profile.phone ?? "" }));
      }
      const defaultAddr =
        addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
      if (defaultAddr) {
        setSelectedAddressId(defaultAddr.id);
        applyAddress(defaultAddr);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- init once per session
  }, [session]);

  const partnerPay = isDealer || isAdmin;

  if (authLoading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <InlineRowsSkeleton rows={3} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center">
        <h1 className="text-2xl font-semibold">เข้าสู่ระบบเพื่อชำระเงิน</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          สมัครแล้วสั่งได้ในราคาปลีก ราคาโรงงานต้องสมัครเวนเดอร์และรอการอนุมัติ
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button className="min-h-11" asChild>
            <Link to="/login" search={{ tab: "login", redirect: "/checkout" }}>
              เข้าสู่ระบบ
            </Link>
          </Button>
          <Button className="min-h-11" variant="outline" asChild>
            <Link to="/signup" search={{ redirect: "/checkout" }}>
              สมัครลูกค้า
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  if (search.orderId && search.paymentId) {
    return (
      <OrderSuccess
        orderId={search.orderId}
        paymentId={search.paymentId}
        orderNumber={search.orderNumber ?? ""}
        sessionToken={session?.access_token}
        session={session}
        uploading={uploading}
        setUploading={setUploading}
      />
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.recipientName.trim()) nextErrors.recipientName = "กรอกชื่อผู้รับ";
    if (!form.phone.trim()) nextErrors.phone = "กรอกเบอร์โทร";
    if (deliveryMode === "deliver" && !form.line1.trim()) {
      nextErrors.line1 = "กรุณาเลือกหรือเพิ่มที่อยู่จัดส่ง";
    }
    setFieldErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length) return;
    setSubmitting(true);
    const method = partnerPay ? paymentMethod : "bank_transfer";
    try {
      const result = await checkoutOrder({
        data: {
          ...form,
          ...(deliveryMode === "pickup"
            ? {
                line1: "รับสินค้าเองที่ร้าน / คลัง WP ALL",
                line2: "",
                district: "",
                province: "",
                postalCode: "",
              }
            : {}),
          paymentMethod: method,
          fulfillment: deliveryMode === "pickup" ? "pickup" : "deliver",
          affiliateCode: getAffiliateRef() ?? undefined,
          itemIds: selectedIds.length ? selectedIds : undefined,
        },
        ...authServerFnOptions(session),
      });
      await refresh();
      if (method === "credit") {
        toast.success("ส่งคำขอชำระเครดิตแล้ว รอแอดมินอนุมัติ");
        void navigate({
          to: "/account/orders/$orderId",
          params: { orderId: result.orderId },
        });
        return;
      }

      if (method === "wallet") {
        void navigate({
          to: "/account/orders/$orderId",
          params: { orderId: result.orderId },
        });
      } else {
        void navigate({
          to: "/checkout",
          search: {
            orderId: result.orderId,
            paymentId: result.paymentId,
            orderNumber: result.orderNumber,
          },
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "สั่งซื้อไม่สำเร็จ";
      setSubmitError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold">ชำระเงิน</h1>
      {checkoutItems.length > 0 ? (
        <Card className="mb-6">
          <CardContent className="space-y-2 p-4">
            <h2 className="font-semibold">รายการที่สั่ง</h2>
            {checkoutItems.map((item) => (
              <div key={item.id} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  {item.productName} x{item.qty}
                </span>
                <span className="shrink-0 font-medium">
                  <Price amount={item.lineTotal} />
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <Card>
          <CardContent className="space-y-4 p-4">
            <h2 className="font-semibold">วิธีรับสินค้าและที่อยู่จัดส่ง</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeliveryMode("deliver")}
                className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  deliveryMode === "deliver"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                จัดส่งตามที่อยู่
              </button>
              <button
                type="button"
                onClick={() => setDeliveryMode("pickup")}
                className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  deliveryMode === "pickup"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                รับสินค้าเองที่ร้าน / คลัง
              </button>
            </div>
            {deliveryMode === "pickup" ? (
              <div className="space-y-4">
                <p className="rounded-lg border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
                  รับสินค้าเองที่คลัง WP ALL — กรอกเพียงชื่อผู้รับและเบอร์โทรด้านล่าง
                  ทีมงานจะแจ้งเมื่อจัดเตรียมสินค้าพร้อมรับ
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="name">ชื่อผู้รับ</Label>
                    <Input
                      id="name"
                      required
                      value={form.recipientName}
                      aria-invalid={Boolean(fieldErrors.recipientName) || undefined}
                      aria-describedby={
                        fieldErrors.recipientName ? "name-error" : undefined
                      }
                      onChange={(e) => {
                        setFieldErrors((prev) => ({ ...prev, recipientName: "" }));
                        setForm({ ...form, recipientName: e.target.value });
                      }}
                    />
                    <FieldError id="name-error">
                      {fieldErrors.recipientName}
                    </FieldError>
                  </div>
                  <div>
                    <Label htmlFor="phone">เบอร์โทร</Label>
                    <Input
                      id="phone"
                      required
                      value={form.phone}
                      aria-invalid={Boolean(fieldErrors.phone) || undefined}
                      aria-describedby={
                        fieldErrors.phone ? "phone-error" : undefined
                      }
                      onChange={(e) => {
                        setFieldErrors((prev) => ({ ...prev, phone: "" }));
                        setForm({ ...form, phone: e.target.value });
                      }}
                    />
                    <FieldError id="phone-error">{fieldErrors.phone}</FieldError>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-sm font-medium">
                    เลือกที่อยู่จัดส่ง ({savedAddresses.length}/5)
                  </Label>
                  {savedAddresses.length < 5 ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5"
                      onClick={() => {
                        setNewAddr((prev) => ({
                          ...prev,
                          recipientName:
                            prev.recipientName || form.recipientName || "",
                          phone: prev.phone || form.phone || "",
                        }));
                        setAddAddrOpen(true);
                      }}
                    >
                      <Plus className="size-4" />
                      เพิ่มที่อยู่
                    </Button>
                  ) : (
                    <Link
                      to="/account"
                      search={{ tab: "settings", section: "address-tax" }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      จัดการที่อยู่ (ครบ 5 ที่)
                    </Link>
                  )}
                </div>

                {savedAddresses.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setNewAddr((prev) => ({
                        ...prev,
                        recipientName:
                          prev.recipientName || form.recipientName || "",
                        phone: prev.phone || form.phone || "",
                      }));
                      setAddAddrOpen(true);
                    }}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 py-6 text-center transition-colors hover:bg-primary/10"
                  >
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Plus className="size-5" />
                    </div>
                    <p className="text-sm font-semibold text-foreground">
                      + เพิ่มที่อยู่จัดส่ง
                    </p>
                    <p className="text-xs text-muted-foreground">
                      บันทึกไว้ได้สูงสุด 5 ที่อยู่ เพื่อกดเลือกสั่งซ้ำได้ทันที
                    </p>
                  </button>
                ) : (
                  <div className="grid gap-2.5">
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            setSelectedAddressId(addr.id);
                            applyAddress(addr);
                            setFieldErrors((prev) => ({
                              ...prev,
                              line1: "",
                              recipientName: "",
                              phone: "",
                            }));
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                            active
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                              : "border-border bg-background hover:border-primary/40"
                          }`}
                        >
                          <div
                            className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-muted-foreground/40"
                            }`}
                          >
                            {active ? <Check className="size-3.5" /> : null}
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <MapPin className="size-3.5 text-primary" />
                              <span className="font-semibold">
                                {addr.label || "ที่อยู่จัดส่ง"}
                              </span>
                              {addr.isDefault ? (
                                <Badge variant="secondary" className="text-[11px]">
                                  หลัก
                                </Badge>
                              ) : null}
                            </div>
                            <p className="font-medium text-foreground">
                              {addr.recipientName}
                              {addr.phone ? ` · ${addr.phone}` : ""}
                            </p>
                            <p className="text-xs leading-5 text-muted-foreground">
                              {[
                                addr.line1,
                                addr.district,
                                addr.province,
                                addr.postalCode,
                              ]
                                .filter(Boolean)
                                .join(" ")}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {fieldErrors.line1 ? (
                  <FieldError id="line1-error">{fieldErrors.line1}</FieldError>
                ) : null}
              </div>
            )}

            <div>
              <Label htmlFor="note">หมายเหตุ (ไม่บังคับ)</Label>
              <Textarea
                id="note"
                placeholder="เช่น เวลาที่สะดวกรับสินค้า หรือจุดสังเกต"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-4">
            <h2 className="font-semibold">วิธีชำระเงิน</h2>
            {partnerPay ? (
            <Select
              value={paymentMethod}
              onValueChange={(v) =>
                setPaymentMethod(v as "bank_transfer" | "wallet" | "credit")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank_transfer">โอนเงิน</SelectItem>
                <SelectItem value="wallet">
                  กระเป๋าเงิน (ยอด {formatPrice(walletBalance)})
                </SelectItem>
                {hasCredit && (
                  <SelectItem value="credit">
                    เครดิต/วางบิล (คงเหลือ {formatPrice(creditAvailable)})
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            ) : (
              <p className="text-sm text-muted-foreground">
                โอนเงิน แล้วอัปโหลดสลิปในหน้าถัดไป
              </p>
            )}
            {paymentMethod === "credit" && (
              <p className="text-xs text-muted-foreground">
                ออเดอร์จะรอแอดมินอนุมัติก่อนดำเนินการ
              </p>
            )}
            <div className="flex justify-between text-lg font-bold">
              <span>ยอดชำระ</span>
              <span className="text-accent">
                <Price amount={checkoutTotal} />
              </span>
            </div>
          </CardContent>
        </Card>

        <FieldError>{submitError}</FieldError>

        <Button
          type="submit"
          className="w-full bg-accent hover:bg-accent/90"
          size="lg"
          disabled={submitting || !checkoutItems.length}
        >
          {submitting ? "กำลังสั่งซื้อ..." : "ยืนยันคำสั่งซื้อ"}
        </Button>
      </form>

      <Dialog open={addAddrOpen} onOpenChange={setAddAddrOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>เพิ่มที่อยู่จัดส่งใหม่ ({savedAddresses.length}/5)</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveNewAddress(e)} className="grid gap-3.5">
            <div className="grid gap-1.5">
              <Label htmlFor="new-addr-label">ชื่อที่อยู่ (เช่น บ้าน / ร้าน / หน้างาน)</Label>
              <Input
                id="new-addr-label"
                placeholder="เช่น บ้าน, ร้านค้า, คอนโด"
                value={newAddr.label}
                onChange={(e) =>
                  setNewAddr((prev) => ({ ...prev, label: e.target.value }))
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="new-addr-name">ชื่อผู้รับ *</Label>
                <Input
                  id="new-addr-name"
                  required
                  value={newAddr.recipientName}
                  onChange={(e) =>
                    setNewAddr((prev) => ({
                      ...prev,
                      recipientName: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-addr-phone">เบอร์โทร *</Label>
                <Input
                  id="new-addr-phone"
                  required
                  value={newAddr.phone}
                  onChange={(e) =>
                    setNewAddr((prev) => ({ ...prev, phone: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-addr-line1">ที่อยู่ (บ้านเลขที่ / ถนน / แขวง/ตำบล) *</Label>
              <Input
                id="new-addr-line1"
                required
                value={newAddr.line1}
                onChange={(e) =>
                  setNewAddr((prev) => ({ ...prev, line1: e.target.value }))
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="new-addr-district">เขต/อำเภอ</Label>
                <Input
                  id="new-addr-district"
                  value={newAddr.district}
                  onChange={(e) =>
                    setNewAddr((prev) => ({ ...prev, district: e.target.value }))
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-addr-province">จังหวัด</Label>
                <Input
                  id="new-addr-province"
                  value={newAddr.province}
                  onChange={(e) =>
                    setNewAddr((prev) => ({ ...prev, province: e.target.value }))
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-addr-postal">รหัสไปรษณีย์</Label>
                <Input
                  id="new-addr-postal"
                  value={newAddr.postalCode}
                  onChange={(e) =>
                    setNewAddr((prev) => ({
                      ...prev,
                      postalCode: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={newAddr.isDefault}
                onChange={(e) =>
                  setNewAddr((prev) => ({ ...prev, isDefault: e.target.checked }))
                }
              />
              ตั้งเป็นที่อยู่หลัก
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddAddrOpen(false)}
              >
                ยกเลิก
              </Button>
              <Button type="submit" disabled={savingNewAddr}>
                {savingNewAddr ? "กำลังบันทึก..." : "บันทึกและใช้ที่อยู่นี้"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OrderSuccess({
  orderId,
  paymentId,
  orderNumber,
  sessionToken,
  session,
  uploading,
  setUploading,
}: {
  orderId: string;
  paymentId: string;
  orderNumber: string;
  sessionToken?: string;
  session: ReturnType<typeof useAuth>["session"];
  uploading: boolean;
  setUploading: (v: boolean) => void;
}) {
  const [bankAccounts, setBankAccounts] = useState<BankAccountDto[]>([]);
  const [banksReady, setBanksReady] = useState(false);
  const [promptPayId, setPromptPayId] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState(0);
  const [peakPay, setPeakPay] = useState<import("@/types/api/orders").PeakPayDto | null>(null);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetchOrderDetail({
        data: { orderId },
        ...authServerFnOptions(session),
      }),
      fetchPromptPayId(),
    ])
      .then(([detail, pp]) => {
        if (cancelled) return;
        setBankAccounts(detail?.bankAccounts ?? []);
        if (detail?.grandTotal) setOrderTotal(detail.grandTotal);
        setPeakPay(detail?.peakPay ?? null);
        setPaid(detail?.paymentStatus === "paid");
        setPromptPayId(pp.promptPayId);
        setBanksReady(true);
      })
      .catch(() => {
        if (!cancelled) setBanksReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, session]);
  async function handleSlipUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !sessionToken) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("paymentId", paymentId);
      form.append("orderId", orderId);
      const res = await fetch("/api/v1/payment-slip", {
        method: "POST",
        headers: { Authorization: `Bearer ${sessionToken}` },
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Upload failed");
      toast.success("อัปโหลดสลิปแล้ว — รอตรวจสอบ");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "อัปโหลดไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:px-6">
      <Card>
        <CardContent className="space-y-4 p-6 text-center">
          <h1 className="text-2xl font-bold text-primary">สั่งซื้อสำเร็จ</h1>
          <p>
            เลขที่คำสั่งซื้อ: <strong>{orderNumber}</strong>
          </p>
          {orderTotal > 0 ? (
            <p className="text-lg font-semibold">
              ยอดที่ต้องโอน <Price amount={orderTotal} />
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {paid
              ? "ชำระแล้ว"
              : peakPay?.live
                ? "สแกน QR จากใบ Peak หรือโอนแล้วอัปโหลดสลิป"
                : "โอนตามบัญชีด้านล่าง แล้วอัปโหลดสลิป"}
          </p>
          <PeakScanPay
            orderId={orderId}
            peakPay={peakPay}
            paid={paid}
            session={session}
            onPaid={() => setPaid(true)}
          />
          <div className="rounded-lg border bg-muted/30 p-4 text-left text-sm">
            <p className="mb-2 font-medium">ใช้บัญชีนี้โอน แล้วอัปสลิป</p>
            {!banksReady ? (
              <InlineRowsSkeleton rows={2} />
            ) : bankAccounts.length === 0 ? (
              <p className="text-muted-foreground">
                ยังไม่มีเลขบัญชีในระบบ ส่งสลิปทางแชทหรือ LINE @wpfordealer ได้เลยค่ะ
              </p>
            ) : (
              bankAccounts.map((b) => (
                <div key={b.account_no} className="mb-2 last:mb-0">
                  <p>{b.bank}</p>
                  <p className="font-mono">{b.account_no}</p>
                  <p>{b.account_name}</p>
                </div>
              ))
            )}
          </div>
          {promptPayId && orderTotal > 0 ? (
            <PromptPayPanel promptPayId={promptPayId} amount={orderTotal} />
          ) : null}
          <div>
            <Label htmlFor="slip">อัปโหลดสลิปโอนเงิน</Label>
            <Input
              id="slip"
              type="file"
              accept="image/*"
              className="mt-2"
              disabled={uploading}
              onChange={(e) => void handleSlipUpload(e)}
            />
          </div>
          <Button asChild variant="outline">
            <Link to="/account/orders">ดูคำสั่งซื้อ</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
