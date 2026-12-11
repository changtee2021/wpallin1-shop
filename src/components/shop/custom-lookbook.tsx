import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { CUSTOM_SCENE_ORDER, customSceneFor } from "@/lib/custom-scenes";
import { cn } from "@/lib/utils";
import type { ProductPublicDto } from "@/types/api/products";

const TILE = [
  "aspect-[4/5] sm:col-span-2 sm:aspect-[16/10] lg:col-span-7 lg:row-span-2 lg:aspect-auto lg:h-full",
  "aspect-[5/4] lg:col-span-5 lg:aspect-auto lg:h-full",
  "aspect-[5/4] lg:col-span-5 lg:aspect-auto lg:h-full",
  "aspect-[4/5] lg:col-span-4",
  "aspect-[4/5] lg:col-span-4",
  "aspect-[4/5] lg:col-span-4",
  "aspect-[4/3] sm:col-span-2 lg:col-span-12 lg:aspect-[21/8]",
];

function priceLine(product: ProductPublicDto, dealerPrice?: number) {
  const member =
    dealerPrice != null && dealerPrice > 0 && dealerPrice < product.retailPrice
      ? dealerPrice
      : null;
  const amount = member ?? product.retailPrice;
  if (amount <= 0) return "สอบถามราคา";
  const unit = product.unit ? ` / ${product.unit}` : "";
  return `${member != null ? "ราคาตัวแทน " : ""}฿${amount.toLocaleString()}${unit}`;
}

export function CustomLookbook({
  products,
  dealerPrices,
}: {
  products: ProductPublicDto[];
  dealerPrices: Record<string, number | undefined>;
}) {
  const ordered = [...products].sort((a, b) => {
    const ai = CUSTOM_SCENE_ORDER.indexOf(a.sku);
    const bi = CUSTOM_SCENE_ORDER.indexOf(b.sku);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:grid-rows-[16.5rem_16.5rem_auto] lg:gap-4">
      {ordered.map((product, index) => {
        const scene = customSceneFor(product);
        const src = scene?.src ?? product.imageUrl;
        const place = scene?.place ?? "สั่งทำตามขนาด";
        return (
          <li key={product.id} className={cn("min-w-0", TILE[index] ?? "aspect-[4/5] lg:col-span-4")}>
            <Link
              to="/shop/$slug"
              params={{ slug: product.slug }}
              aria-label={`${product.name} ${place}`}
              className="group relative block h-full min-h-11 overflow-hidden rounded-3xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {src ? (
                <img
                  src={src}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-0",
                  index === 0
                    ? "bg-gradient-to-b from-black/55 via-black/5 to-black/35"
                    : "bg-gradient-to-t from-black/75 via-black/15 to-black/10",
                )}
              />
              <span
                className={cn(
                  "absolute inset-x-0 flex items-end justify-between gap-3 p-4 text-white sm:p-5",
                  index === 0 ? "top-0" : "bottom-0",
                )}
              >
                <span className="min-w-0">
                  <span className="block text-xs tracking-wide text-white/80">{place}</span>
                  <span className="mt-1 block text-xl leading-tight font-medium text-balance sm:text-2xl">
                    {product.name}
                  </span>
                  <span className="mt-1 block text-sm text-white/85 tabular-nums">
                    {priceLine(product, dealerPrices[product.id])}
                  </span>
                </span>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="size-5" aria-hidden />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
