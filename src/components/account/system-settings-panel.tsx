import { Loader2, LogOut, Shield } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useSignOutConfirm } from "@/components/auth/sign-out-confirm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { LOCALE_OPTIONS, type Locale, type useT } from "@/i18n";

type SystemSettingsPanelProps = {
  email: string | null;
  locale: Locale;
  setLocale: (v: Locale) => void;
  savingProfile: boolean;
  onSaveSettings: () => void;
  onSignOut: () => void;
  t: ReturnType<typeof useT>["t"];
};

export function SystemSettingsPanel({
  email,
  locale,
  setLocale,
  savingProfile,
  onSaveSettings,
  t,
}: SystemSettingsPanelProps) {
  const { requestSignOut, SignOutDialog } = useSignOutConfirm();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("รหัสผ่านไม่ตรงกัน");
      return;
    }

    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      toast.success("เปลี่ยนรหัสผ่านแล้ว");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "เปลี่ยนรหัสผ่านไม่สำเร็จ",
      );
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ภาษา / Language</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="grid w-full max-w-xs gap-2">
            <Label>ภาษาที่แสดงผล</Label>
            <Select
              value={locale}
              onValueChange={(v) => setLocale(v as Locale)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LOCALE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={onSaveSettings} disabled={savingProfile}>
            {savingProfile && <Loader2 className="mr-2 size-4 animate-spin" />}
            บันทึกภาษา
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="size-4" />
            เปลี่ยนรหัสผ่าน
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => void handleChangePassword(e)}
            className="grid max-w-md gap-4"
          >
            <div className="grid gap-2">
              <Label htmlFor="new-password">รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm-password">ยืนยันรหัสผ่านใหม่</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <div>
              <Button type="submit" variant="outline" disabled={changingPassword}>
                {changingPassword && (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                )}
                เปลี่ยนรหัสผ่าน
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-6">
          <div>
            <p className="text-sm font-medium">ออกจากระบบ</p>
            <p className="text-xs text-muted-foreground">
              ออกจากระบบบนอุปกรณ์นี้ ({email ?? "-"})
            </p>
          </div>
          <Button variant="outline" onClick={requestSignOut}>
            <LogOut className="mr-2 size-4" />
            {t("nav.logout")}
          </Button>
        </CardContent>
      </Card>

      <p className="text-right text-xs text-muted-foreground">
        เวอร์ชัน{" "}
        <span className="font-mono">
          {import.meta.env.VITE_APP_VERSION ?? "dev"}
        </span>
      </p>
      <SignOutDialog />
    </div>
  );
}
