import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/format";
import type { PaymentSlipDto } from "@/types/api/orders";

export function OrderPaymentSlipGallery({ slips }: { slips: PaymentSlipDto[] }) {
  const [openUrl, setOpenUrl] = useState<string | null>(null);
  const visible = slips.filter((slip) => slip.signedUrl);

  if (visible.length === 0) return null;

  return (
    <>
      <ul className="space-y-3">
        {visible.map((slip) => (
          <li key={slip.id}>
            <button
              type="button"
              className="block w-full overflow-hidden rounded-lg border text-left"
              onClick={() => setOpenUrl(slip.signedUrl)}
            >
              <img
                src={slip.signedUrl ?? ""}
                alt="สลิปโอนเงิน"
                className="max-h-64 w-full object-contain bg-muted/40"
              />
            </button>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {formatDate(slip.uploadedAt)}
              {slip.verified ? " · ตรวจแล้ว" : " · รอตรวจ"}
            </p>
          </li>
        ))}
      </ul>
      <Dialog open={Boolean(openUrl)} onOpenChange={(open) => !open && setOpenUrl(null)}>
        <DialogContent className="max-w-3xl p-2 sm:p-3">
          <DialogTitle className="sr-only">สลิปโอนเงิน</DialogTitle>
          {openUrl ? (
            <img
              src={openUrl}
              alt="สลิปโอนเงิน"
              className="max-h-[80vh] w-full object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
