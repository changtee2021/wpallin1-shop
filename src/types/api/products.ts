export type ProductType = "standard" | "custom";

export type ProductOptionChoiceDto = {
  key: string;
  label: string;
  priceDelta: number;
  imageUrl?: string;
  id?: string;
};

/** Finish option key → companion group key → option key. */
export type ProductSmartMatch = {
  primaryKey: string;
  byFinish: Record<string, Record<string, string>>;
};

export type ProductOptionGroupDto = {
  groupKey: string;
  groupLabel: string;
  required: boolean;
  choices: ProductOptionChoiceDto[];
};

export type ProductPublicDto = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  sku: string;
  productType: ProductType;
  retailPrice: number;
  /** WP ALL dealer-book price. Shown after a partner signs in. */
  dealerPrice?: number;
  compareAtPrice?: number | null;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
  stock: number;
  moq: number;
  leadTimeDays: number | null;
  unit: string | null;
  weightKg: number | null;
  attributes: Record<string, unknown> | null;
  optionGroups: ProductOptionGroupDto[];
  /** Wood or aluminium finish → matching tape, ladder, chain and rail. */
  smartMatch?: ProductSmartMatch | null;
  createdAt?: string | null;
  /** QA seed product (slug mock-*, tag mock, metadata.is_mock) — not indexed for SEO */
  isMock: boolean;
  /** Shared title when several SKUs differ only by color or size. */
  familyName?: string | null;
  /** How many sellable SKUs sit behind this card. 1 means a single product. */
  variantCount?: number;
  /** True when those SKUs do not share one price. */
  priceVaries?: boolean;
  /** Sibling SKUs for the detail page. List cards leave this empty. */
  variants?: ProductVariantDto[];
};

export type ProductVariantDto = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  retailPrice: number;
  dealerPrice?: number;
  imageUrl: string | null;
  color: string | null;
  size: string | null;
  /** Detail page only. List cards leave these off. */
  description?: string | null;
  stock?: number;
  moq?: number;
  leadTimeDays?: number | null;
  unit?: string | null;
  attributes?: Record<string, unknown> | null;
};

export type ProductListQuery = {
  page?: number;
  pageSize?: number;
  category?: string;
  search?: string;
  featured?: boolean;
  minPrice?: number;
  maxPrice?: number;
  productType?: ProductType;
  inStock?: boolean;
  style?: string[];
  color?: string[];
  material?: string[];
  sortBy?: "name" | "retail_price" | "created_at";
  sortDir?: "asc" | "desc";
  withImage?: boolean;
  /** Collapse SKUs that differ only by color or size into one card. */
  groupVariants?: boolean;
};

export type ShopFilterFacetOption = {
  value: string;
  count: number;
};

export type ShopFilterFacets = {
  priceRange: { min: number; max: number };
  categories: Array<{ slug: string; name: string; count: number }>;
  styles: ShopFilterFacetOption[];
  colors: ShopFilterFacetOption[];
  materials: ShopFilterFacetOption[];
};
