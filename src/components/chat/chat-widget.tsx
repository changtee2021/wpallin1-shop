import { Maximize2, MessageCircle, Search, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";

import {
  ChatComposer,
  type ChatComposerSendPayload,
  type ChatReplyTarget,
} from "@/components/chat/chat-composer";
import { ChatMessageList } from "@/components/chat/chat-message-list";
import {
  ChatPinnedBanner,
  ChatSearchBar,
} from "@/components/chat/chat-thread-tools";
import { ChatTopicPicker, type ChatTopic } from "@/components/chat/chat-topics";
import {
  toggleChatMessageLike,
  unsendChatMessage,
} from "@/lib/server-fns/chat";
import { LineMonoIcon } from "@/components/icons/brand/line-mono";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { useChatUi } from "@/hooks/use-chat-ui";
import {
  getGuestChatSessionId,
  setStoredConversationId,
} from "@/hooks/use-chat-session";
import { useChatPoll, useChatRealtime } from "@/hooks/use-chat-realtime";
import { useT } from "@/i18n";
import {
  fetchChatSession,
  requestChatHandoff,
  sendChatMessage,
} from "@/lib/api.functions";
import { LINE_OA_URL } from "@/lib/catalog-config";
import { isOrderingSite } from "@/lib/shop-site";
import type { ChatAiAccess } from "@/lib/chat-ai-eligibility";
import type { ChatAttachment } from "@/lib/chat.types";
import { uploadChatAttachment } from "@/lib/chat-upload";
import type {
  ChatConversationDto,
  ChatMessageDto,
} from "@/services/chat.service";
import { readPinnedNotice } from "@/services/chat.service";

export function ChatWidget() {
  const { t, locale } = useT();
  const { user, session } = useAuth();
  const { open, openChat, closeChat } = useChatUi();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [conversation, setConversation] = useState<ChatConversationDto | null>(
    null,
  );
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [aiAccess, setAiAccess] = useState<ChatAiAccess | null>(null);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffForm, setHandoffForm] = useState({ name: "", phone: "" });
  const [replyingTo, setReplyingTo] = useState<ChatReplyTarget | null>(null);
  const [botTyping, setBotTyping] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const guestSessionId = user ? undefined : getGuestChatSessionId();
  const context = { page_url: pathname, locale };

  const reload = useCallback(async () => {
    if (!open) return;
    try {
      const session = await fetchChatSession({
        data: {
          guestSessionId,
          context: { page_url: pathname, locale },
          locale,
        },
      });
      setConversation(session.conversation);
      setMessages(session.messages);
      setAiAccess(session.aiAccess);
      setStoredConversationId(session.conversation.id);
    } catch (err) {
      console.error("[chat] load failed", err);
    }
  }, [open, guestSessionId, pathname, locale]);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    void reload().finally(() => setLoading(false));
  }, [open, reload]);

  useChatRealtime(conversation?.id, user?.id, reload);
  useChatPoll(
    conversation?.id,
    open &&
      !user &&
      (conversation?.status === "assigned" ||
        conversation?.status === "waiting"),
    reload,
  );

  async function handleSend(payload: ChatComposerSendPayload) {
    if (!conversation) return;
    const expectReply = conversation.status !== "assigned";
    const localId = `local-${Date.now()}`;
    setSending(true);
    if (expectReply) setBotTyping(true);
    setMessages((prev) => [
      ...prev,
      {
        id: localId,
        conversationId: conversation.id,
        senderType: "visitor",
        senderId: user?.id ?? null,
        body: payload.text?.trim() || (payload.attachments?.length ? "[ไฟล์แนบ]" : ""),
        metadata: {},
        readAt: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    try {
      const baseMeta = payload.attachments?.length
        ? {
            kind: payload.attachments[0]!.mime.startsWith("image/")
              ? ("image" as const)
              : ("file" as const),
            attachments: payload.attachments,
          }
        : {};
      const metadata =
        Object.keys(baseMeta).length || replyingTo
          ? {
              ...baseMeta,
              ...(replyingTo ? { replyTo: replyingTo } : {}),
            }
          : undefined;

      const result = await sendChatMessage({
        data: {
          guestSessionId,
          conversationId: conversation.id,
          body: payload.text,
          metadata,
          context,
          locale,
        },
      });
      setConversation(result.conversation);
      setMessages(result.messages);
      setReplyingTo(null);
      if (
        result.suggestHandoff &&
        conversation.status !== "assigned" &&
        conversation.status !== "waiting"
      ) {
        toast.message(t("chat.attachHandoffHint"));
      }
    } catch (err) {
      setMessages((prev) => prev.filter((message) => message.id !== localId));
      toast.error(err instanceof Error ? err.message : t("chat.sendFailed"));
    } finally {
      setSending(false);
      setBotTyping(false);
    }
  }

  async function handlePickFile(file: File): Promise<ChatAttachment> {
    if (!conversation) throw new Error("No conversation");
    return uploadChatAttachment({
      file,
      conversationId: conversation.id,
      guestSessionId,
      accessToken: session?.access_token ?? null,
    });
  }

  async function handleHandoff() {
    if (!conversation) return;
    if (!user) {
      setHandoffOpen(true);
      return;
    }
    setSending(true);
    try {
      const result = await requestChatHandoff({
        data: {
          guestSessionId,
          conversationId: conversation.id,
          context,
        },
      });
      setConversation(result.conversation);
      setMessages(result.messages);
      toast.success(t("chat.handoffSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("chat.handoffFailed"));
    } finally {
      setSending(false);
    }
  }

  async function submitGuestHandoff() {
    if (!conversation) return;
    setSending(true);
    try {
      const result = await requestChatHandoff({
        data: {
          guestSessionId,
          conversationId: conversation.id,
          guestName: handoffForm.name.trim(),
          guestPhone: handoffForm.phone.trim(),
          context,
        },
      });
      setConversation(result.conversation);
      setMessages(result.messages);
      setHandoffOpen(false);
      toast.success(t("chat.handoffSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("chat.handoffFailed"));
    } finally {
      setSending(false);
    }
  }

  async function handleLike(messageId: string) {
    if (!conversation) return;
    try {
      const res = await toggleChatMessageLike({
        data: { conversationId: conversation.id, messageId, guestSessionId },
      });
      setMessages(res.messages);
    } catch {
      toast.error("กดถูกใจไม่สำเร็จ");
    }
  }

  async function handleUnsend(messageId: string) {
    if (!conversation) return;
    try {
      const res = await unsendChatMessage({
        data: { conversationId: conversation.id, messageId, guestSessionId },
      });
      setMessages(res.messages);
    } catch {
      toast.error("ยกเลิกข้อความไม่สำเร็จ");
    }
  }

  const isHumanMode =
    conversation?.status === "waiting" || conversation?.status === "assigned";

  const onFullChat = pathname === "/chat" || pathname.startsWith("/chat/");
  if (!isOrderingSite(pathname) || onFullChat || pathname.startsWith("/admin")) {
    return null;
  }

  if (!open) {
    return (
      <>
        {/* Desktop FAB: opens mini chat */}
        <button
          type="button"
          onClick={openChat}
          aria-label={t("chat.title")}
          className="fixed right-5 bottom-5 z-40 hidden size-14 items-center justify-center rounded-full bg-primary text-white shadow-[0_10px_28px_-6px_rgba(15,23,42,0.45)] ring-1 ring-white/20 transition-transform hover:scale-105 hover:bg-primary/90 active:scale-95 lg:inline-flex"
        >
          <MessageCircle className="size-6" aria-hidden />
        </button>
        {/* Mobile/App FAB: opens full-page chat */}
        <Link
          to="/chat"
          aria-label={t("chat.title")}
          className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 inline-flex size-13 items-center justify-center rounded-full bg-primary text-white shadow-[0_10px_24px_-6px_rgba(15,23,42,0.45)] ring-1 ring-white/20 transition-transform active:scale-95 lg:hidden"
        >
          <MessageCircle className="size-6" aria-hidden />
        </Link>
      </>
    );
  }

  return (
    <>
      <div className="fixed right-4 bottom-4 z-50 sm:right-5 sm:bottom-5">
        <div className="flex h-[min(32rem,calc(100dvh-5.5rem))] w-[min(100vw-2rem,24rem)] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl">
          <div className="flex items-start justify-between gap-2 bg-gradient-to-r from-primary to-[#126B68] px-4 py-3 text-white">
            <div className="min-w-0 space-y-1.5">
              <p className="font-semibold leading-tight">{t("chat.title")}</p>
              <a
                href={LINE_OA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white/25"
              >
                <LineMonoIcon className="size-3.5 text-[#06C755]" />
                {t("chat.lineFallback")}
              </a>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 text-white hover:bg-white/10"
                aria-label="ค้นหาข้อความ"
                aria-pressed={searchOpen}
                onClick={() => setSearchOpen((open) => !open)}
              >
                <Search className="size-4" />
              </Button>
              <ChatTopicPicker
                disabled={loading || sending || conversation?.status === "closed"}
                onSelect={(topic: ChatTopic) => {
                  if (topic.handoff) void handleHandoff();
                  else void handleSend({ text: topic.prompt });
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 text-white hover:bg-white/10"
                asChild
              >
                <Link
                  to="/chat"
                  onClick={closeChat}
                  aria-label="ขยายเป็นหน้าแชทเต็มจอ"
                  title="เปิดหน้าแชทเต็มจอ"
                >
                  <Maximize2 className="size-4" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 text-white hover:bg-white/10"
                onClick={closeChat}
                aria-label={t("chat.close")}
              >
                <X className="size-5" />
              </Button>
            </div>
          </div>

          {searchOpen ? (
            <ChatSearchBar value={query} onChange={setQuery} />
          ) : null}
          {readPinnedNotice(conversation?.context ?? {}) ? (
            <ChatPinnedBanner
              body={readPinnedNotice(conversation?.context ?? {})!.body}
            />
          ) : null}

          {loading ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              {t("chat.loading")}
            </div>
          ) : (
            <ChatMessageList
              messages={messages}
              actorId={user?.id ?? guestSessionId}
              typing={botTyping}
              query={searchOpen ? query : ""}
              onQuotationResponded={reload}
              onReply={setReplyingTo}
              onLike={(id) => void handleLike(id)}
              onUnsend={(id) => void handleUnsend(id)}
            />
          )}

          {isHumanMode ? (
            <div className="border-t bg-muted/30 px-3 py-2 text-center text-xs text-muted-foreground">
              {conversation?.status === "waiting"
                ? t("chat.waitingStaff")
                : t("chat.staffJoined")}
            </div>
          ) : null}

          <ChatComposer
            disabled={loading || sending || conversation?.status === "closed"}
            showQuickReplies={false}
            replyingTo={replyingTo}
            onCancelReply={() => setReplyingTo(null)}
            onSend={(payload) => void handleSend(payload)}
            onHandoff={() => void handleHandoff()}
            onPickFile={handlePickFile}
          />

          {!isHumanMode ? (
            <div className="flex items-center justify-center border-t px-3 py-2">
              <Button
                variant="secondary"
                size="sm"
                className="h-8 text-xs"
                disabled={sending}
                onClick={() => void handleHandoff()}
              >
                {t("chat.talkToStaff")}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <Dialog open={handoffOpen} onOpenChange={setHandoffOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("chat.handoffTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="chat-name">{t("chat.name")}</Label>
              <Input
                id="chat-name"
                value={handoffForm.name}
                onChange={(e) =>
                  setHandoffForm((f) => ({ ...f, name: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="chat-phone">{t("chat.phone")}</Label>
              <Input
                id="chat-phone"
                value={handoffForm.phone}
                onChange={(e) =>
                  setHandoffForm((f) => ({ ...f, phone: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={sending || !handoffForm.name || !handoffForm.phone}
              onClick={() => void submitGuestHandoff()}
            >
              {t("chat.handoffSubmit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
