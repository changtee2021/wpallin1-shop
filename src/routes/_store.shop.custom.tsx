import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { CustomLookbook } from "@/components/shop/custom-lookbook";
import { ListEmptyState, ListErrorState } from "@/components/ui/list-query-state";
import { useMemberProductPrices } from "@/hooks/use-member-product-prices";
import { fetchPublicProducts } from "@/lib/api.functions";
import { pageHead } from "@/lib/seo";
import type { ApiListResponse } from "@/types/api/common";
import type { ProductPublicDto } from "@/types/api/products";

export const Route = createFileRoute("/_store/shop/custom")({
  loader: async () => {
    const products = (await fetchPublicProducts({
      data: { productType: "custom", page: 1, pageSize: 100 },
    })) as ApiListResponse<ProductPublicDto>;
    return { products };
  },
  head: () =>
    pageHead({
      locale: "th",
      title: "สินค้าสั่งทำ | WP ALL Shop",
      description:
        "ม่านและมู่ลี่สั่งทำ ระบุกว้าง สูง และผ้าได้แบบหน้าร้าน WSC",
      path: "/shop/custom",
    }),
  errorComponent: CustomShopError,
  component: CustomShopPage,
});

function CustomShopError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <ListErrorState
        message="โหลดสินค้าสั่งทำไม่สำเร็จ"
        onRetry={() => {
          void router.invalidate();
          reset();
        }}
      />
    </div>
  );
}

function CustomShopPage() {
  const { products } = Route.useLoaderData();
  const dealerPrices = useMemberProductPrices(products.data);

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 pt-8 pb-6 sm:px-6 lg:px-8 lg:pt-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="brand-kicker text-primary">สั่งทำตามขนาด</p>
            <h1 className="mt-3 text-[clamp(2rem,6vw,3.75rem)] leading-none font-medium tracking-tight text-balance">
              เลือกจากห้องจริง
            </h1>
          </div>
          <p className="max-w-sm text-sm leading-6 text-pretty text-muted-foreground">
            ภาพเป็นตัวอย่างงานติดตั้ง กดเข้าไประบุกว้าง สูง และผ้าได้ในหน้าถัดไป
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        {products.data.length === 0 ? (
          <ListEmptyState message="ยังไม่มีสินค้าสั่งทำ" />
        ) : (
          <CustomLookbook products={products.data} dealerPrices={dealerPrices} />
        )}
      </div>
    </>
  );
}
