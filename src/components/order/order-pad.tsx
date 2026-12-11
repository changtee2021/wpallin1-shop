import { useNavigate } from "@tanstack/react-router";
import {
  ClipboardPaste,
  Download,
  Minus,
  Plus,
  Search,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { OrderShortcutsPanel } from "@/components/order/order-shortcuts-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useT } from "@/i18n";
import {
  fetchFrequentOrderSkus,
  fetchOrderDetail,
  fetchOrderItems,
  quickOrderBySku,
  resolveProductsBySkus,
  searchOrderProducts,
} from "@/lib/api.functions";
import { getOrCreateCartSessionId } from "@/lib/cart-session";
import { serializeItemIds, summaryItemIds } from "@/lib/cart-selection";
import { formatPrice } from "@/lib/format";
import {
  clearOrderPadDraft,
  loadOrderPadDraft,
  orderPadDraftKey,
  saveOrderPadDraft,
} from "@/lib/order-pad-draft";
import {
  downloadOrderExcelTemplate,
  parseOrderExcelFile,
} from "@/lib/order-excel";
import {
  formatOrderLinesText,
  parseOrderLinesText,
  type OrderLineInput,
} from "@/lib/order-share";
import { useAuthServerFnOptions } from "@/lib/server-fn-auth";
import { cn } from "@/lib/utils";
import type { OrderSummaryDto } from "@/types/api/orders";

export type OrderPadLine = {
  key: string;
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
  moq: number;
  stock: number;
  imageUrl: string | null;
};

type ProductLookup = {
  id: string;
  sku: string;
  name: string;
  price: number;
  moq: number;
  stock: number;
  imageUrl: string | null;
};

type FrequentSku = {
  sku: string;
  productName: string;
  lastQty: number;
  orderCount: number;
  imageUrl: string | null;
};

type OrderPadProps = {
  initialLines?: OrderLineInput[];
  recentOrders?: OrderSummaryDto[];
  ordersLoading?: boolean;
};

function parseInlineQuery(
  raw: string,
): { sku: string; qty: number } | { sku: string; qty?: undefined } {
  const trimmed = raw.trim();
  const withQty = trimmed.match(/^(\S+)\s*[,:|]\s*(\d+)\s*$/);
  if (withQty) {
    return { sku: withQty[1], qty: Math.max(1, Number(withQty[2]) || 1) };
  }
  const xQty = trimmed.match(/^(\S+)\s+x\s*(\d+)\s*$/i);
  if (xQty) {
    return { sku: xQty[1], qty: Math.max(1, Number(xQty[2]) || 1) };
  }
  return { sku: trimmed };
}

function productToLine(product: ProductLookup, qty: number): OrderPadLine {
  return {
    key: product.id,
    productId: product.id,
    sku: product.sku,
    name: product.name,
    qty: Math.max(qty, product.moq),
    unitPrice: product.price,
    moq: product.moq,
    stock: product.stock,
    imageUrl: product.imageUrl,
  };
}

function mergeLine(
  prev: OrderPadLine[],
  product: ProductLookup,
  qty: number,
): OrderPadLine[] {
  const existing = prev.find((l) => l.productId === product.id);
  if (existing) {
    return prev.map((l) =>
      l.productId === product.id
        ? {
            ...l,
            qty: l.qty + Math.max(qty, product.moq),
            unitPrice: product.price,
            stock: product.stock,
          }
        : l,
    );
  }
  return [...prev, productToLine(product, qty)];
}

function lineWarning(line: OrderPadLine): string | null {
  if (line.stock > 0 && line.qty > line.stock) {
    return `สต็อกเหลือ ${line.stock}`;
  }
  if (line.qty < line.moq) {
    return `ขั้นต่ำ ${line.moq}`;
  }
  return null;
}

export function OrderPad({
  initialLines,
  recentOrders = [],
  ordersLoading = false,
}: OrderPadProps) {
  const { t } = useT();
  const { session } = useAuth();
  const { refresh } = useCart();
  const navigate = useNavigate();
  const authOpts = useAuthServerFnOptions(session);
  const draftKey = orderPadDraftKey(session?.user?.id);

  const [lines, setLines] = useState<OrderPadLine[]>([]);
  const [query, setQuery] = useState("");
  const [qtyInput, setQtyInput] = useState("1");
  const [suggestions, setSuggestions] = useState<ProductLookup[]>([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveProgress, setResolveProgress] = useState<string | null>(null);
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState("");
  const [orderMode, setOrderMode] = useState<"quick" | "paste">("quick");
  const [frequentSkus, setFrequentSkus] = useState<FrequentSku[]>([]);
  const [frequentLoading, setFrequentLoading] = useState(false);
  const [pasteResolve, setPasteResolve] = useState<Map<string, boolean>>(
    new Map(),
  );
  const [pasteError, setPasteError] = useState<string | null>(null);
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const loadedInitial = useRef(false);
  const restoredDraft = useRef(false);

  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);
  const pastePreview = useMemo(
    () => parseOrderLinesText(pasteText),
    [pasteText],
  );

  const pasteStats = useMemo(() => {
    if (!pastePreview.length || pasteResolve.size === 0) return null;
    let found = 0;
    let missing = 0;
    for (const line of pastePreview) {
      const ok = pasteResolve.get(line.sku);
      if (ok) found++;
      else if (ok === false) missing++;
    }
    return { found, missing, pending: pastePreview.length - found - missing };
  }, [pastePreview, pasteResolve]);

  const focusSearch = useCallback(() => {
    requestAnimationFrame(() => searchInputRef.current?.focus());
  }, []);

  const addProduct = useCallback(
    (product: ProductLookup, qty = 1) => {
      setLines((prev) => mergeLine(prev, product, qty));
      setQuery("");
      setQtyInput("1");
      setSuggestions([]);
      focusSearch();
    },
    [focusSearch],
  );

  const resolveAndAddLines = useCallback(
    async (
      inputs: OrderLineInput[],
      options?: { replace?: boolean; silent?: boolean },
    ) => {
      if (!inputs.length) return { added: 0, failed: [] as string[] };
      setResolving(true);
      setResolveProgress(`0/${inputs.length}`);
      try {
        const { results } = await resolveProductsBySkus({
          data: { lines: inputs },
          ...authOpts,
        });
        const failed = results
          .filter((row) => !row.product)
          .map((row) => row.sku);
        const added = results.length - failed.length;

        setLines((prev) => {
          let next = options?.replace ? [] : [...prev];
          for (const row of results) {
            if (!row.product) continue;
            next = mergeLine(next, row.product, row.qty);
          }
          return next;
        });

        setResolveProgress(null);
        if (!options?.silent) {
          if (added && failed.length) {
            toast.warning(`เพิ่ม ${added} รายการ · ไม่พบ ${failed.length} SKU`);
          } else if (added) {
            toast.success(`เพิ่ม ${added} รายการ`);
            setPasteError(null);
          } else if (failed.length) {
            const message = `ไม่พบ SKU: ${failed.slice(0, 3).join(", ")}`;
            setPasteError(message);
            toast.error(message);
          }
        }
        return { added, failed };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "ค้นหา SKU ไม่สำเร็จ";
        setPasteError(message);
        if (!options?.silent) toast.error(message);
        return { added: 0, failed: inputs.map((line) => line.sku) };
      } finally {
        setResolving(false);
        setResolveProgress(null);
      }
    },
    [authOpts],
  );

  useEffect(() => {
    if (loadedInitial.current || !initialLines?.length) return;
    loadedInitial.current = true;
    void resolveAndAddLines(initialLines, { silent: true });
  }, [initialLines, resolveAndAddLines]);

  useEffect(() => {
    if (
      loadedInitial.current ||
      restoredDraft.current ||
      initialLines?.length
    ) {
      return;
    }
    const draft = loadOrderPadDraft(draftKey);
    if (draft?.length) {
      restoredDraft.current = true;
      setLines(draft);
      toast.info(t("order.draftRestored"), { duration: 3000 });
    }
  }, [draftKey, initialLines?.length, t]);

  useEffect(() => {
    if (!lines.length && !restoredDraft.current) return;
    saveOrderPadDraft(draftKey, lines);
  }, [draftKey, lines]);

  useEffect(() => {
    if (!session?.access_token) {
      setFrequentSkus([]);
      setFrequentLoading(false);
      return;
    }
    let cancelled = false;
    setFrequentLoading(true);
    void fetchFrequentOrderSkus({ data: { limit: 8 }, ...authOpts })
      .then((data) => {
        if (!cancelled) setFrequentSkus(data);
      })
      .catch(() => {
        if (!cancelled) setFrequentSkus([]);
      })
      .finally(() => {
        if (!cancelled) setFrequentLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authOpts, session?.access_token]);

  useEffect(() => {
    if (!pastePreview.length) {
      setPasteResolve(new Map());
      setPasteError(null);
      return;
    }
    const timer = setTimeout(() => {
      setPasteError(null);
      void resolveProductsBySkus({
        data: { lines: pastePreview },
        ...authOpts,
      })
        .then(({ results }) => {
          const map = new Map<string, boolean>();
          for (const row of results) {
            map.set(row.sku, row.product !== null);
          }
          setPasteResolve(map);
          setPasteError(null);
        })
        .catch((error: unknown) => {
          setPasteResolve(new Map());
          setPasteError(
            error instanceof Error ? error.message : "ค้นหา SKU ไม่สำเร็จ",
          );
        });
    }, 350);
    return () => clearTimeout(timer);
  }, [pastePreview, authOpts]);

  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setSuggestions([]);
      return;
    }
    if (searchRef.current) clearTimeout(searchRef.current);
    searchRef.current = setTimeout(() => {
      setSearching(true);
      void searchOrderProducts({ data: { q: query.trim() }, ...authOpts })
        .then(setSuggestions)
        .catch(() => setSuggestions([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => {
      if (searchRef.current) clearTimeout(searchRef.current);
    };
  }, [query, authOpts]);

  async function addFromSearch() {
    const parsed = parseInlineQuery(query);
    const sku = parsed.sku;
    if (!sku) return;

    const qty = parsed.qty ?? Math.max(1, Number.parseInt(qtyInput, 10) || 1);

    if (!parsed.qty && query.includes(",") === false) {
      const exact = suggestions.find(
        (s) => s.sku.toLowerCase() === sku.toLowerCase(),
      );
      if (exact) {
        addProduct(exact, qty);
        return;
      }
      if (suggestions.length === 1) {
        addProduct(suggestions[0], qty);
        return;
      }
    }

    setSubmitting(true);
    try {
      const { added, failed } = await resolveAndAddLines([{ sku, qty }], {
        silent: true,
      });
      if (!added) {
        toast.error(
          failed.length ? `ไม่พบ SKU: ${failed.slice(0, 3).join(", ")}` : "ไม่พบสินค้า",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    await addFromSearch();
  }

  async function handlePasteSubmit() {
    const parsed = parseOrderLinesText(pasteText);
    if (!parsed.length) {
      toast.error("ไม่พบรายการ SKU");
      return;
    }
    const { added } = await resolveAndAddLines(parsed);
    if (added) {
      setPasteText("");
      focusSearch();
    }
  }

  async function handleDownloadExcelTemplate() {
    try {
      toast.message(t("order.excelPreparing"));
      await downloadOrderExcelTemplate();
    } catch {
      toast.error(t("order.excelInvalid"));
    }
  }

  async function handleExcelUpload(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = await parseOrderExcelFile(file);
      if (!parsed.length) {
        toast.error(t("order.excelEmpty"));
        return;
      }
      setPasteText(formatOrderLinesText(parsed));
      toast.success(
        t("order.pastePreview").replace("{count}", String(parsed.length)),
      );
    } catch {
      toast.error(t("order.excelInvalid"));
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = "";
    }
  }

  function setLineQty(productId: string, nextQty: number) {
    setLines((prev) =>
      prev
        .map((l) => {
          if (l.productId !== productId) return l;
          const qty = Math.max(l.moq, nextQty);
          return { ...l, qty };
        })
        .filter((l) => l.qty > 0),
    );
  }

  function updateQty(productId: string, delta: number) {
    setLines((prev) =>
      prev
        .map((l) => {
          if (l.productId !== productId) return l;
          const next = Math.max(l.moq, l.qty + delta);
          return { ...l, qty: next };
        })
        .filter((l) => l.qty > 0),
    );
  }

  function removeLine(productId: string) {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  }

  function clearAllLines() {
    setLines([]);
    clearOrderPadDraft(draftKey);
  }

  async function handleConfirm() {
    if (!lines.length) {
      toast.error("ยังไม่มีรายการสั่ง");
      return;
    }
    const warnings = lines.map(lineWarning).filter(Boolean);
    if (warnings.length) {
      toast.warning("มีรายการที่สต็อกไม่พอหรือต่ำกว่า MOQ — ตรวจสอบก่อนยืนยัน");
    }
    setSubmitting(true);
    try {
      const result = await quickOrderBySku({
        data: {
          sessionId: getOrCreateCartSessionId(),
          lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })),
        },
        ...authOpts,
      });
      const failed = result.results.filter((r) => !r.ok);
      if (failed.length) {
        toast.error(failed.map((f) => `${f.sku}: ${f.message}`).join("\n"));
        return;
      }
      clearOrderPadDraft(draftKey);
      await refresh();
      const ids = summaryItemIds(result.cart.items, {
        skus: lines.map((line) => line.sku),
      });
      if (!ids.length) {
        toast.error("เพิ่มลงตะกร้าไม่สำเร็จ");
        return;
      }
      toast.success("เพิ่มลงตะกร้าแล้ว — ไปสรุปยอด");
      void navigate({
        to: "/cart/summary",
        search: { items: serializeItemIds(ids) },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLoadOrderToPad(orderId: string) {
    setLoadingOrderId(orderId);
    try {
      const order = await fetchOrderDetail({
        data: { orderId },
        ...authOpts,
      });
      if (!order) throw new Error("ไม่พบออเดอร์");
      const inputs = order.items
        .filter((item) => item.sku)
        .map((item) => ({ sku: item.sku!, qty: item.qty }));
      if (!inputs.length) {
        toast.error("ออเดอร์นี้ไม่มี SKU สำหรับโหลด");
        return;
      }
      await resolveAndAddLines(inputs);
      focusSearch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "โหลดไม่สำเร็จ");
    } finally {
      setLoadingOrderId(null);
    }
  }

  const busy = submitting || resolving || loadingOrderId !== null;
  const confirmLabel = submitting
    ? t("order.confirmLoading")
    : lines.length > 0
        ? `${t("order.confirm")} · ${formatPrice(subtotal)} (${lines.length})`
        : t("order.confirm");

  const confirmButton = (
    <Button
      size="lg"
      className="min-h-11 w-full bg-accent text-accent-foreground tabular-nums transition-transform duration-150 hover:bg-accent/90 active:scale-[0.98]"
      disabled={busy || lines.length === 0}
      onClick={() => void handleConfirm()}
    >
      {confirmLabel}
    </Button>
  );

  const lineList =
    lines.length > 0 ? (
      <Card>
        <CardHeader className="flex flex-col items-start gap-1 border-b py-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
          <CardTitle className="text-base font-semibold">
            {t("order.lineItems").replace("{count}", String(lines.length))}
          </CardTitle>
          <p className="text-lg font-bold text-accent tabular-nums">
            {t("order.subtotal")} {formatPrice(subtotal)}
          </p>
        </CardHeader>
        <CardContent className="divide-y p-0">
          {lines.map((line) => {
            const warning = lineWarning(line);
            return (
              <div
                key={line.key}
                className={cn(
                  "flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
                  warning && "bg-destructive/5",
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-16">
                    {line.imageUrl ? (
                      <img
                        src={line.imageUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-[10px] text-muted-foreground">
                        {line.sku.slice(0, 6)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium leading-snug sm:text-base">
                      {line.name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {line.sku}
                      {line.moq > 1 ? ` · MOQ ${line.moq}` : ""}
                      <span className="ml-1 text-foreground/70">
                        · {formatPrice(line.unitPrice)}/ชิ้น
                      </span>
                    </p>
                    {warning ? (
                      <p className="mt-1 text-xs font-medium text-destructive">
                        {warning}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 sm:shrink-0 sm:flex-col sm:items-end">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-11"
                      aria-label="ลดจำนวน"
                      onClick={() => updateQty(line.productId, -1)}
                      disabled={line.qty <= line.moq}
                    >
                      <Minus className="size-4" />
                    </Button>
                    <Input
                      type="number"
                      min={line.moq}
                      value={line.qty}
                      onChange={(e) =>
                        setLineQty(
                          line.productId,
                          Number.parseInt(e.target.value, 10) || line.moq,
                        )
                      }
                      className="h-11 w-14 px-1 text-center text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      aria-label={t("order.qty")}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-11"
                      aria-label="เพิ่มจำนวน"
                      onClick={() => updateQty(line.productId, 1)}
                    >
                      <Plus className="size-4" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-base font-semibold text-accent tabular-nums">
                      {formatPrice(line.unitPrice * line.qty)}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-11 border-destructive/30 text-destructive hover:bg-destructive/10"
                      aria-label="ลบ"
                      onClick={() => removeLine(line.productId)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    ) : null;

  const pasteForm = (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardPaste className="size-4" aria-hidden="true" />
          {t("order.pasteTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-0 sm:p-5">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => void handleDownloadExcelTemplate()}
          >
            <Download className="mr-1.5 size-4" aria-hidden="true" />
            {t("order.excelDownload")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={busy}
            onClick={() => excelInputRef.current?.click()}
          >
            <Upload className="mr-1.5 size-4" aria-hidden="true" />
            {t("order.excelUpload")}
          </Button>
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            className="sr-only"
            aria-label={t("order.excelUpload")}
            onChange={(event) =>
              void handleExcelUpload(event.target.files?.[0])
            }
          />
        </div>
        <Textarea
          rows={8}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder={"WR-CUR-001,2\nWR-ROL-001 x 5"}
          className="min-h-40"
        />
        {pastePreview.length > 0 ? (
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>
              {t("order.pastePreview").replace(
                "{count}",
                String(pastePreview.length),
              )}
            </p>
            {pasteStats ? (
              <p>
                {t("order.pasteFound")
                  .replace("{found}", String(pasteStats.found))
                  .replace("{missing}", String(pasteStats.missing))}
              </p>
            ) : null}
            {pasteError ? (
              <p className="text-sm text-destructive" role="alert">
                {pasteError}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="flex justify-end">
          <Button
            className="min-h-11"
            disabled={busy || !pastePreview.length}
            onClick={() => void handlePasteSubmit()}
          >
            {t("order.pasteAddAll")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="pb-36 md:pb-0">
      <Tabs
        value={orderMode}
        onValueChange={(value) =>
          setOrderMode(value === "paste" ? "paste" : "quick")
        }
        className="w-full"
      >
        <TabsList className="mb-5 grid h-auto w-full grid-cols-2">
          <TabsTrigger
            value="quick"
            className="min-h-11 gap-1.5 text-base"
            onClick={() => setOrderMode("quick")}
          >
            <Zap className="size-4" aria-hidden="true" />
            {t("order.modeQuick")}
          </TabsTrigger>
          <TabsTrigger
            value="paste"
            className="min-h-11 gap-1.5 text-base"
            onClick={() => setOrderMode("paste")}
          >
            <ClipboardPaste className="size-4" aria-hidden="true" />
            {t("order.modePaste")}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {orderMode === "quick" ? (
        <OrderShortcutsPanel
          loggedIn={Boolean(session)}
          orders={recentOrders}
          ordersLoading={ordersLoading}
          frequentSkus={frequentSkus}
          frequentLoading={frequentLoading}
          loadingOrderId={loadingOrderId}
          resolving={resolving}
          onLoadToPad={(id) => void handleLoadOrderToPad(id)}
          onLoadItems={async (orderId) => {
            const items = await fetchOrderItems({
              data: { orderId },
              ...authOpts,
            });
            return items;
          }}
          onFrequentClick={(sku, qty) =>
            void resolveAndAddLines([{ sku, qty }])
          }
        />
      ) : null}

      <div
        className={cn(
          "grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-10",
          orderMode === "quick" ? "mt-5" : null,
        )}
      >
        <div className="space-y-5">
          {orderMode === "paste" ? pasteForm : (
          <Card>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <form
                onSubmit={(e) => void handleSearchSubmit(e)}
                className="space-y-3"
              >
                <Label htmlFor="order-sku-search" className="sr-only">
                  SKU
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative min-w-0 flex-1">
                    <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      ref={searchInputRef}
                      id="order-sku-search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="พิมพ์ SKU หรือชื่อสินค้า..."
                      className="min-h-11 pl-9"
                      autoComplete="off"
                    />
                    {suggestions.length > 0 && query.length >= 2 ? (
                      <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-popover shadow-md">
                        {suggestions.map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
                              onClick={() =>
                                addProduct(
                                  s,
                                  Math.max(
                                    1,
                                    Number.parseInt(qtyInput, 10) || 1,
                                  ),
                                )
                              }
                            >
                              <span>
                                <span className="font-mono text-xs text-muted-foreground">
                                  {s.sku}
                                </span>
                                <span className="ml-2">{s.name}</span>
                              </span>
                              <span className="shrink-0 font-medium text-accent">
                                {formatPrice(s.price)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <div className="flex gap-2 sm:shrink-0">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-11"
                        aria-label="ลดจำนวน"
                        disabled={(Number.parseInt(qtyInput, 10) || 1) <= 1}
                        onClick={() =>
                          setQtyInput((prev) =>
                            String(
                              Math.max(1, (Number.parseInt(prev, 10) || 1) - 1),
                            ),
                          )
                        }
                      >
                        <Minus className="size-4" />
                      </Button>
                      <Label htmlFor="order-qty" className="sr-only">
                        {t("order.qty")}
                      </Label>
                      <Input
                        id="order-qty"
                        type="number"
                        min={1}
                        value={qtyInput}
                        onChange={(e) => setQtyInput(e.target.value)}
                        className="h-11 w-14 px-1 text-center text-sm tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        aria-label={t("order.qty")}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-11"
                        aria-label="เพิ่มจำนวน"
                        onClick={() =>
                          setQtyInput((prev) =>
                            String(Math.max(1, (Number.parseInt(prev, 10) || 1) + 1)),
                          )
                        }
                      >
                        <Plus className="size-4" />
                      </Button>
                    </div>
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={busy || !query.trim()}
                      className="min-h-11 min-w-[5.5rem] flex-1 sm:flex-none"
                    >
                      {t("order.add")}
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("order.hint")}
                </p>
                {searching ? (
                  <p className="text-xs text-muted-foreground">กำลังค้นหา...</p>
                ) : query.trim().length >= 2 && suggestions.length === 0 ? (
                  <p className="text-sm text-muted-foreground" aria-live="polite">
                    ไม่พบสินค้า ลองสลับไปโหมดวางรายการ
                  </p>
                ) : null}
                {resolveProgress ? (
                  <p className="text-xs text-muted-foreground">
                    {t("order.resolving").replace(
                      "{progress}",
                      resolveProgress,
                    )}
                  </p>
                ) : null}
              </form>
            </CardContent>
          </Card>
          )}

          {lines.length > 0 ? (
            <div>
              <Button
                variant="outline"
                className="min-h-11 border-destructive/30 text-destructive hover:bg-destructive/10"
                onClick={clearAllLines}
              >
                {t("order.clearAll")}
              </Button>
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          {lineList}
          <div className="hidden lg:block">{confirmButton}</div>
        </div>
      </div>

      <div
        className={cn(
          "fixed inset-x-0 z-40 border-t bg-background/95 p-3 backdrop-blur md:hidden",
          lines.length > 0
            ? "bottom-[calc(4rem+env(safe-area-inset-bottom))]"
            : "pointer-events-none bottom-[calc(4rem+env(safe-area-inset-bottom))] opacity-0",
        )}
      >
        {confirmButton}
      </div>
    </div>
  );
}
