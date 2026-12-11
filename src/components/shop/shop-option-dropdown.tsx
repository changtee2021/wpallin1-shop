import { ChevronDown, Lock, LockOpen } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { ProductOptionChoiceDto, ProductOptionGroupDto } from "@/types/api/products";

function isRollerCoverList(group: ProductOptionGroupDto): boolean {
  return (
    group.groupKey === "valance_type" &&
    group.choices.some((choice) => choice.key === "wall_bracket")
  );
}

/** Tiny side view of each roller cover, so the name is not the only clue. */
function RollerCoverMark({ code }: { code: string }) {
  const cloth = (
    <>
      <rect x="8" y="15.5" width="16" height="11" fill="#e7e5e4" />
      <rect x="7" y="26" width="18" height="2.2" rx="0.4" fill="#a8a29e" />
    </>
  );
  let top: ReactNode = null;
  if (code === "none" || code === "open" || code === "rail") {
    top = (
      <rect x="6" y="4" width="20" height="8" rx="4" fill="#f5f5f4" stroke="#44403c" strokeWidth="1.3" />
    );
  } else if (code === "smooth") {
    top = (
      <path
        d="M9 4.2h14a5 5 0 0 1 5 5v2.4H4V9.2a5 5 0 0 1 5-5z"
        fill="#f5f5f4"
        stroke="#44403c"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    );
  } else if (code === "square") {
    top = <rect x="4" y="3" width="24" height="11" fill="#f5f5f4" stroke="#44403c" strokeWidth="1.4" />;
  } else if (code === "fabric_insert") {
    top = (
      <>
        <rect x="4" y="3" width="24" height="11" rx="1" fill="#f5f5f4" stroke="#44403c" strokeWidth="1.4" />
        <rect x="7" y="5.2" width="18" height="6.6" fill="#efe8df" />
        <rect x="7" y="5.2" width="18" height="2.2" fill="#c4b5a0" />
        <rect x="7" y="9.6" width="18" height="2.2" fill="#c4b5a0" />
      </>
    );
  } else if (code === "wall_bracket") {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-black/10 bg-white" aria-hidden>
        <svg viewBox="0 0 32 32" className="h-[26px] w-[26px]">
          <line x1="2" y1="3.5" x2="30" y2="3.5" stroke="#d6d3d1" strokeWidth="1.4" />
          <path d="M6 3.5v5.5h5" fill="none" stroke="#44403c" strokeWidth="1.6" strokeLinejoin="miter" />
          <path d="M26 3.5v5.5h-5" fill="none" stroke="#44403c" strokeWidth="1.6" strokeLinejoin="miter" />
          <line x1="11" y1="9" x2="11" y2="27.5" stroke="#a8a29e" strokeWidth="0.9" />
          <line x1="21" y1="9" x2="21" y2="27.5" stroke="#a8a29e" strokeWidth="0.9" />
          <rect x="12.2" y="15" width="7.6" height="11" fill="#e7e5e4" />
          <rect x="11.4" y="25.6" width="9.2" height="2" rx="0.3" fill="#a8a29e" />
        </svg>
      </span>
    );
  } else {
    return null;
  }

  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-black/10 bg-white" aria-hidden>
      <svg viewBox="0 0 32 32" className="h-[26px] w-[26px]">
        {top}
        {cloth}
      </svg>
    </span>
  );
}

function OptionSwatch({ choice }: { choice: ProductOptionChoiceDto }) {
  if (choice.imageUrl) {
    return (
      <span className="h-8 w-8 shrink-0 overflow-hidden rounded-md border border-black/10 shadow-inner">
        <img src={choice.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
      </span>
    );
  }
  return <span className="h-8 w-8 shrink-0 rounded-md bg-[var(--muted)]" aria-hidden />;
}

function fabricNumber(optionCode: string): string | null {
  const match = optionCode.toUpperCase().match(/RB(\d{3,})/);
  return match?.[1] ?? null;
}

function isClothAttribute(groupKey: string): boolean {
  return groupKey === "fabric_color" || groupKey === "fabric_color_back" || groupKey === "vane_color";
}

function optionLabel(choice: ProductOptionChoiceDto, groupKey: string): string {
  const number = isClothAttribute(groupKey) ? fabricNumber(choice.key) : null;
  const label = number && !choice.label.includes(number) ? `${choice.label} ${number}` : choice.label;
  return choice.priceDelta > 0
    ? `${label} (+${choice.priceDelta.toLocaleString("th-TH")}฿)`
    : label;
}

function matchesQuery(choice: ProductOptionChoiceDto, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return `${choice.label} ${choice.key}`.toLowerCase().includes(q);
}

function placeholder(groupKey: string): string {
  if (isClothAttribute(groupKey)) return "พิมพ์ชื่อผ้า";
  if (
    groupKey === "hardware_color" ||
    groupKey === "chain_finish" ||
    groupKey === "chain_weight" ||
    groupKey === "valance_type" ||
    groupKey === "remote_channel"
  ) {
    return "เลือก";
  }
  return "พิมพ์ที่นี่ เช่น W01";
}

function showOptionCode(choice: ProductOptionChoiceDto): boolean {
  const code = choice.key.trim();
  if (!code) return false;
  return !choice.label.toLowerCase().includes(code.toLowerCase());
}

export function ShopOptionDropdown({
  group,
  value,
  onChange,
  smartMatchLocked,
  smartMatchEnabled,
  onToggleSmartMatchLock,
}: {
  group: ProductOptionGroupDto;
  value: string;
  onChange: (key: string) => void;
  smartMatchLocked?: boolean;
  smartMatchEnabled?: boolean;
  onToggleSmartMatchLock?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const fieldId = `shop-dd-${group.groupKey}`;

  const isLockedMenu = Boolean(smartMatchLocked && smartMatchEnabled && onToggleSmartMatchLock);
  const rollerCovers = isRollerCoverList(group);
  const mark = (choice: ProductOptionChoiceDto) =>
    rollerCovers ? <RollerCoverMark code={choice.key} /> : <OptionSwatch choice={choice} />;
  const selected = group.choices.find((choice) => choice.key === value);
  const committedLabel = selected ? optionLabel(selected, group.groupKey) : "";
  const closedLabel =
    group.groupKey === "ladder_color" && selected?.key ? selected.key : committedLabel;
  const visible = isLockedMenu ? [] : group.choices.filter((choice) => matchesQuery(choice, draft ?? ""));

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
      setDraft(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-opt-${highlight}`)?.scrollIntoView({ block: "nearest" });
  }, [highlight, listId, open]);

  const pick = (key: string) => {
    onChange(key);
    setDraft(null);
    setOpen(false);
  };

  const openAtSelection = () => {
    const index = group.choices.findIndex((choice) => choice.key === value);
    setHighlight(index >= 0 ? index : 0);
    setOpen(true);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="min-w-0 text-sm font-semibold" htmlFor={fieldId}>
          {group.groupLabel}
          {group.required ? <span className="text-red-500"> *</span> : null}
        </label>
        {smartMatchEnabled && onToggleSmartMatchLock ? (
          <button
            type="button"
            onClick={onToggleSmartMatchLock}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
              smartMatchLocked
                ? "bg-blue-50 text-blue-700"
                : "bg-[var(--muted)] text-[var(--muted-foreground)]",
            )}
            title={smartMatchLocked ? "Smart Match เปิด — ปลดล็อกเพื่อ Mix & Match" : "Mix & Match เอง"}
          >
            {smartMatchLocked ? <Lock className="h-3 w-3" aria-hidden /> : <LockOpen className="h-3 w-3" aria-hidden />}
            {smartMatchLocked ? "Smart Match" : "Mix & Match"}
          </button>
        ) : null}
      </div>

      <div ref={rootRef} className="relative min-w-0">
        <div
          className={cn(
            "flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2.5",
            open && "ring-2 ring-[var(--primary)]/30",
          )}
        >
          {selected ? mark(selected) : <span className="h-8 w-8 shrink-0 rounded-md bg-[var(--muted)]" aria-hidden />}
          <input
            ref={inputRef}
            id={fieldId}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={open ? `${listId}-opt-${highlight}` : undefined}
            aria-label={group.groupLabel}
            readOnly={isLockedMenu}
            value={draft ?? closedLabel}
            title={committedLabel || undefined}
            placeholder={placeholder(group.groupKey)}
            onFocus={() => {
              if (isLockedMenu) {
                setOpen(true);
                return;
              }
              openAtSelection();
              if (draft === null) setDraft("");
            }}
            onChange={(event) => {
              if (isLockedMenu) return;
              setDraft(event.target.value);
              setHighlight(0);
              setOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.key === "Process") return;
              if (event.key === "ArrowDown") {
                event.preventDefault();
                if (!open) {
                  openAtSelection();
                  return;
                }
                setHighlight((index) => Math.min(index + 1, Math.max(visible.length - 1, 0)));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (!open) {
                  openAtSelection();
                  return;
                }
                setHighlight((index) => Math.max(index - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                const choice = visible[highlight];
                if (choice) pick(choice.key);
              } else if (event.key === "Escape") {
                event.preventDefault();
                setOpen(false);
                setDraft(null);
              }
            }}
            className="min-h-11 min-w-0 flex-1 cursor-text bg-transparent py-2 text-sm outline-none placeholder:text-[var(--muted-foreground)]"
          />
          <button
            type="button"
            aria-label={open ? "ปิดรายการ" : "เปิดรายการ"}
            onMouseDown={(event) => {
              event.preventDefault();
              if (open) {
                setOpen(false);
                setDraft(null);
                return;
              }
              if (!isLockedMenu) {
                const index = group.choices.findIndex((choice) => choice.key === value);
                setHighlight(index >= 0 ? index : 0);
              }
              setOpen(true);
              inputRef.current?.focus();
            }}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-[var(--muted-foreground)]"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
          </button>
        </div>

        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-labelledby={fieldId}
            className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] py-1 shadow-lg"
          >
            {isLockedMenu ? (
              <li role="presentation">
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onToggleSmartMatchLock?.()}
                  className="flex min-h-11 w-full items-center gap-2.5 px-2.5 py-2.5 text-left text-sm font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--muted)]/60"
                >
                  <LockOpen className="h-4 w-4 shrink-0" aria-hidden />
                  เลือกด้วยตัวเอง
                </button>
              </li>
            ) : visible.length === 0 ? (
              <li className="px-3 py-3 text-sm text-[var(--muted-foreground)]">ไม่พบตัวเลือก</li>
            ) : (
              visible.map((choice, index) => {
                const active = value === choice.key;
                const label = choice.label;
                const clothNumber = isClothAttribute(group.groupKey) ? fabricNumber(choice.key) : null;
                const surcharge =
                  choice.priceDelta > 0 ? ` (+${choice.priceDelta.toLocaleString("th-TH")}฿)` : "";
                const hideCode =
                  isClothAttribute(group.groupKey) ||
                  group.groupKey === "hardware_color" ||
                  group.groupKey === "chain_finish" ||
                  group.groupKey === "chain_weight" ||
                  group.groupKey === "valance_type" ||
                  group.groupKey === "remote_channel";
                const code = hideCode || !showOptionCode(choice) ? "" : choice.key;
                return (
                  <li key={choice.key} role="presentation">
                    <button
                      type="button"
                      id={`${listId}-opt-${index}`}
                      role="option"
                      aria-selected={active}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setHighlight(index)}
                      onClick={() => pick(choice.key)}
                      className={cn(
                        "flex min-h-11 w-full items-center gap-2.5 px-2.5 py-2 text-left text-sm transition-colors",
                        index === highlight ? "bg-blue-50 text-blue-900" : "hover:bg-[var(--muted)]/60",
                        active && index !== highlight && "font-semibold",
                      )}
                    >
                      {mark(choice)}
                      <span className="min-w-0 flex-1 leading-snug">
                        {label}
                        {clothNumber ? (
                          <span
                            className={cn(
                              "ml-1.5 font-mono text-xs",
                              index === highlight ? "text-blue-900/70" : "text-[var(--muted-foreground)]",
                            )}
                          >
                            {clothNumber}
                          </span>
                        ) : null}
                        {surcharge ? <span className="text-[var(--muted-foreground)]">{surcharge}</span> : null}
                      </span>
                      {code ? (
                        <span className="shrink-0 font-mono text-xs text-[var(--muted-foreground)]">{code}</span>
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
