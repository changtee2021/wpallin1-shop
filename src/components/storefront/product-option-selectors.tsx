import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  syncDoubleRollFabric,
  visibleOptionGroups,
  type ProductOptionGroupDto,
  type SelectedProductOptions,
} from "@/domain/product-options";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  groups: ProductOptionGroupDto[];
  value: SelectedProductOptions;
  onChange: (next: SelectedProductOptions) => void;
};

export function ProductOptionSelectors({ groups, value, onChange }: Props) {
  if (!groups.length) return null;

  return (
    <div className="mt-5 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="mb-4">
        <p className="text-sm font-semibold">เลือกตัวเลือกสินค้า</p>
        <p className="text-xs text-muted-foreground">
          ราคาและรายละเอียดจะอัปเดตตามตัวเลือกที่เลือก
        </p>
      </div>
      <div className="space-y-5">
        {chunkOptionGroups(visibleOptionGroups(groups, value)).map((row) =>
          row.kind === "numbers" ? (
            <div
              key={row.groups.map((group) => group.groupKey).join("-")}
              className="grid grid-cols-2 gap-3"
            >
              {row.groups.map((group) => (
                <OptionGroup
                  key={group.groupKey}
                  group={group}
                  value={value}
                  onChange={onChange}
                />
              ))}
            </div>
          ) : (
            <OptionGroup
              key={row.group.groupKey}
              group={row.group}
              value={value}
              onChange={onChange}
            />
          ),
        )}
      </div>
    </div>
  );
}

function chunkOptionGroups(groups: ProductOptionGroupDto[]) {
  const rows: Array<
    | { kind: "numbers"; groups: ProductOptionGroupDto[] }
    | { kind: "one"; group: ProductOptionGroupDto }
  > = [];
  for (const group of groups) {
    if (group.choices.length > 0) {
      rows.push({ kind: "one", group });
      continue;
    }
    const last = rows.at(-1);
    if (last?.kind === "numbers") last.groups.push(group);
    else rows.push({ kind: "numbers", groups: [group] });
  }
  return rows;
}

function OptionGroup({
  group,
  value,
  onChange,
}: {
  group: ProductOptionGroupDto;
  value: SelectedProductOptions;
  onChange: (next: SelectedProductOptions) => void;
}) {
  return (
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <Label className="text-sm font-medium" htmlFor={`opt-${group.groupKey}`}>
                {group.groupLabel}
                {group.required && <span className="text-destructive"> *</span>}
              </Label>
              {group.choices.length > 0 ? (
                <span className="text-xs text-muted-foreground">
                  {group.choices.length} ตัวเลือก
                </span>
              ) : null}
            </div>
            {group.choices.length === 0 ? (
              <Input
                id={`opt-${group.groupKey}`}
                inputMode="decimal"
                className="min-h-11 text-base md:text-sm"
                value={value[group.groupKey] ?? ""}
                onChange={(event) =>
                  onChange(
                    syncDoubleRollFabric({
                      ...value,
                      [group.groupKey]: event.target.value,
                    }),
                  )
                }
              />
            ) : group.choices.length > 12 ? (
              <div className="space-y-2">
                {(() => {
                  const picked = group.choices.find(
                    (choice) => choice.key === value[group.groupKey],
                  );
                  return picked?.imageUrl ? (
                    <img
                      src={picked.imageUrl}
                      alt=""
                      className="aspect-[4/3] w-full max-w-48 rounded-md object-cover"
                    />
                  ) : null;
                })()}
                <select
                  id={`opt-${group.groupKey}`}
                  className="min-h-11 w-full min-w-0 rounded-md border bg-background px-3 text-base md:text-sm"
                  value={value[group.groupKey] ?? ""}
                  onChange={(event) =>
                    onChange(
                      syncDoubleRollFabric({
                        ...value,
                        [group.groupKey]: event.target.value,
                      }),
                    )
                  }
                >
                  <option value="">เลือก</option>
                  {group.choices.map((choice) => (
                    <option key={choice.key} value={choice.key}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
              {group.choices.map((choice) => {
                const selected = value[group.groupKey] === choice.key;
                return (
                  <Button
                    key={choice.key}
                    type="button"
                    variant="outline"
                    className={cn(
                      "h-auto min-h-11 w-full min-w-0 justify-between whitespace-normal rounded-xl px-3 py-3 text-left transition-all",
                      selected
                        ? "border-primary bg-primary/10 text-primary shadow-sm ring-1 ring-primary/30 hover:bg-primary/15"
                        : "bg-background hover:border-primary/50 hover:bg-primary/5",
                    )}
                    onClick={() =>
                      onChange(
                        syncDoubleRollFabric({
                          ...value,
                          [group.groupKey]: choice.key,
                        }),
                      )
                    }
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      {choice.imageUrl ? (
                        <img
                          src={choice.imageUrl}
                          alt=""
                          className="size-10 shrink-0 rounded-md object-cover"
                        />
                      ) : null}
                      <span className="min-w-0">
                        <span className="block font-medium">{choice.label}</span>
                        <span className="block text-xs text-muted-foreground">
                          {choice.priceDelta > 0
                            ? `เพิ่ม ${formatPrice(choice.priceDelta)}`
                            : "ราคาเดิม"}
                        </span>
                      </span>
                    </span>
                    <span
                      className={cn(
                        "size-4 rounded-full border",
                        selected
                          ? "border-primary bg-primary shadow-inner"
                          : "border-muted-foreground/40",
                      )}
                    />
                  </Button>
                );
              })}
            </div>
            )}
          </div>
  );
}
