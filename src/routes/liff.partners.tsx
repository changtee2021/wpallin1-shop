import { createFileRoute } from "@tanstack/react-router";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Factory,
  FileText,
  Handshake,
  Loader2,
  Phone,
  Paperclip,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { LIFF_ID, loadLiff, reloginOnce, type Liff } from "@/lib/liff-client";
import { noIndexHead } from "@/lib/seo";
import { cn } from "@/lib/utils";
import type {
  PartnerInquiryDetail,
  PartnerInquiryListItem,
  PartnerInquiryType,
} from "@/services/partner-inquiry.service";

export const Route = createFileRoute("/liff/partners")({
  head: noIndexHead,
  component: LiffPartnersPage,
});

const API_PATH = "/api/liff/partner-inquiries";

const TYPE_LABELS: Record<PartnerInquiryType, string> = {
  dealer: "สมัครพาร์ทเนอร์",
  "factory-visit": "นัดเยี่ยมชมโรงงาน",
};

const TYPE_ICONS = { dealer: Handshake, "factory-visit": Factory } as const;

type Filter = "all" | PartnerInquiryType;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "ทั้งหมด" },
  { id: "dealer", label: "พาร์ทเนอร์" },
  { id: "factory-visit", label: "เยี่ยมชมโรงงาน" },
];

type PageState =
  { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready" };

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function errorMessage(code: string): string {
  if (code === "not_member") return "หน้านี้เปิดได้เฉพาะสมาชิกกลุ่มฝ่ายขาย";
  if (code === "unauthorized")
    return "ยืนยันตัวตน LINE ไม่สำเร็จ ลองเปิดใหม่จากการ์ดในกลุ่ม";
  if (code === "not_found") return "ไม่พบใบสมัครนี้";
  return "โหลดข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง";
}

type DetailResponse = {
  inquiry: PartnerInquiryDetail;
  salesPickers: string[];
};

function LiffPartnersPage() {
  const [liff, setLiff] = useState<Liff | null>(null);
  const [state, setState] = useState<PageState>({ kind: "loading" });
  const [items, setItems] = useState<PartnerInquiryListItem[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PartnerInquiryDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [salesPickers, setSalesPickers] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>("all");

  const api = useCallback(
    async <T,>(sdk: Liff, query = "", body?: unknown): Promise<T> => {
      const res = await fetch(`${API_PATH}${query}`, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: `Bearer ${sdk.getIDToken() ?? ""}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await res.json().catch(() => ({}))) as T & {
        error?: string;
        contactedBy?: string | null;
      };
      if (res.status === 401 && reloginOnce(sdk))
        return new Promise<T>(() => {});
      if (!res.ok) {
        throw new Error(
          data.error === "already_contacted" && data.contactedBy
            ? `already_contacted:${data.contactedBy}`
            : (data.error ?? String(res.status)),
        );
      }
      return data;
    },
    [],
  );

  const markContacted = useCallback(
    async (contactedBy: string, note: string) => {
      if (!liff || !selectedId) return;
      const data = await api<DetailResponse & { notified: boolean }>(liff, "", {
        id: selectedId,
        contactedBy,
        note: note.trim() || undefined,
      });
      setDetail(data.inquiry);
      setSalesPickers(data.salesPickers);
      setItems(
        (prev) =>
          prev?.map((item) =>
            item.id === selectedId ? { ...item, contactedBy } : item,
          ) ?? null,
      );
    },
    [api, liff, selectedId],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (!LIFF_ID) throw new Error("ยังไม่ได้ตั้งค่า LIFF ID");
        const sdk = await loadLiff();
        await sdk.init({ liffId: LIFF_ID });
        if (!sdk.isLoggedIn()) {
          sdk.login({ redirectUri: window.location.href });
          return;
        }
        if (cancelled) return;
        setLiff(sdk);
        const initialId = new URLSearchParams(window.location.search).get("id");
        if (initialId) setSelectedId(initialId);
        const { inquiries } = await api<{
          inquiries: PartnerInquiryListItem[];
        }>(sdk);
        if (cancelled) return;
        setItems(inquiries);
        setState({ kind: "ready" });
      } catch (err) {
        if (cancelled) return;
        const code = err instanceof Error ? err.message : "";
        setState({
          kind: "error",
          message: code.startsWith("ยัง") ? code : errorMessage(code),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  useEffect(() => {
    if (!liff || !selectedId) return;
    let cancelled = false;
    setDetail(null);
    setDetailError(null);
    api<DetailResponse>(liff, `?id=${encodeURIComponent(selectedId)}`)
      .then(({ inquiry, salesPickers: pickers }) => {
        if (cancelled) return;
        setDetail(inquiry);
        setSalesPickers(pickers);
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(errorMessage(err instanceof Error ? err.message : ""));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [api, liff, selectedId]);

  const pendingCount = useMemo(
    () => (items ?? []).filter((item) => !item.contactedBy).length,
    [items],
  );

  const visibleItems = useMemo(
    () =>
      (items ?? []).filter(
        (item) => filter === "all" || item.inquiryType === filter,
      ),
    [items, filter],
  );

  function openDetail(id: string) {
    setSelectedId(id);
    window.history.replaceState(null, "", `?id=${encodeURIComponent(id)}`);
    window.scrollTo(0, 0);
  }

  function backToList() {
    setSelectedId(null);
    window.history.replaceState(null, "", window.location.pathname);
    if (liff) {
      api<{ inquiries: PartnerInquiryListItem[] }>(liff)
        .then(({ inquiries }) => setItems(inquiries))
        .catch(() => {});
    }
  }

  if (state.kind === "loading") {
    return (
      <Shell>
        <div className="space-y-3" aria-busy="true" aria-label="กำลังโหลด">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="flex animate-pulse items-center gap-3 rounded-2xl border bg-background p-4"
            >
              <span className="size-11 rounded-full bg-muted" />
              <span className="flex-1 space-y-2">
                <span className="block h-4 w-2/3 rounded bg-muted" />
                <span className="block h-3 w-1/2 rounded bg-muted" />
              </span>
            </div>
          ))}
        </div>
      </Shell>
    );
  }

  if (state.kind === "error") {
    return (
      <Shell>
        <p className="flex min-h-[60vh] items-center justify-center px-6 text-center text-muted-foreground">
          {state.message}
        </p>
      </Shell>
    );
  }

  if (selectedId) {
    return (
      <Shell>
        <button
          type="button"
          onClick={backToList}
          className="mb-3 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 text-sm font-medium text-primary"
        >
          <ChevronLeft className="size-5" aria-hidden />
          รายการใบสมัคร
        </button>
        {detailError ? (
          <p className="py-16 text-center text-muted-foreground">
            {detailError}
          </p>
        ) : detail ? (
          <InquiryDetail
            inquiry={detail}
            salesPickers={salesPickers}
            onContacted={markContacted}
          />
        ) : (
          <div className="flex justify-center py-16 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" aria-label="กำลังโหลด" />
          </div>
        )}
      </Shell>
    );
  }

  return (
    <Shell>
      <header className="rounded-3xl bg-primary p-5 text-primary-foreground shadow-sm">
        <p className="text-xs font-medium tracking-wide opacity-80">WP ALL</p>
        <h1 className="mt-1 text-xl font-semibold">ใบสมัครจากเว็บไซต์</h1>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/15 px-4 py-3">
            <p className="text-2xl font-bold">{pendingCount}</p>
            <p className="text-xs opacity-90">รอติดต่อ</p>
          </div>
          <div className="rounded-2xl bg-white/15 px-4 py-3">
            <p className="text-2xl font-bold">
              {(items?.length ?? 0) - pendingCount}
            </p>
            <p className="text-xs opacity-90">ติดต่อแล้ว</p>
          </div>
        </div>
      </header>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setFilter(option.id)}
            className={cn(
              "min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors",
              filter === option.id
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background text-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {visibleItems.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          {items?.length ? "ไม่มีใบสมัครในหมวดนี้" : "ยังไม่มีใบสมัคร"}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visibleItems.map((item) => {
            const Icon = TYPE_ICONS[item.inquiryType];
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => openDetail(item.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl border border-l-4 bg-background p-4 text-left shadow-sm transition-colors active:bg-muted",
                    item.contactedBy
                      ? "border-l-green-500"
                      : "border-l-orange-400",
                  )}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">
                      {item.companyName || item.contactName}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {item.companyName ? `${item.contactName} · ` : ""}
                      {item.phone ?? "-"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {TYPE_LABELS[item.inquiryType]} ·{" "}
                      {formatDateTime(item.createdAt)}
                    </span>
                    <ContactBadge contactedBy={item.contactedBy} />
                  </span>
                  <ChevronRight
                    className="size-5 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto min-h-screen max-w-xl bg-muted/30 px-4 pt-5 pb-10">
      {children}
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-background p-4 shadow-sm">
      <h2 className="mb-3 border-b pb-2 text-sm font-semibold text-foreground">
        {title}
      </h2>
      <dl className="space-y-3">{children}</dl>
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words text-foreground">{value}</dd>
    </div>
  );
}

function detailText(
  details: Record<string, unknown>,
  key: string,
): string | null {
  const value = details[key];
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number") return String(value);
  return null;
}

/** Labels already shown in the contact section, so the form summary does not repeat them. */
const CONTACT_SUMMARY_LABELS = new Set([
  "เรื่อง",
  "บริษัท",
  "ผู้ติดต่อ",
  "ตำแหน่ง",
  "โทร",
  "อีเมล",
  "LINE",
  "เลขนิติบุคคล/บัตร",
]);

/**
 * Turns the form's "label: value" summary into rows. Reading the summary instead of
 * fixed fields keeps this page complete when questions are added to the form.
 */
function summaryRows(
  summary: string | null,
): Array<{ label: string; value: string }> {
  if (!summary) return [];
  const rows: Array<{ label: string; value: string }> = [];
  for (const line of summary.split("\n")) {
    const text = line.trim();
    if (text === "รายละเอียด:") break;
    const match = /^([^:]{1,40}):\s*(.+)$/.exec(text);
    if (!match) continue;
    const label = match[1].trim();
    if (!CONTACT_SUMMARY_LABELS.has(label)) {
      rows.push({ label, value: match[2].trim() });
    }
  }
  return rows;
}

function ContactBadge({ contactedBy }: { contactedBy: string | null }) {
  return (
    <span
      className={cn(
        "mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold",
        contactedBy
          ? "bg-green-50 text-green-700"
          : "bg-orange-50 text-orange-700",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          contactedBy ? "bg-green-600" : "bg-orange-500",
        )}
      />
      {contactedBy ? `${contactedBy} ติดต่อแล้ว` : "รอติดต่อ"}
    </span>
  );
}

function contactErrorMessage(code: string): string {
  if (code.startsWith("already_contacted:")) {
    return `${code.split(":")[1]} ติดต่อใบสมัครนี้ไปแล้ว`;
  }
  if (code === "already_contacted") return "มีคนติดต่อใบสมัครนี้ไปแล้ว";
  if (code === "bad_request") return "เลือกผู้รับผิดชอบก่อนกดบันทึก";
  return errorMessage(code);
}

function ContactPanel({
  inquiry,
  salesPickers,
  onContacted,
}: {
  inquiry: PartnerInquiryDetail;
  salesPickers: string[];
  onContacted: (contactedBy: string, note: string) => Promise<void>;
}) {
  const [picked, setPicked] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (inquiry.contactedBy) {
    return (
      <section className="rounded-2xl border-2 border-green-300 bg-green-50 p-4">
        <p className="flex items-center gap-2 text-base font-semibold text-green-800">
          <CheckCircle2 className="size-6" aria-hidden />
          {inquiry.contactedBy} ติดต่อแล้ว
        </p>
        {inquiry.contactedAt ? (
          <p className="mt-1 text-sm text-green-800/80">
            {formatDateTime(inquiry.contactedAt)}
          </p>
        ) : null}
        {inquiry.contactNote ? (
          <p className="mt-2 text-sm whitespace-pre-wrap text-green-900">
            {inquiry.contactNote}
          </p>
        ) : null}
      </section>
    );
  }

  if (salesPickers.length === 0) {
    return (
      <section className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800">
        ยังไม่ได้ตั้งรายชื่อผู้รับผิดชอบ แจ้งผู้ดูแลระบบให้เพิ่มรายชื่อเซล
      </section>
    );
  }

  async function submit() {
    if (!picked || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onContacted(picked, note);
    } catch (err) {
      setError(contactErrorMessage(err instanceof Error ? err.message : ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border-2 border-orange-300 bg-background p-4 shadow-sm">
      <h2 className="text-base font-semibold text-foreground">
        บันทึกการติดต่อ
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        กดแล้วระบบจะแจ้งในกลุ่มฝ่ายขายว่าใครรับผิดชอบใบนี้
      </p>
      <fieldset className="mt-3" disabled={busy}>
        <legend className="text-sm text-muted-foreground">ผู้รับผิดชอบ</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {salesPickers.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={picked === name}
              onClick={() => setPicked(name)}
              className={cn(
                "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors",
                picked === name
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-foreground active:bg-muted",
              )}
            >
              {name}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="mt-3 block text-sm">
        <span className="text-muted-foreground">โน้ต (ไม่บังคับ)</span>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
          rows={2}
          disabled={busy}
          placeholder="เช่น ส่งแคตตาล็อกแล้ว นัดคุยวันพุธ"
          className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
        />
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={submit}
        disabled={!picked || busy}
        className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <CheckCircle2 className="size-4" aria-hidden />
        )}
        {busy ? "กำลังบันทึก…" : picked ? `${picked} ติดต่อแล้ว` : "ติดต่อแล้ว"}
      </button>
    </section>
  );
}

function InquiryDetail({
  inquiry,
  salesPickers,
  onContacted,
}: {
  inquiry: PartnerInquiryDetail;
  salesPickers: string[];
  onContacted: (contactedBy: string, note: string) => Promise<void>;
}) {
  const { details } = inquiry;
  const answers = summaryRows(detailText(details, "summary"));
  const isVisit = inquiry.inquiryType === "factory-visit";
  const phoneHref = inquiry.phone?.replace(/[^\d+]/g, "");

  return (
    <div className="space-y-4">
      <header className="rounded-3xl bg-primary p-5 text-primary-foreground shadow-sm">
        <p className="text-xs font-medium opacity-80">
          {TYPE_LABELS[inquiry.inquiryType]}
        </p>
        <h1 className="mt-1 text-xl leading-snug font-semibold">
          {inquiry.companyName || inquiry.contactName}
        </h1>
        <p className="mt-1 text-sm opacity-90">
          ส่งเมื่อ {formatDateTime(inquiry.createdAt)}
        </p>
        {phoneHref ? (
          <a
            href={`tel:${phoneHref}`}
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-primary"
          >
            <Phone className="size-4" aria-hidden />
            โทรหาลูกค้า {inquiry.phone}
          </a>
        ) : null}
      </header>

      <ContactPanel
        key={inquiry.id}
        inquiry={inquiry}
        salesPickers={salesPickers}
        onContacted={onContacted}
      />

      <Section title="ข้อมูลผู้ติดต่อ">
        <Row label="ผู้ติดต่อ" value={inquiry.contactName} />
        <Row label="บริษัท" value={inquiry.companyName} />
        <Row label="ตำแหน่ง" value={inquiry.jobTitle} />
        <Row
          label="เบอร์โทร"
          value={
            inquiry.phone && phoneHref ? (
              <a href={`tel:${phoneHref}`} className="text-primary underline">
                {inquiry.phone}
              </a>
            ) : null
          }
        />
        <Row
          label="อีเมล"
          value={
            inquiry.email ? (
              <a
                href={`mailto:${inquiry.email}`}
                className="text-primary underline"
              >
                {inquiry.email}
              </a>
            ) : null
          }
        />
        <Row label="LINE" value={inquiry.lineId} />
        <Row label="เลขผู้เสียภาษี" value={detailText(details, "taxId")} />
      </Section>

      {answers.length > 0 ? (
        <Section title={isVisit ? "รายละเอียดการนัด" : "ข้อมูลใบสมัคร"}>
          {answers.map((answer, index) => (
            <Row
              key={`${answer.label}-${index}`}
              label={answer.label}
              value={answer.value}
            />
          ))}
        </Section>
      ) : null}

      <section className="rounded-2xl border bg-background p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
          รายละเอียด
        </h2>
        <p className="text-sm whitespace-pre-wrap text-foreground">
          {inquiry.note || "ไม่ได้กรอกรายละเอียด"}
        </p>
      </section>

      <section className="rounded-2xl border bg-background p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
          <Paperclip className="size-4" aria-hidden />
          ไฟล์แนบ
        </h2>
        {inquiry.files.length === 0 ? (
          <p className="text-sm text-muted-foreground">ไม่มีไฟล์แนบ</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {inquiry.files.map((file) => {
              const isImage =
                file.mimeType?.startsWith("image/") ||
                /\.(jpe?g|png|webp|gif)$/i.test(file.name);
              return (
                <li key={file.url}>
                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-xl border"
                  >
                    {isImage ? (
                      <img
                        src={file.url}
                        alt={file.name}
                        className="aspect-square w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="flex aspect-square w-full items-center justify-center bg-muted">
                        <FileText
                          className="size-8 text-muted-foreground"
                          aria-hidden
                        />
                      </span>
                    )}
                    <span className="block truncate px-2 py-2 text-xs text-foreground">
                      {file.name}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
