import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft, MessageCircle, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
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
import {
  ChatTopicMenu,
  ChatTopicPicker,
  type ChatTopic,
} from "@/components/chat/chat-topics";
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
import { useChatPoll, useChatRealtime } from "@/hooks/use-chat-realtime";
import {
  getGuestChatSessionId,
  setStoredConversationId,
} from "@/hooks/use-chat-session";
import { useT } from "@/i18n";
import {
  fetchChatSession,
  requestChatHandoff,
  sendChatMessage,
} from "@/lib/api.functions";
import { LINE_OA_URL } from "@/lib/catalog-config";
import type { ChatAiAccess } from "@/lib/chat-ai-eligibility";
import type { ChatAttachment } from "@/lib/chat.types";
import { uploadChatAttachment } from "@/lib/chat-upload";
import { pageHead } from "@/lib/seo";
import type {
  ChatConversationDto,
  ChatMessageDto,
} from "@/services/chat.service";
import { readPinnedNotice } from "@/services/chat.service";

export const Route = createFileRoute("/_store/chat")({
  head: () =>
    pageHead({
      title: "แชทกับเรา | WP ALL",
      description: "สอบถามสินค้า เช็กสต็อก ขอใบเสนอราคา และติดตามออเดอร์กับทีมงาน WP ALL",
      path: "/chat",
      noIndex: true,
    }),
  component: FullChatPage,
});

function FullChatPage() {
  const { t, locale } = useT();
  const router = useRouter();
  const { user, session } = useAuth();
  const [loading, setLoading] = useState(true);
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
  const context = { page_url: "/chat", locale };

  const reload = useCallback(async () => {
    try {
      const chatSession = await fetchChatSession({
        data: {
          guestSessionId,
          context: { page_url: "/chat", locale },
          locale,
        },
      });
      setConversation(chatSession.conversation);
      setMessages(chatSession.messages);
      setAiAccess(chatSession.aiAccess);
      setStoredConversationId(chatSession.conversation.id);
    } catch (err) {
      console.error("[chat] load failed", err);
    }
  }, [guestSessionId, locale]);

  useEffect(() => {
    setLoading(true);
    void reload().finally(() => setLoading(false));
  }, [reload]);

  useChatRealtime(conversation?.id, user?.id, reload);
  useChatPoll(
    conversation?.id,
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
  const pinned = readPinnedNotice(conversation?.context ?? {});

  function handleTopic(topic: ChatTopic) {
    if (topic.handoff) {
      void handleHandoff();
      return;
    }
    void handleSend({ text: topic.prompt });
  }

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-1 flex-col lg:px-6 lg:py-4">
      <div className="grid min-h-0 flex-1 overflow-hidden bg-background lg:grid-cols-[280px_minmax(0,1fr)] lg:rounded-2xl lg:border lg:shadow-sm">
        {/* Desktop left info sidebar */}
        <aside className="hidden min-h-0 flex-col border-r bg-muted/30 lg:flex">
          <div className="flex items-center gap-3 px-4 py-4">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-white">
              <MessageCircle className="size-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-foreground">
                {t("chat.title")}
              </h1>
              <p className="text-xs text-muted-foreground">เลือกหัวข้อ</p>
            </div>
          </div>
          <ChatTopicMenu
            disabled={loading || sending || conversation?.status === "closed"}
            onSelect={handleTopic}
            className="min-h-0 flex-1 overflow-y-auto px-3 pb-3"
          />
          <div className="border-t p-3">
            <Button variant="outline" className="w-full gap-2" asChild>
              <a href={LINE_OA_URL} target="_blank" rel="noopener noreferrer">
                <LineMonoIcon className="size-4 text-[#06C755]" />
                {t("chat.lineFallback")}
              </a>
            </Button>
          </div>
        </aside>

        {/* Main chat panel */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b bg-gradient-to-r from-primary to-[#126B68] px-3 py-3 text-white lg:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 shrink-0 text-white hover:bg-white/10 lg:hidden"
                onClick={() => router.history.back()}
                aria-label="ย้อนกลับ"
              >
                <ArrowLeft className="size-5" />
              </Button>
              <div className="min-w-0 space-y-1">
                <p className="truncate font-semibold leading-tight">
                  {t("chat.title")}
                </p>
                <a
                  href={LINE_OA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white transition-colors hover:bg-white/25 lg:hidden"
                >
                  <LineMonoIcon className="size-3.5 text-[#06C755]" />
                  {t("chat.lineFallback")}
                </a>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 text-white hover:bg-white/10"
                aria-label="ค้นหาข้อความ"
                aria-pressed={searchOpen}
                onClick={() => setSearchOpen((open) => !open)}
              >
                <Search className="size-4" />
              </Button>
              <div className="lg:hidden">
                <ChatTopicPicker
                  disabled={loading || sending || conversation?.status === "closed"}
                  onSelect={handleTopic}
                />
              </div>
            </div>
          </div>

          {searchOpen ? (
            <ChatSearchBar value={query} onChange={setQuery} />
          ) : null}
          {pinned ? <ChatPinnedBanner body={pinned.body} /> : null}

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
            <div className="border-t bg-muted/30 px-4 py-2 text-center text-xs text-muted-foreground">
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
        </div>
      </div>

      <Dialog open={handoffOpen} onOpenChange={setHandoffOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("chat.handoffTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="full-chat-name">{t("chat.name")}</Label>
              <Input
                id="full-chat-name"
                value={handoffForm.name}
                onChange={(e) =>
                  setHandoffForm((f) => ({ ...f, name: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="full-chat-phone">{t("chat.phone")}</Label>
              <Input
                id="full-chat-phone"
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
    </div>
  );
}
