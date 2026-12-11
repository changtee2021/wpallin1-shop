import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { ProductImage } from "@/components/storefront/product-image";
import { Price } from "@/components/ui/price";
import { useMemberProductPrices } from "@/hooks/use-member-product-prices";
import { cn } from "@/lib/utils";
import type { HomeShelf } from "@/services/master-catalog.service";
import type { ProductPublicDto } from "@/types/api/products";

type ShopCategory = { slug: string; name: string; count: number };

type ShopSearchLink = { category?: string; search?: string };

const LANES: Array<{
  title: string;
  image: string;
  match?: string;
  parent?: string;
  search?: string;
}> = [
  {
    title: "ฉากกั้นห้อง",
    image: "/assets/shop/home/room-divider.png",
    match: "ฉากกั้น",
  },
  {
    title: "รางมอเตอร์ไฟฟ้า",
    image: "/assets/shop/home/motor-track.png",
    match: "มอเตอร์",
    search: "มอเตอร์",
  },
  {
    title: "รางม่านโชว์",
    image: "/assets/shop/home/show-rod.png",
    search: "โชว์",
  },
  {
    title: "รางม่านเทปลอน / ราง M",
    image: "/assets/shop/home/tape-track.png",
    match: "เทปลอน",
    search: "เทปลอน",
    parent: "รางม่าน",
  },
  {
    title: "ม่านม้วน",
    image: "/assets/shop/home/roller.png",
    match: "ม่านม้วน",
  },
  {
    title: "ม่านปรับแสง",
    image: "/assets/shop/home/vertical.png",
    match: "ปรับแสง",
  },
  {
    title: "มู่ลี่",
    image: "/assets/shop/home/blind.png",
    search: "มู่ลี่",
  },
  {
    title: "อุปกรณ์ม่านอื่นๆ",
    image: "/assets/shop/home/other-accessories.png",
    match: "อะไหล่",
  },
];

const PRODUCT_STANDARDS = [
  {
    src: "/about/certs/oeko-tex-standard-100.svg",
    name: "OEKO-TEX Standard 100",
  },
  {
    src: "/about/certs/ul-greenguard-gold.webp",
    name: "GREENGUARD Gold",
  },
];

const ORDER_STEPS = [
  {
    image: "/assets/shop/home/reason-paperless.png",
    title: "ดูของก่อนได้",
    text: "ไม่ต้องสมัคร ก็เข้ามาเลือกสินค้าได้",
  },
  {
    image: "/assets/shop/home/reason-checklist.png",
    title: "เลือกสเปคเอง",
    text: "กำหนดขนาด สี และแบบสั่งทำ",
  },
  {
    image: "/assets/shop/home/reason-factory.png",
    title: "ผลิตตามออเดอร์",
    text: "โรงงานทำให้ตรงรายการที่สั่ง",
  },
  {
    image: "/assets/shop/home/reason-delivery.png",
    title: "ส่งแล้วติดตามได้",
    text: "รู้สถานะรายการจนของถึงร้าน",
  },
];

function bestCategory(categories: ShopCategory[], needle: string) {
  return categories
    .filter((category) => category.name.includes(needle))
    .sort((a, b) => b.count - a.count)[0];
}

function laneSearch(
  categories: ShopCategory[],
  lane: (typeof LANES)[number],
): ShopSearchLink {
  if (lane.search && !lane.match) return { search: lane.search };
  const direct = lane.match ? bestCategory(categories, lane.match) : undefined;
  if (direct) return { category: direct.slug };
  if (lane.search) return { search: lane.search };
  const parent = lane.parent
    ? bestCategory(categories, lane.parent)
    : undefined;
  if (parent) return { category: parent.slug };
  return { search: lane.title };
}

function HomeProductCard({
  product,
  dealerPrices,
}: {
  product: ProductPublicDto;
  dealerPrices: Record<string, number>;
}) {
  const slides =
    product.variants && product.variants.length > 0
      ? product.variants
      : [
          {
            id: product.id,
            slug: product.slug,
            sku: product.sku,
            name: product.name,
            retailPrice: product.retailPrice,
            imageUrl: product.imageUrl,
            color: null,
            size: null,
          },
        ];
  const [index, setIndex] = useState(0);
  const dragX = useRef<number | null>(null);
  const swipedRef = useRef(false);
  const slide = slides[Math.min(index, slides.length - 1)];
  const memberPrice = dealerPrices[slide.id];
  const price =
    memberPrice != null && memberPrice > 0 ? memberPrice : slide.retailPrice;

  function showSlide(next: number) {
    const count = slides.length;
    setIndex((next + count) % count);
  }

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_16px_40px_rgba(15,23,42,0.08)] ring-1 ring-black/5">
      <div
        className="relative aspect-square bg-white"
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest("button")) return;
          swipedRef.current = false;
          dragX.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (dragX.current == null) return;
          const delta = event.clientX - dragX.current;
          dragX.current = null;
          if (slides.length < 2) return;
          if (delta > 36) {
            swipedRef.current = true;
            showSlide(index - 1);
          } else if (delta < -36) {
            swipedRef.current = true;
            showSlide(index + 1);
          }
        }}
      >
        <ProductImage
          src={slide.imageUrl}
          alt={slide.name}
          showLabel={false}
          fill
        />
        {slides.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="สีก่อนหน้า"
              onClick={(event) => {
                event.stopPropagation();
                showSlide(index - 1);
              }}
              className="absolute top-1/2 left-1 z-10 hidden size-11 -translate-y-1/2 items-center justify-center text-neutral-950 hover:text-neutral-600 md:inline-flex"
            >
              <ChevronLeft className="size-7" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="สีถัดไป"
              onClick={(event) => {
                event.stopPropagation();
                showSlide(index + 1);
              }}
              className="absolute top-1/2 right-1 z-10 hidden size-11 -translate-y-1/2 items-center justify-center text-neutral-950 hover:text-neutral-600 md:inline-flex"
            >
              <ChevronRight className="size-7" aria-hidden />
            </button>
          </>
        ) : null}
        {slides.length > 1 ? (
          <div className="absolute inset-x-1 bottom-0 z-10 flex justify-center md:hidden">
            <div className="no-scrollbar flex max-w-full overflow-x-auto">
              {slides.map((item, itemIndex) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.color ?? item.name}
                  aria-pressed={itemIndex === index}
                  onClick={(event) => {
                    event.stopPropagation();
                    showSlide(itemIndex);
                  }}
                  className="flex size-11 shrink-0 items-center justify-center"
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      itemIndex === index ? "bg-neutral-900" : "bg-neutral-300",
                    )}
                  />
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col px-4 pt-1 pb-4">
        <p className="line-clamp-2 text-base leading-snug font-semibold text-foreground transition-colors group-hover:text-primary">
          {slide.name}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <p className="text-base font-semibold text-foreground">
            {price > 0 ? <Price amount={price} /> : "สอบถามราคา"}
          </p>
          <Link
            to="/shop/$slug"
            params={{ slug: slide.slug }}
            aria-label={`ดูสินค้า ${slide.name}`}
            onClick={(event) => {
              if (swipedRef.current) {
                swipedRef.current = false;
                event.preventDefault();
              }
            }}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-white after:absolute after:inset-0 after:content-[''] hover:bg-neutral-800 active:bg-neutral-700"
          >
            <ArrowUpRight className="size-5" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}

function shelfSearch(shelf: HomeShelf): ShopSearchLink {
  return { category: shelf.slug };
}

export function ShopHome({
  categories,
  products,
  shelves,
  isDealer,
  onBrowseAll,
  onOpenGate,
}: {
  categories: ShopCategory[];
  products: ProductPublicDto[];
  shelves: HomeShelf[];
  isDealer: boolean;
  onBrowseAll: () => void;
  onOpenGate: () => void;
}) {
  const custom = products
    .filter((product) => product.productType === "custom")
    .slice(0, 4);
  const shown = [
    ...custom,
    ...shelves.flatMap((shelf) =>
      shelf.products.flatMap((product) =>
        product.variants && product.variants.length > 0
          ? product.variants.map((variant) => ({
              ...product,
              id: variant.id,
              retailPrice: variant.retailPrice,
              dealerPrice: variant.dealerPrice,
            }))
          : [product],
      ),
    ),
  ];
  const dealerPrices = useMemberProductPrices(shown);

  return (
    <div className="bg-[#f6f7f8] pb-16">
      <section className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
        <div className="grid overflow-hidden rounded-3xl bg-white ring-1 ring-black/5 md:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col justify-center px-5 py-7 sm:px-8 sm:py-10">
            <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">
              WP ALL Shop
            </p>
            <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-4xl">
              อุปกรณ์ม่านสำหรับร้านค้า
            </h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-pretty text-muted-foreground">
              {isDealer
                ? "เลือกหมวด แล้วสั่งในราคาตัวแทนของบัญชีคุณ"
                : "ดูสินค้าได้ทุกคน สั่งในราคาปลีกได้หลังสมัคร ราคาโรงงานสำหรับเวนเดอร์ที่อนุมัติแล้ว"}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onBrowseAll}
                className="inline-flex min-h-11 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background"
              >
                ดูสินค้าทั้งหมด
              </button>
              <Link
                to="/shop/custom"
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
              >
                สั่งทำตามขนาด
              </Link>
              {isDealer ? null : (
                <button
                  type="button"
                  onClick={onOpenGate}
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-primary"
                >
                  สมัครเป็นพาร์ทเนอร์
                </button>
              )}
            </div>
          </div>
          <div className="relative min-h-56 sm:min-h-64 md:min-h-full">
            <img
              src="/assets/wsc/showcase/living-dual-roller.jpg"
              alt="ม่านม้วนในห้องนั่งเล่น"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section
        className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8"
        aria-labelledby="shop-lanes"
      >
        <h2 id="shop-lanes" className="text-lg font-semibold tracking-tight">
          เลือกหมวด
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {LANES.map((lane) => (
            <li key={lane.title}>
              <Link
                to="/shop"
                search={laneSearch(categories, lane)}
                aria-label={lane.title}
                className="block overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img
                  src={lane.image}
                  alt=""
                  className="h-auto w-full"
                  loading="lazy"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {custom.length > 0 ? (
        <section
          className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8"
          aria-labelledby="shop-custom-picks"
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium tracking-[0.14em] text-primary uppercase">
                สั่งทำ
              </p>
              <h2
                id="shop-custom-picks"
                className="mt-1 text-lg font-semibold tracking-tight"
              >
                เลือกจากห้องจริง
              </h2>
            </div>
            <Link
              to="/shop/custom"
              className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-foreground px-4 text-sm font-medium text-background"
            >
              ดูทั้งหมด
            </Link>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {custom.map((product) => (
              <li key={product.id}>
                <Link
                  to="/shop/$slug"
                  params={{ slug: product.slug }}
                  className="relative block aspect-[4/5] min-h-44 overflow-hidden rounded-3xl shadow-md ring-1 ring-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ProductImage
                    src={product.imageUrl}
                    alt=""
                    fill
                    showLabel={false}
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent px-4 pt-16 pb-4">
                    <span className="line-clamp-2 text-sm font-medium text-white">
                      {product.name}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section
        className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8"
        aria-labelledby="shop-reasons"
      >
        <p className="text-xs font-medium tracking-[0.14em] text-primary uppercase">
          สั่งกับเรา
        </p>
        <h2
          id="shop-reasons"
          className="mt-1 text-lg font-semibold tracking-tight"
        >
          สั่งกับ WP ALL
        </h2>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          เลือกของ กำหนดสเปค โรงงานผลิต แล้วส่งถึงร้าน
        </p>
        <ol className="mt-6 flex flex-col gap-6 md:grid md:grid-cols-4 md:gap-4">
          {ORDER_STEPS.map((step, index) => (
            <li
              key={step.title}
              className="relative flex items-start gap-4 md:flex-col md:items-center md:text-center"
            >
              {index < ORDER_STEPS.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute top-16 left-[calc(2rem-2px)] h-[calc(100%-2.5rem)] w-1 bg-orange-400 md:top-[calc(2rem-2px)] md:left-[calc(50%+2rem+6px)] md:h-1 md:w-[calc(100%-3rem-12px)]"
                />
              ) : null}
              <span className="relative z-10 shrink-0">
                <img
                  src={step.image}
                  alt=""
                  className="size-16 rounded-2xl bg-background"
                  loading="lazy"
                />
                <span className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
                  {index + 1}
                </span>
              </span>
              <span className="min-w-0 pt-1 md:pt-3">
                <span className="block text-sm font-medium">{step.title}</span>
                <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                  {step.text}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section
        className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8"
        aria-labelledby="shop-standards"
      >
        <p className="text-xs font-medium tracking-[0.14em] text-primary uppercase">
          มาตรฐาน
        </p>
        <h2
          id="shop-standards"
          className="mt-1 text-lg font-semibold tracking-tight"
        >
          มาตรฐานสินค้า
        </h2>
        <ul className="mt-6 flex flex-wrap items-end justify-start gap-6 sm:gap-10">
          {PRODUCT_STANDARDS.map((standard) => (
            <li key={standard.name} className="flex w-36 flex-col items-center">
              <span className="flex h-32 w-full items-center justify-center rounded-2xl bg-white px-3 ring-1 ring-black/5">
                <img
                  src={standard.src}
                  alt=""
                  className="max-h-24 w-auto object-contain"
                  loading="lazy"
                />
              </span>
              <span className="mt-2 text-center text-sm font-medium">
                {standard.name}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {shelves.map((shelf) => (
        <ProductBand
          key={shelf.slug}
          id={`shop-shelf-${shelf.slug}`}
          title={shelf.title}
          action={
            <Link
              to="/shop"
              search={shelfSearch(shelf)}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-foreground px-4 text-sm font-medium text-background"
            >
              ดูทั้งหมด
            </Link>
          }
        >
          {shelf.products.map((product) => (
            <li
              key={product.id}
              className="w-[72%] shrink-0 sm:w-[46%] md:w-auto"
            >
              <HomeProductCard product={product} dealerPrices={dealerPrices} />
            </li>
          ))}
        </ProductBand>
      ))}
    </div>
  );
}

function ProductBand({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8"
      aria-labelledby={id}
    >
      <div className="flex items-end justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {action}
      </div>
      <ul className="no-scrollbar -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
        {children}
      </ul>
    </section>
  );
}
