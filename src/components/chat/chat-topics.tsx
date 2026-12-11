import {
  CreditCard,
  Headset,
  MessageCircleQuestionMark,
  Package,
  Receipt,
  Ruler,
  Search,
  Store,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type ChatTopic = {
  id: string;
  label: string;
  prompt: string;
  handoff?: boolean;
  icon: LucideIcon;
};

export const CHAT_TOPICS: ChatTopic[] = [
  { id: "order", label: "ติดตามคำสั่งซื้อ", prompt: "ติดตามออเดอร์", icon: Package },
  { id: "product", label: "ค้นหาสินค้า", prompt: "ช่วยค้นหาสินค้า", icon: Search },
  { id: "shipping", label: "การจัดส่ง", prompt: "วิธีจัดส่ง", icon: Truck },
  { id: "payment", label: "การชำระเงิน", prompt: "ชำระเงินยังไง", icon: CreditCard },
  { id: "tax", label: "ใบกำกับภาษี", prompt: "ขอใบกำกับภาษี", icon: Receipt },
  { id: "dealer", label: "สมัครพาร์ทเนอร์", prompt: "สมัครตัวแทน", icon: Store },
  { id: "custom", label: "สั่งทำตามขนาด", prompt: "สั่งทำตามขนาด", icon: Ruler },
  {
    id: "staff",
    label: "คุยเจ้าหน้าที่",
    prompt: "คุยเจ้าหน้าที่",
    handoff: true,
    icon: Headset,
  },
];

export function ChatTopicMenu({
  disabled,
  onSelect,
  className,
}: {
  disabled?: boolean;
  onSelect: (topic: ChatTopic) => void;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      {CHAT_TOPICS.map((topic) => {
        const Icon = topic.icon;
        return (
          <button
            key={topic.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(topic)}
            className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-background disabled:opacity-50"
          >
            <Icon className="size-4 shrink-0 text-primary" aria-hidden />
            {topic.label}
          </button>
        );
      })}
    </div>
  );
}

export function ChatTopicPicker({
  disabled,
  onSelect,
  tone = "header",
}: {
  disabled?: boolean;
  onSelect: (topic: ChatTopic) => void;
  tone?: "header" | "plain";
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-label="เลือกหัวข้อคุย"
        title="เลือกหัวข้อคุย"
        className={cn(
          "size-9 shrink-0",
          tone === "header" && "text-white hover:bg-white/10 hover:text-white",
        )}
      >
        <MessageCircleQuestionMark className="size-5" aria-hidden />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>อยากคุยเรื่องอะไร</DialogTitle>
          </DialogHeader>
          <ChatTopicMenu
            disabled={disabled}
            onSelect={(topic) => {
              setOpen(false);
              onSelect(topic);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
