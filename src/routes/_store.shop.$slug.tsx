import {
  createFileRoute,
  Link,
  notFound,
  useNavigate,
} from "@tanstack/react-router";
import {
  ArrowUpRight,
  ChevronRight,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingCart,
} from "lucide-react";
import { useMemo, useState } from "react";

import { useWscCustomQuote } from "@/hooks/use-wsc-custom-quote";
import { toast } from "sonner";

import { ArrowFillButton } from "@/components/brand/arrow-fill-link";
import { LineMonoIcon } from "@/components/icons/brand/line-mono";
import { SectionHeading } from "@/components/brand/section-heading";
import {
  DealerGateDialog,
  type DealerGateProduct,
} from "@/components/shop/dealer-gate-dialog";
import {
  productAvailabilityLabel,
  ShopProductCard,
  ShopProductPrice,
} from "@/components/shop/shop-product-card";
import { ShopProductInfo } from "@/components/shop/shop-product-info";
import { ShopVariantPicker } from "@/components/shop/shop-variant-picker";
import { isSewingShopSku } from "@/components/shop/preview/sewing-curtain";
import { WpCustomConfigurator } from "@/components/shop/wp-custom-configurator";
import { ProductImage } from "@/components/storefront/product-image";
import { ProductOptionSelectors } from "@/components/storefront/product-option-selectors";
import { Button } from "@/components/ui/button";
import { ListErrorState } from "@/components/ui/list-query-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  buildOptionSnapshot,
  type SelectedProductOptions,
} from "@/domain/product-options";
import { useAuth } from "@/hooks/use-auth";
import { useChatUi } from "@/hooks/use-chat-ui";
import { getGuestChatSessionId } from "@/hooks/use-chat-session";
import { sendChatMessage } from "@/lib/api.functions";
import { useCart } from "@/hooks/use-cart";
import { useMemberProductPrices } from "@/hooks/use-member-product-prices";
import { fetchProductBySlug, fetchPublicProducts } from "@/lib/api.functions";
import { lineOaMessageUrl } from "@/lib/dealer-onboarding";
import { pageHead } from "@/lib/seo";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
} from "@/lib/seo-structured-data";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import type { ApiListResponse } from "@/types/api/common";
import type { ProductPublicDto, ProductVariantDto } from "@/types/api/products";

export const Route = createFileRoute("/_store/shop/$slug")({
  loader: async ({ params }) => {
    const product = (await fetchProductBySlug({
      data: { slug: params.slug },
    })) as ProductPublicDto | null;
    if (!product) throw notFound();
    const related: ProductPublicDto[] = product.categorySlug
      ? await (
          fetchPublicProducts({
            data: {
              category: product.categorySlug,
              page: 1,
              pageSize: 12,
              groupVariants: true,
            },
          }) as Promise<ApiListResponse<ProductPublicDto>>
        )
          .then((res) =>
            res.data.filter(
              (item) =>
                item.id !== product.id &&
                !(
                  product.familyName &&
                  item.familyName === product.familyName &&
                  item.categorySlug === product.categorySlug
                ),
            ),
          )
          .catch(() => [])
      : [];
    return { product, related: related.slice(0, 8) };
  },
  head: ({ loaderData, match }) => {
    if (!loaderData?.product) return {};
    const { product } = loaderData;
    const locale = match.context.locale ?? "th";
    const path = `/shop/${product.slug}`;
    return pageHead({
      locale,
      title: `${product.name} (${product.sku}) | WP ALL Shop`,
      description:
        product.description?.slice(0, 160) ??
        `${product.name} — สั่งซื้อสำหรับตัวแทนจำหน่าย WP ALL`,
      path,
      image: product.imageUrl ?? undefined,
      type: "product",
      noIndex: product.isMock,
      jsonLd: product.isMock
        ? undefined
        : {
            "@context": "https://schema.org",
            "@graph": [
              buildProductJsonLd(product, undefined, locale),
              buildBreadcrumbJsonLd(locale, [
                { name: siteConfig.name, path: "/" },
                { name: "Shop", path: "/shop" },
                { name: product.name, path },
              ]),
            ],
          },
    });
  },
  pendingComponent: DetailSkeleton,
  errorComponent: ({ reset }) => (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <ListErrorState message="โหลดสินค้าไม่สำเร็จ" onRetry={reset} />
    </div>
  ),
  component: ShopProductPage,
});

function DetailSkeleton() {
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-20 pb-16 sm:px-6 md:grid-cols-[1.05fr_1fr] lg:gap-20 lg:px-8">
      <Skeleton className="aspect-[4/5] w-full rounded-sm" />
      <div className="space-y-5 md:pt-4">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-12 w-4/5" />
        <Skeleton className="h-9 w-1/3" />
        <Skeleton className="h-40 w-full rounded-none" />
        <Skeleton className="h-11 w-44 rounded-full" />
      </div>
    </div>
  );
}

function QtyStepper({
  value,
  min,
  onChange,
}: {
  value: number;
  min: number;
  onChange: (next: number) => void;
}) {
  const buttonClass =
    "flex size-11 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40";
  return (
    <div className="inline-flex h-11 items-center overflow-hidden rounded-full border border-border">
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="ลดจำนวน"
      >
        <Minus className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          onChange(Number.isFinite(next) ? Math.max(min, next) : min);
        }}
        className="h-full w-14 border-x border-border bg-transparent text-center text-sm tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        aria-label="จำนวน"
      />
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(value + 1)}
        aria-label="เพิ่มจำนวน"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function variantImage(variant: ProductVariantDto, variants: ProductVariantDto[], fallback: string | null) {
  if (variant.imageUrl) return variant.imageUrl;
  if (!variant.color) return fallback;
  return variants.find((item) => item.color === variant.color && item.imageUrl)?.imageUrl ?? null;
}

function ShopProductPage() {
  const { product, related } = Route.useLoaderData();
  const navigate = useNavigate();
  const { user, isDealer, loading: authLoading } = useAuth();
  const { openChat } = useChatUi();
  const { addItem } = useCart();
  const variants = product.variants ?? [];
  const [selection, setSelection] = useState({ productId: product.id, variantId: product.id });
  const selectedId = selection.productId === product.id ? selection.variantId : product.id;
  const selected =
    variants.find((variant) => variant.id === selectedId) ??
    variants.find((variant) => variant.id === product.id) ??
    null;
  const view: ProductPublicDto = selected
    ? {
        ...product,
        id: selected.id,
        slug: selected.slug,
        sku: selected.sku,
        name: selected.name,
        retailPrice: selected.retailPrice,
        imageUrl: variantImage(selected, variants, product.imageUrl),
        description: selected.description ?? product.description,
        stock: selected.stock ?? product.stock,
        moq: selected.moq ?? product.moq,
        leadTimeDays: selected.leadTimeDays ?? product.leadTimeDays,
        unit: selected.unit ?? product.unit,
        attributes: selected.attributes ?? product.attributes,
      }
    : product;
  const priceTargets = useMemo(
    () =>
      variants.length > 1
        ? variants.map((variant) => ({
            ...product,
            id: variant.id,
            retailPrice: variant.retailPrice,
          }))
        : [product],
    [product, variants],
  );
  const dealerPrices = useMemberProductPrices(priceTargets);
  const relatedPrices = useMemberProductPrices(related);
  const [qty, setQty] = useState(Math.max(1, product.moq));
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<"cart" | "buy" | null>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [selectedOptions, setSelectedOptions] =
    useState<SelectedProductOptions>(() => {
      const initial: SelectedProductOptions = {};
      for (const group of product.optionGroups) {
        if (group.choices[0]) initial[group.groupKey] = group.choices[0].key;
      }
      return initial;
    });

  const displayImage = (() => {
    for (const group of [...product.optionGroups].reverse()) {
      const key = selectedOptions[group.groupKey];
      const choice = group.choices.find((item) => item.key === key && item.imageUrl);
      if (choice?.imageUrl) return choice.imageUrl;
    }
    return view.imageUrl;
  })();
  const { priceDelta } = buildOptionSnapshot(
    product.optionGroups,
    selectedOptions,
  );
  const dealerBase = dealerPrices[view.id];
  const pricedProduct = {
    ...view,
    retailPrice: view.retailPrice > 0 ? view.retailPrice + priceDelta : 0,
  };
  const dealerPrice = dealerBase != null ? dealerBase + priceDelta : undefined;
  const sizedCustom =
    isSewingShopSku(product.sku) ||
    product.optionGroups.some((group) => group.groupKey === "width_mm");
  const customQuote = useWscCustomQuote({
    enabled: sizedCustom,
    productId: view.id,
    qty,
    selected: selectedOptions,
  });
  const listPrice =
    dealerPrice != null &&
    dealerPrice > 0 &&
    (pricedProduct.retailPrice <= 0 || dealerPrice < pricedProduct.retailPrice)
      ? dealerPrice
      : pricedProduct.retailPrice;
  const unitPrice = sizedCustom
    ? customQuote.lineTotal != null && qty > 0
      ? customQuote.lineTotal / qty
      : 0
    : listPrice;

  const gateProduct: DealerGateProduct = {
    name: view.name,
    sku: view.sku,
    slug: view.slug,
    imageUrl: view.imageUrl,
  };
  const lineAskHref = lineOaMessageUrl(
    `สอบถามสินค้า ${view.name} (SKU ${view.sku})`,
  );

  async function askAboutProduct() {
    if (asking) return;
    setAsking(true);
    try {
      const guestSessionId = user ? undefined : getGuestChatSessionId();
      const cardPrice =
        unitPrice > 0 ? Math.round(unitPrice * 100) / 100 : view.retailPrice;
      await sendChatMessage({
        data: {
          guestSessionId,
          body: `สอบถามสินค้า ${view.name}${view.sku ? ` · SKU ${view.sku}` : ""}`,
          locale: "th",
          context: { page_url: `/shop/${product.slug}` },
          metadata: {
            kind: "product",
            productCards: [
              {
                id: view.id,
                name: view.name,
                slug: (view.slug || product.slug).replace(/^erp-/, ""),
                imageUrl: displayImage ?? view.imageUrl,
                price: cardPrice,
                productType: view.productType,
              },
            ],
          },
        },
      });
      if (window.matchMedia("(min-width: 1024px)").matches) {
        openChat();
      } else {
        void navigate({ to: "/chat" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "เปิดแชทไม่สำเร็จ");
    } finally {
      setAsking(false);
    }
  }

  async function handlePurchase(mode: "cart" | "buy") {
    if (authLoading) return;
    setBusy(mode);
    try {
      await addItem(view.id, qty, selectedOptions);
      if (mode === "buy") {
        void navigate({ to: "/cart" });
      } else {
        toast.success("เพิ่มลงตะกร้าแล้ว", {
          action: {
            label: "ดูตะกร้า",
            onClick: () => void navigate({ to: "/cart" }),
          },
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "เพิ่มไม่สำเร็จ");
    } finally {
      setBusy(null);
    }
  }

  const buyButtons = (compact: boolean) =>
    sizedCustom && !(customQuote.lineTotal != null && customQuote.lineTotal > 0) ? (
      <p className={cn("text-sm text-muted-foreground", compact ? "flex-1" : "min-w-44")}>
        {customQuote.loading
          ? "กำลังคิดราคา..."
          : customQuote.error ?? "ใส่ความกว้างและความสูงเป็นเซนติเมตร"}
      </p>
    ) : unitPrice > 0 ? (
    <>
      <ArrowFillButton
        onLight
        className={cn(compact ? "flex-1" : "min-w-44")}
        disabled={busy !== null}
        aria-busy={busy === "buy"}
        onClick={() => void handlePurchase("buy")}
      >
        {busy === "buy" ? "กำลังเพิ่ม…" : "สั่งซื้อเลย"}
      </ArrowFillButton>
      <Button
        type="button"
        variant="outline"
        className={cn(
          "h-11 rounded-full border-foreground/20",
          compact ? "w-11 px-0" : "px-5",
        )}
        disabled={busy !== null}
        onClick={() => void handlePurchase("cart")}
      >
        {busy === "cart" ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <ShoppingCart className="size-4" aria-hidden />
        )}
        <span className={cn(compact ? "sr-only" : "ml-2")}>ใส่ตะกร้า</span>
      </Button>
    </>
  ) : (
    <a
      href={lineAskHref}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex h-11 min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground",
        compact ? "flex-1" : "min-w-44",
      )}
    >
      สอบถามราคา
    </a>
  );

  return (
    <div className="pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 overflow-hidden text-sm text-muted-foreground"
        >
          <Link
            to="/shop"
            className="inline-flex min-h-9 shrink-0 items-center font-medium text-primary hover:underline"
          >
            ร้านค้า
          </Link>
          {product.categorySlug && product.categoryName ? (
            <>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />
              <Link
                to="/shop"
                search={{ category: product.categorySlug }}
                className="inline-flex min-h-9 shrink-0 items-center text-primary hover:underline"
              >
                {product.categoryName}
              </Link>
            </>
          ) : null}
          {product.familyName && product.familyName !== view.name ? (
            <>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />
              <Link
                to="/shop"
                search={{
                  category: product.categorySlug ?? undefined,
                  search: product.familyName,
                }}
                className="hidden min-h-9 shrink-0 items-center text-primary hover:underline sm:inline-flex"
              >
                {product.familyName}
              </Link>
            </>
          ) : null}
          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />
          <span
            aria-current="page"
            className="min-w-0 truncate text-foreground/80"
          >
            {view.name}
          </span>
        </nav>
      </div>

      <section className="mx-auto max-w-7xl px-4 pt-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        {product.productType === "custom" && product.optionGroups.length > 0 ? (
          <>
          <WpCustomConfigurator
            product={product}
            selected={selectedOptions}
            onChange={setSelectedOptions}
            price={
              sizedCustom ? (
                <p className="text-2xl font-medium tabular-nums">
                  {customQuote.lineTotal != null
                    ? `฿${customQuote.lineTotal.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : customQuote.loading
                      ? "กำลังคิดราคา..."
                      : "ใส่ขนาดเพื่อดูราคา"}
                  {customQuote.billableQty != null ? (
                    <span className="mt-1 block text-sm font-normal text-muted-foreground">
                      พื้นที่คิดราคา {customQuote.billableQty.toLocaleString("th-TH", { maximumFractionDigits: 4 })} ตร.หลา รวมภาษี
                    </span>
                  ) : null}
                </p>
              ) : (
              <ShopProductPrice
                product={pricedProduct}
                dealerPrice={dealerPrice}
                size="lg"
              />
              )
            }
            quantity={
              <QtyStepper
                value={qty}
                min={Math.max(1, view.moq)}
                onChange={setQty}
              />
            }
            actions={buyButtons(false)}
          />
          <div className="mt-4 flex items-center gap-2 px-1">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full px-4"
              disabled={asking}
              onClick={() => void askAboutProduct()}
            >
              {asking ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <MessageCircle className="size-4" aria-hidden />
              )}
              สอบถามสินค้า
            </Button>
            <a
              href={lineAskHref}
              target="_blank"
              rel="noreferrer"
              aria-label="ถามทาง LINE"
              title="ถามทาง LINE"
              className="inline-flex size-11 items-center justify-center rounded-full border border-border text-[#06C755] transition-colors hover:bg-muted"
            >
              <LineMonoIcon className="size-5" aria-hidden />
            </a>
          </div>
          </>
        ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:sticky lg:top-28 lg:col-span-6 lg:self-start">
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-[28px] bg-white p-6 shadow-[0_16px_40px_rgba(15,23,42,0.06)] ring-1 ring-black/5">
            <ProductImage
              key={view.id}
              src={displayImage}
              alt={view.name}
              className="object-contain"
            />
          </div>
        </div>

        <div className="lg:col-span-6">
          <p className="text-sm font-medium text-primary">
            {productAvailabilityLabel(view)}
            {product.categoryName ? ` · ${product.categoryName}` : ""}
          </p>
          <h1 className="mt-3 text-[clamp(1.6rem,3.2vw,2.5rem)] leading-[1.2] font-medium tracking-tight break-words text-balance text-foreground">
            {view.name}
          </h1>
          {(product.variantCount ?? 0) > 1 &&
          product.familyName &&
          product.familyName !== product.name ? (
            <p className="mt-2 text-sm text-muted-foreground">
              รุ่น {product.familyName}
            </p>
          ) : null}

          <div className="mt-6">
            <ShopProductPrice
              product={pricedProduct}
              dealerPrice={dealerPrice}
              size="lg"
            />
            {!isDealer && !authLoading && view.retailPrice > 0 ? (
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                ราคาปลีก สั่งได้หลังเข้าสู่ระบบ ราคาโรงงานต้องสมัครเวนเดอร์และรอการอนุมัติ{" "}
                <button
                  type="button"
                  onClick={() => setGateOpen(true)}
                  className="min-h-8 font-medium text-primary underline-offset-4 hover:underline"
                >
                  สมัครเป็นพาร์ทเนอร์
                </button>
              </p>
            ) : null}
          </div>

          <ShopVariantPicker
            product={product}
            selectedId={view.id}
            onSelect={(variant) => {
              setSelection({ productId: product.id, variantId: variant.id });
              const nextMoq = Math.max(1, variant.moq ?? product.moq);
              setQty((current) => (current < nextMoq ? nextMoq : current));
            }}
          />

          {product.optionGroups.length > 0 ? (
            <div className="mt-8">
              <ProductOptionSelectors
                groups={product.optionGroups}
                value={selectedOptions}
                onChange={setSelectedOptions}
              />
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <QtyStepper
              value={qty}
              min={Math.max(1, view.moq)}
              onChange={setQty}
            />
            {unitPrice > 0 ? (
              <p className="text-sm text-muted-foreground">
                รวม{" "}
                <span className="text-lg font-medium text-foreground tabular-nums">
                  ฿{(unitPrice * qty).toLocaleString()}
                </span>
              </p>
            ) : null}
          </div>

          <div className="mt-6 hidden flex-wrap gap-3 md:flex">
            {buyButtons(false)}
          </div>

          <div className="mt-5 flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full px-4"
              disabled={asking}
              onClick={() => void askAboutProduct()}
            >
              {asking ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <MessageCircle className="size-4" aria-hidden />
              )}
              สอบถามสินค้า
            </Button>
            <a
              href={lineAskHref}
              target="_blank"
              rel="noreferrer"
              aria-label="ถามทาง LINE"
              title="ถามทาง LINE"
              className="inline-flex size-11 items-center justify-center rounded-full border border-border text-[#06C755] transition-colors hover:bg-muted"
            >
              <LineMonoIcon className="size-5" aria-hidden />
            </a>
          </div>
        </div>
        </div>
        )}
        <ShopProductInfo product={view} />
      </section>

      {related.length > 0 ? (
        <section className="border-t border-border bg-surface/50">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <SectionHeading
              kicker="สินค้าในหมวดนี้"
              title={product.categoryName ?? "สินค้าที่เกี่ยวข้อง"}
              action={
                <Link
                  to="/shop"
                  search={{ category: product.categorySlug ?? undefined }}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
                >
                  ดูทั้งหมด
                  <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              }
            />
            <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-8 min-[480px]:gap-x-4 sm:gap-x-6 md:grid-cols-4">
              {related.map((item) => (
                <ShopProductCard
                  key={item.id}
                  product={item}
                  dealerPrice={relatedPrices[item.id]}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <div
        className="fixed inset-x-0 z-40 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:hidden"
        style={{ bottom: "calc(3.5rem + env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center gap-2">{buyButtons(true)}</div>
      </div>

      <DealerGateDialog
        open={gateOpen}
        onOpenChange={setGateOpen}
        product={gateProduct}
      />
    </div>
  );
}
