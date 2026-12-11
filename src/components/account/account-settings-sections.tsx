import { Link } from "@tanstack/react-router";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import {
  AccountSettingsNav,
  SETTINGS_SECTIONS,
  type SettingsSectionId,
} from "@/components/account/account-settings-nav";
import { BankBookPanel } from "@/components/account/bank-book-panel";
import { CreditPanel } from "@/components/account/credit-panel";
import { DocumentsPanel } from "@/components/account/documents-panel";
import { EmailVerificationBanner } from "@/components/account/email-verification-banner";
import { ProfileAvatarPicker } from "@/components/account/profile-avatar-picker";
import { SystemSettingsPanel } from "@/components/account/system-settings-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useT, type Locale } from "@/i18n";
import { tierLabel, showCreditPanel } from "@/lib/member-tier";
import { formatDate, formatPrice } from "@/lib/format";
import type {
  AccountProfileDto,
  AddressDto,
  TaxInvoiceProfileDto,
} from "@/types/api/profile";
import type {
  WalletTransactionDto,
  WalletTopupRequestDto,
} from "@/services/wallet.service";
import type { TierProgressDto } from "@/services/tier.service";
import { cn } from "@/lib/utils";

export type { SettingsSectionId };

export type AccountSettingsSectionsProps = {
  section: SettingsSectionId;
  /** Dealer or admin accounts. Retail customers do not see wallet, credit or dealer tier. */
  isPartnerAccount: boolean;
  /** Dealers (ตัวแทนจำหน่าย) must be juristic persons. */
  isDealer: boolean;
  loading: boolean;
  profile: AccountProfileDto;
  onProfileRefresh: () => void;
  hasCreditAccount: boolean;
  customerType: "individual" | "juristic";
  setCustomerType: (v: "individual" | "juristic") => void;
  fullName: string;
  setFullName: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  nationalId: string;
  setNationalId: (v: string) => void;
  companyTaxId: string;
  setCompanyTaxId: (v: string) => void;
  companyBranch: string;
  setCompanyBranch: (v: string) => void;
  savingProfile: boolean;
  onSaveProfile: (e: FormEvent) => void;
  walletBalance: number;
  walletPending: number;
  walletTxs: WalletTransactionDto[];
  tierProgress: TierProgressDto | null;
  topupRequests: WalletTopupRequestDto[];
  topupAmount: string;
  setTopupAmount: (v: string) => void;
  topupSlipFile: File | null;
  setTopupSlipFile: (v: File | null) => void;
  activeTopupId: string | null;
  submittingTopup: boolean;
  onSubmitTopup: (e: FormEvent) => void;
  onUploadTopupSlip: (requestId: string, file: File) => void;
  addresses: AddressDto[];
  addressForm: {
    label: string;
    recipientName: string;
    phone: string;
    line1: string;
    line2: string;
    district: string;
    province: string;
    postalCode: string;
    isDefault: boolean;
  };
  setAddressForm: React.Dispatch<
    React.SetStateAction<AccountSettingsSectionsProps["addressForm"]>
  >;
  editingAddressId: string | null;
  setEditingAddressId: (v: string | null) => void;
  savingAddress: boolean;
  onSaveAddress: (e: FormEvent) => void;
  onDeleteAddress: (id: string) => void;
  onEditAddress: (addr: AddressDto) => void;
  onCancelAddressEdit: () => void;
  taxProfiles: TaxInvoiceProfileDto[];
  taxForm: {
    companyName: string;
    taxId: string;
    branchCode: string;
    address: string;
    email: string;
    phone: string;
    isDefault: boolean;
  };
  setTaxForm: React.Dispatch<
    React.SetStateAction<AccountSettingsSectionsProps["taxForm"]>
  >;
  editingTaxId: string | null;
  setEditingTaxId: (v: string | null) => void;
  savingTax: boolean;
  onSaveTax: (e: FormEvent) => void;
  onDeleteTax: (id: string) => void;
  onEditTax: (tax: TaxInvoiceProfileDto) => void;
  onCancelTaxEdit: () => void;
  locale: Locale;
  setLocale: (v: Locale) => void;
  onSaveSettings: () => void;
  onSignOut: () => void;
};

export function AccountSettingsSections(props: AccountSettingsSectionsProps) {
  const { t } = useT();
  // Retail customers have no wallet or credit, so the finance tab falls back to personal.
  const section: SettingsSectionId =
    props.section === "finance" && !props.isPartnerAccount
      ? "personal"
      : props.section;
  const visibleSections = props.isPartnerAccount
    ? SETTINGS_SECTIONS
    : SETTINGS_SECTIONS.filter((s) => s.id !== "finance");
  const sectionTitle =
    SETTINGS_SECTIONS.find((s) => s.id === section)?.label ?? "ตั้งค่า";

  if (props.loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountSettingsNav activeSection={section} sections={visibleSections} />

      <div className="min-w-0">
        <SettingsSection title={sectionTitle}>
          {section === "personal" ? <PersonalSection {...props} t={t} /> : null}
          {section === "finance" ? <FinanceSection {...props} t={t} /> : null}
          {section === "address-tax" ? (
            <AddressTaxSection {...props} t={t} />
          ) : null}
          {section === "system" ? (
            <SystemSection {...props} t={t} />
          ) : null}
        </SettingsSection>
      </div>
    </div>
  );
}

function PersonalSection({
  profile,
  isPartnerAccount,
  isDealer,
  onProfileRefresh,
  customerType,
  setCustomerType,
  fullName,
  setFullName,
  phone,
  setPhone,
  nationalId,
  setNationalId,
  companyTaxId,
  setCompanyTaxId,
  companyBranch,
  setCompanyBranch,
  savingProfile,
  onSaveProfile,
  t,
}: AccountSettingsSectionsProps & { t: ReturnType<typeof useT>["t"] }) {
  return (
    <div className="space-y-4">
      <EmailVerificationBanner />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <ProfileAvatarPicker
            displayName={profile.fullName ?? "สมาชิก"}
            email={profile.email ?? ""}
            avatarUrl={profile.avatarUrl}
            onUploaded={() => onProfileRefresh()}
          />
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {isPartnerAccount ? (
              <div>
                <p className="text-xs text-muted-foreground">ระดับสมาชิก</p>
                <p className="font-medium">{tierLabel(profile.memberTier)}</p>
              </div>
            ) : null}
            <div>
              <p className="text-xs text-muted-foreground">สถานะบัญชี</p>
              <Badge variant="secondary" className="mt-0.5">
                {profile.accountStatus}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ข้อมูลติดต่อและประเภทผู้ซื้อ</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSaveProfile} className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="email">{t("auth.email")}</Label>
                <Input id="email" value={profile.email ?? ""} disabled />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="fullName">{t("auth.fullName")} *</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">เบอร์โทร</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08x-xxx-xxxx"
                />
              </div>
            </div>

            <div className="space-y-4 border-t pt-4">
              <div className="space-y-2">
                <Label>ประเภทผู้ซื้อ</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isDealer}
                    onClick={() => setCustomerType("individual")}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      customerType === "individual"
                        ? "border-primary bg-primary/5 font-medium text-foreground"
                        : "border-border text-muted-foreground hover:bg-muted/40",
                    )}
                  >
                    <User className="size-4 shrink-0" />
                    <div>
                      <p>บุคคลธรรมดา</p>
                      <p className="text-xs font-normal text-muted-foreground">
                        {isDealer
                          ? "ตัวแทนต้องเป็นนิติบุคคล"
                          : "ซื้อใช้เองทั่วไป"}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerType("juristic")}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                      customerType === "juristic"
                        ? "border-primary bg-primary/5 font-medium text-foreground"
                        : "border-border text-muted-foreground hover:bg-muted/40",
                    )}
                  >
                    <Building2 className="size-4 shrink-0" />
                    <div>
                      <p>นิติบุคคล</p>
                      <p className="text-xs font-normal text-muted-foreground">
                        บริษัท / ห้างหุ้นส่วน
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {customerType === "individual" ? (
                <div className="grid gap-2">
                  <Label htmlFor="nationalId">
                    เลขบัตรประชาชน{" "}
                    <span className="font-normal text-muted-foreground">
                      (ไม่บังคับ — ไม่ต้องกรอกก็สั่งซื้อได้ปกติ)
                    </span>
                  </Label>
                  <Input
                    id="nationalId"
                    inputMode="numeric"
                    maxLength={13}
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="13 หลัก หรือเว้นว่างได้"
                  />
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="companyTaxId">
                      เลขประจำตัวผู้เสียภาษี 13 หลัก *
                    </Label>
                    <Input
                      id="companyTaxId"
                      inputMode="numeric"
                      maxLength={13}
                      value={companyTaxId}
                      onChange={(e) => setCompanyTaxId(e.target.value)}
                      placeholder="01055xxxxxxxx"
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="companyBranch">
                      รหัสสาขา (00000 = สำนักงานใหญ่)
                    </Label>
                    <Input
                      id="companyBranch"
                      value={companyBranch}
                      onChange={(e) => setCompanyBranch(e.target.value)}
                      placeholder="00000"
                    />
                  </div>
                </div>
              )}
            </div>

            <div>
              <Button type="submit" disabled={savingProfile}>
                {savingProfile && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                บันทึกข้อมูล
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function FinanceSection(
  props: AccountSettingsSectionsProps & {
    t: ReturnType<typeof useT>["t"];
  },
) {
  return (
    <div className="space-y-4">
      {props.tierProgress ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">ระดับสมาชิก</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{props.tierProgress.currentTierName}</Badge>
              {props.tierProgress.discountPct > 0 ? (
                <span className="text-muted-foreground">
                  ส่วนลด {props.tierProgress.discountPct}%
                </span>
              ) : null}
            </div>
            <p>
              ยอดซื้อสะสม {formatPrice(props.tierProgress.totalSpent)}
              {props.tierProgress.nextTierName ? (
                <>
                  {" "}
                  · อีก {formatPrice(
                    props.tierProgress.amountToNext ?? 0,
                  )} ถึง {props.tierProgress.nextTierName}
                </>
              ) : (
                " · ระดับสูงสุดแล้ว"
              )}
            </p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">ยอดใช้ได้</p>
            <p className="text-3xl font-bold text-accent">
              {formatPrice(props.walletBalance)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">รอดำเนินการ</p>
            <p className="text-2xl font-semibold">
              {formatPrice(props.walletPending)}
            </p>
          </CardContent>
        </Card>
      </div>

      <BankBookPanel
        bankAccount={props.profile.bankAccount}
        onSubmitted={props.onProfileRefresh}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">เติมเงินกระเป๋า</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={props.onSubmitTopup}
            className="grid gap-4 sm:max-w-md"
          >
            <div className="grid gap-2">
              <Label htmlFor="topup-amount">จำนวนเงิน (บาท)</Label>
              <Input
                id="topup-amount"
                type="number"
                min={100}
                step={1}
                value={props.topupAmount}
                onChange={(e) => props.setTopupAmount(e.target.value)}
                placeholder="ขั้นต่ำ 100"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="topup-slip">สลิปโอนเงิน</Label>
              <Input
                id="topup-slip"
                type="file"
                accept="image/*"
                onChange={(e) =>
                  props.setTopupSlipFile(e.target.files?.[0] ?? null)
                }
              />
            </div>
            <Button type="submit" disabled={props.submittingTopup}>
              {props.submittingTopup ? "กำลังส่ง..." : "ส่งคำขอเติมเงิน"}
            </Button>
            {props.activeTopupId ? (
              <p className="text-xs text-muted-foreground">
                คำขอล่าสุด: {props.activeTopupId.slice(0, 8)}…
              </p>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {props.topupRequests.some((r) => r.status === "pending") ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">คำขอเติมเงิน</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {props.topupRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
              >
                <div>
                  <p className="font-medium">{formatPrice(req.amount)}</p>
                  <p className="text-muted-foreground">
                    {formatDate(req.createdAt)}
                  </p>
                  <Badge variant="outline">{req.status}</Badge>
                </div>
                {req.status === "pending" && !req.slipFileUrl ? (
                  <Input
                    type="file"
                    accept="image/*"
                    className="max-w-xs"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) props.onUploadTopupSlip(req.id, file);
                    }}
                  />
                ) : req.slipSignedUrl ? (
                  <a
                    href={req.slipSignedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline"
                  >
                    ดูสลิป
                  </a>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ประวัติธุรกรรม</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {props.walletTxs.length === 0 ? (
            <p className="text-sm text-muted-foreground">ยังไม่มีธุรกรรม</p>
          ) : (
            props.walletTxs.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between rounded-lg border p-3 text-sm"
              >
                <div>
                  <p>{tx.description ?? tx.type}</p>
                  <p className="text-muted-foreground">
                    {formatDate(tx.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <Badge variant="outline">{tx.status}</Badge>
                  <p
                    className={
                      tx.direction === "debit"
                        ? "text-destructive"
                        : "text-green-600"
                    }
                  >
                    {tx.direction === "debit" ? "-" : "+"}
                    {formatPrice(tx.amount)}
                  </p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {showCreditPanel(props.hasCreditAccount) && (
        <div>
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">
            {props.t("account.credit")}
          </h3>
          <CreditPanel />
        </div>
      )}
    </div>
  );
}

function AddressTaxSection(
  props: AccountSettingsSectionsProps & {
    t: ReturnType<typeof useT>["t"];
  },
) {
  const isJuristic = props.customerType === "juristic";
  const needsKyc = isJuristic || props.isPartnerAccount;

  const [addingAddress, setAddingAddress] = useState(false);
  const [addingTax, setAddingTax] = useState(false);
  const [showKyc, setShowKyc] = useState(needsKyc);

  const showAddressForm = addingAddress || Boolean(props.editingAddressId);
  const showTaxForm = addingTax || Boolean(props.editingTaxId);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash !== "section-tax-invoice") return;
    const el = document.getElementById(hash);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  function handleAddressSubmit(e: FormEvent) {
    props.onSaveAddress(e);
    setAddingAddress(false);
  }

  function handleTaxSubmit(e: FormEvent) {
    props.onSaveTax(e);
    setAddingTax(false);
  }

  return (
    <div className="space-y-8">
      {/* 1. ที่อยู่จัดส่ง — ใช้บ่อยสุด ไว้บนสุด */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold">
              {props.t("account.addresses")}
            </h3>
            <p className="text-xs text-muted-foreground">
              บันทึกได้สูงสุด 5 ที่อยู่ เพื่อกดเลือกตอนสั่งซื้อ ({props.addresses.length} / 5)
            </p>
          </div>
          {props.addresses.length < 5 && !showAddressForm && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAddingAddress(true)}
            >
              <Plus className="mr-1.5 size-4" />
              เพิ่มที่อยู่
            </Button>
          )}
        </div>

        {showAddressForm && (
          <Card className="mb-3 border-primary/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {props.editingAddressId ? "แก้ไขที่อยู่จัดส่ง" : "เพิ่มที่อยู่จัดส่ง"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddressSubmit} className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label>
                      ชื่อเรียกที่อยู่{" "}
                      <span className="font-normal text-muted-foreground">
                        (เช่น บ้าน, ออฟฟิศ)
                      </span>
                    </Label>
                    <Input
                      value={props.addressForm.label}
                      onChange={(e) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          label: e.target.value,
                        }))
                      }
                      placeholder="บ้าน / ที่ทำงาน"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>ชื่อผู้รับ *</Label>
                    <Input
                      value={props.addressForm.recipientName}
                      onChange={(e) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          recipientName: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>เบอร์โทรผู้รับ *</Label>
                    <Input
                      value={props.addressForm.phone}
                      onChange={(e) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          phone: e.target.value,
                        }))
                      }
                      placeholder="08x-xxx-xxxx"
                      required
                    />
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label>บ้านเลขที่ / ถนน / ซอย *</Label>
                    <Input
                      value={props.addressForm.line1}
                      onChange={(e) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          line1: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>แขวง/ตำบล</Label>
                    <Input
                      value={props.addressForm.district}
                      onChange={(e) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          district: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>จังหวัด</Label>
                    <Input
                      value={props.addressForm.province}
                      onChange={(e) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          province: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>รหัสไปรษณีย์</Label>
                    <Input
                      value={props.addressForm.postalCode}
                      onChange={(e) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          postalCode: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <Switch
                      checked={props.addressForm.isDefault}
                      onCheckedChange={(checked) =>
                        props.setAddressForm((f) => ({
                          ...f,
                          isDefault: checked,
                        }))
                      }
                    />
                    <Label>ตั้งเป็นที่อยู่หลัก</Label>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={props.savingAddress}>
                    {props.savingAddress && (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    )}
                    บันทึกที่อยู่
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setAddingAddress(false);
                      props.onCancelAddressEdit();
                    }}
                  >
                    ยกเลิก
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="space-y-2">
          {props.addresses.length === 0 ? (
            !showAddressForm && (
              <Card className="border-dashed">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-muted-foreground">
                  <p>ยังไม่มีที่อยู่จัดส่งที่บันทึกไว้</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAddingAddress(true)}
                  >
                    <Plus className="mr-1.5 size-4" />
                    เพิ่มที่อยู่แรก
                  </Button>
                </CardContent>
              </Card>
            )
          ) : (
            props.addresses.map((addr) => (
              <Card key={addr.id}>
                <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="text-sm">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <p className="font-medium">
                        {addr.label || "ที่อยู่จัดส่ง"}
                      </p>
                      {addr.isDefault && (
                        <Badge variant="secondary">ที่อยู่หลัก</Badge>
                      )}
                    </div>
                    <p>
                      {addr.recipientName}
                      {addr.phone ? ` · ${addr.phone}` : ""}
                    </p>
                    <p className="text-muted-foreground">
                      {addr.line1}
                      {addr.district ? ` ${addr.district}` : ""}
                      {addr.province ? ` ${addr.province}` : ""}
                      {addr.postalCode ? ` ${addr.postalCode}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => props.onEditAddress(addr)}
                    >
                      แก้ไข
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => props.onDeleteAddress(addr.id)}
                      aria-label="ลบที่อยู่"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      {/* 2. ข้อมูลใบกำกับภาษี — แยกคำอธิบายบุคคลธรรมดา vs นิติบุคคล */}
      <section id="section-tax-invoice" className="scroll-mt-24 border-t pt-6">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold">
                {props.t("account.taxInvoice")}
              </h3>
              <Badge variant={isJuristic ? "default" : "secondary"}>
                {isJuristic ? "นิติบุคคล" : "บุคคลธรรมดา"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {isJuristic
                ? "แนะนำให้บันทึกไว้ เพื่อดึงใช้ตอนสั่งซื้อและออกใบกำกับภาษีในนามบริษัท"
                : "ไม่จำเป็นต้องกรอกสำหรับการซื้อทั่วไป — กรอกเฉพาะเมื่อต้องการขอใบกำกับภาษีเต็มรูป"}
              {" · "}
              <Link
                to="/account"
                search={{ tab: "settings", section: "personal" }}
                className="underline hover:text-foreground"
              >
                เปลี่ยนประเภทผู้ซื้อ
              </Link>
            </p>
          </div>
          {!showTaxForm && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAddingTax(true)}
            >
              <Plus className="mr-1.5 size-4" />
              เพิ่มข้อมูลใบกำกับภาษี
            </Button>
          )}
        </div>

        {showTaxForm && (
          <Card className="mb-3 border-primary/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {props.editingTaxId
                  ? "แก้ไขข้อมูลใบกำกับภาษี"
                  : "เพิ่มข้อมูลใบกำกับภาษี"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleTaxSubmit} className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2 sm:col-span-2">
                    <Label>
                      {isJuristic
                        ? "ชื่อบริษัท / นิติบุคคล *"
                        : "ชื่อ-นามสกุล หรือ ชื่อบริษัท *"}
                    </Label>
                    <Input
                      value={props.taxForm.companyName}
                      onChange={(e) =>
                        props.setTaxForm((f) => ({
                          ...f,
                          companyName: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>
                      {isJuristic
                        ? "เลขประจำตัวผู้เสียภาษี 13 หลัก *"
                        : "เลขบัตรประชาชน (ไม่บังคับ)"}
                    </Label>
                    <Input
                      inputMode="numeric"
                      maxLength={13}
                      value={props.taxForm.taxId}
                      onChange={(e) =>
                        props.setTaxForm((f) => ({
                          ...f,
                          taxId: e.target.value,
                        }))
                      }
                      required={isJuristic}
                      placeholder={isJuristic ? "01055xxxxxxxx" : "เว้นว่างได้"}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>
                      รหัสสาขา{" "}
                      <span className="font-normal text-muted-foreground">
                        {isJuristic
                          ? "(00000 = สำนักงานใหญ่)"
                          : "(ไม่บังคับ — เฉพาะนิติบุคคล)"}
                      </span>
                    </Label>
                    <Input
                      value={props.taxForm.branchCode}
                      onChange={(e) =>
                        props.setTaxForm((f) => ({
                          ...f,
                          branchCode: e.target.value,
                        }))
                      }
                      placeholder={isJuristic ? "00000" : ""}
                    />
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label>
                      {isJuristic
                        ? "ที่อยู่ตาม ภ.พ.20 *"
                        : "ที่อยู่สำหรับออกใบกำกับภาษี *"}
                    </Label>
                    <Textarea
                      value={props.taxForm.address}
                      onChange={(e) =>
                        props.setTaxForm((f) => ({
                          ...f,
                          address: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>
                      อีเมลรับเอกสาร{" "}
                      <span className="font-normal text-muted-foreground">
                        (ไม่บังคับ)
                      </span>
                    </Label>
                    <Input
                      type="email"
                      value={props.taxForm.email}
                      onChange={(e) =>
                        props.setTaxForm((f) => ({
                          ...f,
                          email: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>
                      เบอร์โทร{" "}
                      <span className="font-normal text-muted-foreground">
                        (ไม่บังคับ)
                      </span>
                    </Label>
                    <Input
                      value={props.taxForm.phone}
                      onChange={(e) =>
                        props.setTaxForm((f) => ({
                          ...f,
                          phone: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <Switch
                      checked={props.taxForm.isDefault}
                      onCheckedChange={(checked) =>
                        props.setTaxForm((f) => ({ ...f, isDefault: checked }))
                      }
                    />
                    <Label>ตั้งเป็นข้อมูลหลัก</Label>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={props.savingTax}>
                    {props.savingTax && (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    )}
                    บันทึกข้อมูลภาษี
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setAddingTax(false);
                      props.onCancelTaxEdit();
                    }}
                  >
                    ยกเลิก
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="space-y-2">
          {props.taxProfiles.length === 0 ? (
            !showTaxForm && (
              <p className="text-sm text-muted-foreground">
                ยังไม่มีข้อมูลใบกำกับภาษีที่บันทึกไว้
              </p>
            )
          ) : (
            props.taxProfiles.map((tax) => (
              <Card key={tax.id}>
                <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="text-sm">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <p className="font-medium">{tax.companyName}</p>
                      {tax.isDefault && <Badge variant="secondary">หลัก</Badge>}
                    </div>
                    <p className="text-muted-foreground">
                      {tax.taxId ? `เลขภาษี ${tax.taxId}` : "ไม่ระบุเลขผู้เสียภาษี"}
                      {tax.branchCode ? ` · สาขา ${tax.branchCode}` : ""}
                    </p>
                    <p>{tax.address}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => props.onEditTax(tax)}
                    >
                      แก้ไข
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => props.onDeleteTax(tax.id)}
                      aria-label="ลบข้อมูลใบกำกับภาษี"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      {/* 3. เอกสารยืนยันตัวตน (KYC) — ซ่อนไว้สำหรับบุคคลธรรมดาทั่วไป เปิดดูได้เมื่อต้องการ */}
      <section id="section-kyc" className="scroll-mt-24 border-t pt-6">
        <button
          type="button"
          onClick={() => setShowKyc((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 rounded-lg border bg-muted/20 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">
                {props.t("account.documents")} (KYC)
              </h3>
              <Badge variant="outline" className="text-xs font-normal">
                {needsKyc ? "สำหรับนิติบุคคล / พาร์ทเนอร์" : "ไม่บังคับ"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {needsKyc
                ? "อัปโหลดเอกสารบริษัท (ภ.พ.20 / หนังสือรับรอง) สำหรับตัวแทนหรือขอวงเงินเครดิต"
                : "ไม่ต้องอัปโหลดสำหรับการสั่งซื้อทั่วไป ใช้เฉพาะเมื่อสมัครตัวแทนหรือขอวงเงินเครดิต"}
            </p>
          </div>
          {showKyc ? (
            <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          )}
        </button>

        {showKyc && (
          <div className="mt-3">
            <DocumentsPanel customerType={props.customerType} />
          </div>
        )}
      </section>
    </div>
  );
}

function SystemSection(
  props: AccountSettingsSectionsProps & {
    t: ReturnType<typeof useT>["t"];
  },
) {
  return (
    <SystemSettingsPanel
      email={props.profile.email}
      locale={props.locale}
      setLocale={props.setLocale}
      savingProfile={props.savingProfile}
      onSaveSettings={props.onSaveSettings}
      onSignOut={props.onSignOut}
      t={props.t}
    />
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <h2 className={cn("border-b pb-2 text-lg font-semibold tracking-tight")}>
        {title}
      </h2>
      {children}
    </section>
  );
}
