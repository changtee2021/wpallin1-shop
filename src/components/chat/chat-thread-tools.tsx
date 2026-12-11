import { Pin, Search, StickyNote, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  readPinnedNotice,
  readStaffNotes,
  type ChatStaffNote,
} from "@/services/chat.service";

export function ChatSearchBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-2">
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="ค้นหาข้อความ"
        className="h-9"
        aria-label="ค้นหาข้อความ"
      />
      {value ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 shrink-0"
          aria-label="ล้างคำค้น"
          onClick={() => onChange("")}
        >
          <X className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}

export function ChatPinnedBanner({ body }: { body: string }) {
  return (
    <div className="flex items-start gap-2 border-b bg-amber-50 px-3 py-2 text-sm text-amber-950">
      <Pin className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs font-medium">ประกาศ</p>
        <p className="whitespace-pre-wrap">{body}</p>
      </div>
    </div>
  );
}

export function ChatStaffTools({
  context,
  busy,
  query,
  onQuery,
  onSavePin,
  onAddNote,
  onDeleteNote,
}: {
  context: Record<string, unknown>;
  busy?: boolean;
  query: string;
  onQuery: (value: string) => void;
  onSavePin: (body: string | null) => void;
  onAddNote: (body: string) => void;
  onDeleteNote: (noteId: string) => void;
}) {
  const pinned = readPinnedNotice(context);
  const notes = readStaffNotes(context);
  const [pinDraft, setPinDraft] = useState(pinned?.body ?? "");
  const [noteDraft, setNoteDraft] = useState("");
  const [pinOpen, setPinOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  return (
    <div className="border-b">
      <div className="flex items-center gap-1 px-3 pt-2">
        <Button
          type="button"
          size="sm"
          variant={pinOpen ? "secondary" : "ghost"}
          className="h-8 gap-1.5"
          onClick={() => setPinOpen((open) => !open)}
        >
          <Pin className="size-3.5" />
          ปักหมุด
        </Button>
        <Button
          type="button"
          size="sm"
          variant={notesOpen ? "secondary" : "ghost"}
          className="h-8 gap-1.5"
          onClick={() => setNotesOpen((open) => !open)}
        >
          <StickyNote className="size-3.5" />
          โน๊ต{notes.length ? ` (${notes.length})` : ""}
        </Button>
      </div>
      <ChatSearchBar value={query} onChange={onQuery} />

      {pinned && !pinOpen ? (
        <ChatPinnedBanner body={pinned.body} />
      ) : null}

      {pinOpen ? (
        <div className="space-y-2 border-t px-3 py-2">
          <p className="text-xs text-muted-foreground">
            ประกาศนี้ลูกค้าเห็นด้านบนแชท
          </p>
          <Input
            value={pinDraft}
            maxLength={300}
            placeholder="ข้อความประกาศ"
            aria-label="ข้อความประกาศ"
            onChange={(event) => setPinDraft(event.target.value)}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy || !pinDraft.trim()}
              onClick={() => onSavePin(pinDraft.trim())}
            >
              ปักหมุด
            </Button>
            {pinned ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setPinDraft("");
                  onSavePin(null);
                }}
              >
                เอาหมุดออก
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {notesOpen ? (
        <div className="space-y-2 border-t px-3 py-2">
          <p className="text-xs text-muted-foreground">
            โน๊ตนี้เห็นเฉพาะเจ้าหน้าที่
          </p>
          {notes.length ? (
            <ul className="space-y-1.5">
              {notes.map((note) => (
                <StaffNoteRow
                  key={note.id}
                  note={note}
                  disabled={busy}
                  onDelete={() => onDeleteNote(note.id)}
                />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">ยังไม่มีโน๊ต</p>
          )}
          <div className="flex gap-2">
            <Input
              value={noteDraft}
              maxLength={500}
              placeholder="เพิ่มโน๊ตภายใน"
              aria-label="เพิ่มโน๊ตภายใน"
              onChange={(event) => setNoteDraft(event.target.value)}
            />
            <Button
              type="button"
              size="sm"
              className="shrink-0"
              disabled={busy || !noteDraft.trim()}
              onClick={() => {
                onAddNote(noteDraft.trim());
                setNoteDraft("");
              }}
            >
              เพิ่ม
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StaffNoteRow({
  note,
  disabled,
  onDelete,
}: {
  note: ChatStaffNote;
  disabled?: boolean;
  onDelete: () => void;
}) {
  const when = note.at
    ? new Date(note.at).toLocaleString("th-TH", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  return (
    <li className={cn("flex items-start gap-2 rounded-md bg-muted/40 px-2 py-1.5 text-sm")}>
      <div className="min-w-0 flex-1">
        <p className="whitespace-pre-wrap">{note.body}</p>
        {when ? <p className="text-xs text-muted-foreground">{when}</p> : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        aria-label="ลบโน๊ต"
        disabled={disabled}
        onClick={onDelete}
      >
        <X className="size-3.5" />
      </Button>
    </li>
  );
}
