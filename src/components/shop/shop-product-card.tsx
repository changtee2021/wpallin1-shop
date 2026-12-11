import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { ProductImage } from "@/components/storefront/product-image";
import { Price } from "@/components/ui/price";
import { cn } from "@/lib/utils";
import type { ProductPublicDto } from "@/types/api/products";

type ShopProductCardProps = {
  product: ProductPublicDto;
  /** Dealer price for the signed-in dealer, when lower than retail. */
  dealerPrice?: number;
  className?: string;
};

export function productAvailabilityLabel(product: ProductPublicDto): string {
  if (product.productType === "custom") return "สั่งทำตามขนาด";
  return product.stock > 0 ? "พร้อมส่ง" : "สั่งได้";
}

export function ShopProductPrice({
  product,
  dealerPrice,
  size = "sm",
}: {
  product: ProductPublicDto;
  dealerPrice?: number;
  size?: "sm" | "lg";
}) {
  const large = size === "lg";
  const showDealer =
    !product.priceVaries &&
    dealerPrice != null &&
    dealerPrice > 0 &&
    (product.retailPrice <= 0 || dealerPrice < product.retailPrice);
  if (!showDealer && product.retailPrice <= 0) {
    return (
      <p className={cn("font-medium", large ? "text-xl" : "text-sm")}>
        สอบถามราคา
      </p>
    );
  }
  const unit = product.unit ? `/ ${product.unit}` : "";

  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {product.priceVaries ? (
        <span className="text-xs font-normal text-muted-foreground">เริ่ม</span>
      ) : null}
      <span
        className={cn(
          "font-semibold tracking-tight text-foreground",
          large ? "text-3xl" : "text-base",
        )}
      >
        <Price amount={showDealer ? dealerPrice : product.retailPrice} />
      </span>
      {unit ? (
        <span className="text-xs text-muted-foreground">{unit}</span>
      ) : null}
      {showDealer && product.retailPrice > 0 ? (
        <>
          <span className="text-xs text-muted-foreground line-through">
            <Price amount={product.retailPrice} />
          </span>
          <span className="brand-kicker w-full text-[0.625rem] text-primary">
            ราคาตัวแทน
          </span>
        </>
      ) : product.retailPrice > 0 ? (
        <span className="brand-kicker w-full text-[0.625rem] text-muted-foreground">
          ราคาปลีก
        </span>
      ) : null}
    </div>
  );
}

export function ShopProductCard({
  product,
  dealerPrice,
  className,
}: ShopProductCardProps) {
  return (
    <Link
      to="/shop/$slug"
      params={{ slug: product.slug }}
      className={cn(
        "group flex min-w-0 flex-col rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:ring-offset-4",
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-surface sm:aspect-[4/5]">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <span className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-white/90 text-foreground opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      </div>
      <div className="mt-4 flex flex-1 flex-col">
        <p className="brand-index flex items-center gap-2 text-[0.6875rem] text-muted-foreground">
          <span className="truncate">
            {(product.variantCount ?? 0) > 1
              ? `${product.variantCount} แบบ`
              : product.sku}
          </span>
          <span aria-hidden className="h-px w-3 shrink-0 bg-border" />
          <span className="shrink-0">{productAvailabilityLabel(product)}</span>
        </p>
        <h3 className="mt-1.5 line-clamp-2 text-sm leading-snug font-medium tracking-tight break-words text-foreground transition-colors group-hover:text-primary min-[400px]:text-base">
          {product.name}
        </h3>
        <div className="mt-auto pt-3">
          <ShopProductPrice product={product} dealerPrice={dealerPrice} />
        </div>
      </div>
    </Link>
  );
}
