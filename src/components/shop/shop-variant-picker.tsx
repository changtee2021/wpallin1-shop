import { cn } from "@/lib/utils";
import type { ProductPublicDto, ProductVariantDto } from "@/types/api/products";

function unique(values: Array<string | null>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

function Axis({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: string[];
  value: string | null;
  onSelect: (option: string) => void;
}) {
  if (options.length === 0) return null;
  const selectId = `variant-${label}`;
  if (options.length > 16) {
    return (
      <label className="block" htmlFor={selectId}>
        <span className="text-sm font-medium text-foreground">{label}</span>
        <select
          id={selectId}
          value={value ?? ""}
          onChange={(event) => onSelect(event.target.value)}
          className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div>
      <p className="text-sm font-medium text-foreground">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option === value;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(option)}
              className={cn(
                "min-h-11 rounded-full px-4 text-sm",
                selected
                  ? "bg-foreground text-background"
                  : "bg-background text-foreground ring-1 ring-border hover:bg-muted",
              )}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ShopVariantPicker({
  product,
  selectedId,
  onSelect,
}: {
  product: ProductPublicDto;
  selectedId: string;
  onSelect: (variant: ProductVariantDto) => void;
}) {
  const variants = product.variants ?? [];
  if (variants.length < 2) return null;
  const current = variants.find((variant) => variant.id === selectedId) ?? variants[0];
  const colors = unique(variants.map((variant) => variant.color));
  const sizes = unique(variants.map((variant) => variant.size));

  function open(variant: ProductVariantDto) {
    if (variant.id === current.id) return;
    onSelect(variant);
  }

  function pick(axis: "color" | "size", option: string) {
    const other = axis === "color" ? "size" : "color";
    const match =
      variants.find((variant) => variant[axis] === option && variant[other] === current[other]) ??
      variants.find((variant) => variant[axis] === option);
    if (match) open(match);
  }

  return (
    <div className="mt-8 space-y-5">
      <Axis
        label="ขนาด"
        options={sizes}
        value={current.size}
        onSelect={(option) => pick("size", option)}
      />
      <Axis
        label="สี"
        options={colors}
        value={current.color}
        onSelect={(option) => pick("color", option)}
      />
    </div>
  );
}
