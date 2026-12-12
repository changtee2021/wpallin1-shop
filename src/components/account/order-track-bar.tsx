import {
  Check,
  Factory,
  House,
  Package,
  ShoppingBag,
  Truck,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

import { ORDER_TRACK_STEPS, type OrderTrackStepId } from "@/lib/order-track";
import { cn } from "@/lib/utils";

const STEP_ICONS: Record<OrderTrackStepId, LucideIcon> = {
  placed: ShoppingBag,
  sales_received: UserCheck,
  producing: Factory,
  produced: Package,
  shipping: Truck,
  delivered: House,
};

export function OrderTrackBar({
  currentIndex,
  cancelled,
}: {
  currentIndex: number;
  cancelled?: boolean;
}) {
  if (cancelled || currentIndex < 0) {
    return (
      <p className="text-sm font-medium text-destructive">
        คำสั่งซื้อนี้ถูกยกเลิกแล้ว
      </p>
    );
  }

  return (
    <ol className="grid grid-cols-3 gap-y-4 sm:grid-cols-6">
      {ORDER_TRACK_STEPS.map((step, idx) => {
        const done = idx <= currentIndex;
        const active = idx === currentIndex;
        const StepIcon = STEP_ICONS[step.id];
        return (
          <li
            key={step.id as OrderTrackStepId}
            className="relative flex flex-col items-center px-1 text-center"
          >
            {idx < ORDER_TRACK_STEPS.length - 1 ? (
              <span
                className={cn(
                  "absolute left-[calc(50%+14px)] right-[calc(-50%+14px)] top-3 hidden h-0.5 sm:block",
                  idx < currentIndex ? "bg-emerald-500" : "bg-muted",
                )}
                aria-hidden
              />
            ) : null}
            <span
              className={cn(
                "relative z-[1] flex size-7 items-center justify-center rounded-full text-xs font-semibold",
                done
                  ? "bg-emerald-500 text-white"
                  : "bg-muted text-muted-foreground",
                active ? "ring-2 ring-emerald-500/40 ring-offset-2" : null,
              )}
            >
              {done ? (
                <Check className="size-3.5" aria-hidden />
              ) : (
                <StepIcon className="size-3.5" aria-hidden />
              )}
            </span>
            <span
              className={cn(
                "mt-1.5 text-[11px] leading-tight sm:text-xs",
                done ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
