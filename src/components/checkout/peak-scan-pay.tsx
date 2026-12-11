import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { Button } from "@/components/ui/button";
import { refreshPeakPayment } from "@/lib/api.functions";
import { authServerFnOptions } from "@/lib/server-fn-auth";
import type { PeakPayDto } from "@/types/api/orders";

export function PeakScanPay({
  orderId,
  peakPay,
  paid,
  session,
  onPaid,
}: {
  orderId: string;
  peakPay: PeakPayDto | null;
  paid: boolean;
  session: Session | null;
  onPaid?: () => void;
}) {
  const [settled, setSettled] = useState(paid);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  useEffect(() => {
    setSettled(paid);
  }, [paid]);

  useEffect(() => {
    if (!peakPay?.live || settled) return;
    let stop = false;
    async function tick() {
      try {
        const result = await refreshPeakPayment({
          data: { orderId },
          ...authServerFnOptions(session),
        });
        if (!stop && result.paid) {
          setSettled(true);
          onPaidRef.current?.();
        }
      } catch {
        // Keep the pay link up. The next poll retries.
      }
    }
    void tick();
    const timer = setInterval(() => void tick(), 8000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [orderId, peakPay?.live, settled, session]);

  if (!peakPay) return null;

  if (settled && peakPay.live) {
    return (
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-left text-sm">
        <p className="font-medium text-primary">รับยอดสแกนแล้ว</p>
        <p className="mt-1 text-muted-foreground">
          เลขใบ Peak {peakPay.invoiceCode}
        </p>
      </div>
    );
  }

  if (!peakPay.live) {
    return (
      <div className="rounded-lg border bg-muted/40 p-4 text-left text-sm">
        <p className="font-medium">เอกสารทดสอบ Peak</p>
        <p className="mt-1 text-muted-foreground">
          ลิงก์นี้มาจากระบบทดสอบ ยังไม่เข้าบัญชีที่เชื่อม SCB ไว้
          ใช้โอนตามบัญชีด้านล่างถ้าจะจ่ายจริง
        </p>
        <Button asChild variant="outline" className="mt-3 min-h-11 w-full">
          <a href={peakPay.url} target="_blank" rel="noopener noreferrer">
            เปิดเอกสารทดสอบ {peakPay.invoiceCode}
          </a>
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-left text-sm">
      <p className="font-medium">สแกนจ่ายด้วยแอปธนาคาร</p>
      <p className="mt-1 text-muted-foreground">
        เปิดใบ Peak แล้วกดชำระเงิน QR เข้าบัญชีที่เชื่อมไว้แล้ว
        หน้านี้จะขึ้นว่ารับยอดเมื่อสแกนสำเร็จ
      </p>
      <Button asChild className="mt-3 min-h-11 w-full">
        <a href={peakPay.url} target="_blank" rel="noopener noreferrer">
          เปิดหน้าสแกนจ่าย
        </a>
      </Button>
    </div>
  );
}
