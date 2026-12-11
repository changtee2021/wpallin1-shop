import { Ban, Check, Heart, Reply } from "lucide-react";
import { useEffect, useRef } from "react";

import type { ChatReplyTarget } from "@/components/chat/chat-composer";
import { ChatMessageContent } from "@/components/chat/chat-message-content";
import { cn } from "@/lib/utils";
import type { ChatMessageDto } from "@/services/chat.service";

type Props = {
  messages: ChatMessageDto[];
  actorId?: string;
  typing?: boolean;
  query?: string;
  onQuotationResponded?: () => void;
  onReply?: (target: ChatReplyTarget) => void;
  onLike?: (messageId: string) => void;
  onUnsend?: (messageId: string) => void;
};

function formatChatTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ChatMessageList({
  messages,
  actorId,
  typing = false,
  query = "",
  onQuotationResponded,
  onReply,
  onLike,
  onUnsend,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? messages.filter((message) => messageMatches(message, needle))
    : messages;

  useEffect(() => {
    if (needle) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, typing, needle]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
      {needle && visible.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          ไม่พบข้อความที่ค้นหา
        </p>
      ) : null}
      {visible.map((msg) => {
        const idx = messages.findIndex((item) => item.id === msg.id);
        const isVisitor = msg.senderType === "visitor";
        const isSystem = msg.senderType === "system";
        const meta = (msg.metadata ?? {}) as Record<string, unknown>;
        const isUnsent = meta.unsent === true;
        const likes = Array.isArray(meta.likes) ? (meta.likes as string[]) : [];
        const likedByMe = actorId ? likes.includes(actorId) : likes.length > 0;
        const replyTo = meta.replyTo as ChatReplyTarget | undefined;
        const readByOther =
          isVisitor &&
          messages
            .slice(idx + 1)
            .some(
              (later) =>
                later.senderType === "bot" || later.senderType === "staff",
            );
        const timeLabel = formatChatTime(msg.createdAt);

        return (
          <div
            key={msg.id}
            className={cn(
              "flex flex-col",
              isVisitor ? "items-end" : "items-start",
              isSystem && "items-center",
            )}
          >
            <div
              className={cn(
                "flex max-w-[92%] items-end gap-1.5",
                isVisitor && "flex-row-reverse",
                isSystem && "max-w-full",
              )}
            >
              <div
                className={cn(
                  "relative rounded-2xl px-3 py-2 text-sm leading-relaxed",
                  isVisitor && "bg-primary text-primary-foreground",
                  msg.senderType === "bot" && "bg-muted text-foreground",
                  msg.senderType === "staff" && "bg-accent/15 text-foreground",
                  isUnsent &&
                    "border border-dashed bg-muted/40 text-muted-foreground italic",
                  isSystem &&
                    "max-w-full bg-transparent px-0 py-0 text-center text-xs text-muted-foreground",
                )}
              >
                {replyTo && !isUnsent ? (
                  <div
                    className={cn(
                      "mb-1.5 rounded-lg border-l-2 px-2 py-1 text-xs",
                      isVisitor
                        ? "border-white/60 bg-white/15 text-white/90"
                        : "border-primary/60 bg-background/70 text-muted-foreground",
                    )}
                  >
                    <p className="font-medium">
                      {replyTo.senderType === "visitor"
                        ? "ข้อความของคุณ"
                        : "ทีมงาน WP ALL"}
                    </p>
                    <p className="line-clamp-1">{replyTo.body}</p>
                  </div>
                ) : null}

                {isUnsent ? (
                  <p className="text-xs">ยกเลิกข้อความแล้ว</p>
                ) : (
                  <ChatMessageContent
                    body={msg.body}
                    metadata={msg.metadata}
                    isVisitor={isVisitor}
                    highlight={needle}
                    onQuotationResponded={onQuotationResponded}
                  />
                )}

                {likes.length > 0 && !isUnsent ? (
                  <span
                    className={cn(
                      "absolute -bottom-2.5 inline-flex items-center gap-0.5 rounded-full border bg-background px-1.5 py-0.5 text-[10px] font-medium text-rose-500 shadow-xs",
                      isVisitor ? "left-2" : "right-2",
                    )}
                  >
                    <Heart className="size-2.5 fill-rose-500" />
                    {likes.length > 1 ? likes.length : null}
                  </span>
                ) : null}
              </div>

              {!isSystem ? (
                <span className="mb-0.5 inline-flex shrink-0 items-center gap-0.5 text-[10px] text-muted-foreground tabular-nums">
                  {timeLabel}
                  {isVisitor && !isUnsent ? (
                    <span className="inline-flex items-center" aria-label={readByOther ? "อ่านแล้ว" : "ส่งแล้ว"}>
                      {readByOther ? (
                        <Check className="size-3 text-primary" aria-hidden />
                      ) : null}
                      <Check className="size-3" aria-hidden />
                    </span>
                  ) : null}
                </span>
              ) : null}
            </div>

            {!isSystem && !isUnsent ? (
              <div
                className={cn(
                  "mt-1 flex items-center gap-0.5",
                  isVisitor ? "pr-10" : "pl-0.5",
                )}
              >
                {onReply ? (
                  <button
                    type="button"
                    onClick={() =>
                      onReply({
                        id: msg.id,
                        body: msg.body,
                        senderType: msg.senderType,
                      })
                    }
                    className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="ตอบกลับ"
                    title="ตอบกลับ"
                  >
                    <Reply className="size-3.5" />
                  </button>
                ) : null}
                {onLike ? (
                  <button
                    type="button"
                    onClick={() => onLike(msg.id)}
                    className={cn(
                      "rounded-full p-1 hover:bg-muted",
                      likedByMe
                        ? "text-rose-500"
                        : "text-muted-foreground hover:text-rose-500",
                    )}
                    aria-label="ถูกใจ"
                    title="ถูกใจ"
                  >
                    <Heart
                      className={cn("size-3.5", likedByMe && "fill-rose-500")}
                    />
                  </button>
                ) : null}
                {isVisitor && onUnsend ? (
                  <button
                    type="button"
                    onClick={() => onUnsend(msg.id)}
                    className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label="ยกเลิกข้อความ"
                    title="ยกเลิกข้อความ"
                  >
                    <Ban className="size-3.5" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}

      {typing && !needle ? (
        <div className="flex justify-start" aria-live="polite" aria-label="กำลังตอบ">
          <div className="flex items-center gap-1 rounded-2xl bg-muted px-3 py-3">
            <span className="size-1.5 animate-bounce rounded-full bg-foreground/50 [animation-delay:-0.3s]" />
            <span className="size-1.5 animate-bounce rounded-full bg-foreground/50 [animation-delay:-0.15s]" />
            <span className="size-1.5 animate-bounce rounded-full bg-foreground/50" />
          </div>
        </div>
      ) : null}
      <div ref={bottomRef} />
    </div>
  );
}

function messageMatches(message: ChatMessageDto, needle: string): boolean {
  if (message.body.toLowerCase().includes(needle)) return true;
  const files = message.metadata?.attachments ?? [];
  if (files.some((file) => file.fileName.toLowerCase().includes(needle))) return true;
  const cards = message.metadata?.productCards ?? [];
  return cards.some((card) => card.name.toLowerCase().includes(needle));
}
