export type ProductOptionChoiceDto = {
  key: string;
  label: string;
  priceDelta: number;
  imageUrl?: string;
  /** Master option id, used to apply Smart Match. */
  id?: string;
};

export type ProductOptionGroupDto = {
  groupKey: string;
  groupLabel: string;
  required: boolean;
  choices: ProductOptionChoiceDto[];
};

export type AdminOptionGroupInput = ProductOptionGroupDto;

export type SelectedProductOptions = Record<string, string>;

export const OPTION_GROUP_PRESETS: Array<{
  groupKey: string;
  groupLabel: string;
  choices: ProductOptionChoiceDto[];
}> = [
  {
    groupKey: "color",
    groupLabel: "สี",
    choices: [
      { key: "white", label: "ขาว", priceDelta: 0 },
      { key: "cream", label: "ครีม", priceDelta: 0 },
      { key: "gray", label: "เทา", priceDelta: 0 },
    ],
  },
  {
    groupKey: "size",
    groupLabel: "ขนาด",
    choices: [
      { key: "240", label: "240 ซม.", priceDelta: 0 },
      { key: "280", label: "280 ซม.", priceDelta: 0 },
      { key: "300", label: "300 ซม.", priceDelta: 0 },
    ],
  },
  {
    groupKey: "material",
    groupLabel: "วัสดุ",
    choices: [
      { key: "polyester", label: "Polyester", priceDelta: 0 },
      { key: "linen", label: "ลินิน", priceDelta: 0 },
    ],
  },
  {
    groupKey: "style",
    groupLabel: "สไตล์",
    choices: [
      { key: "wave", label: "Wave", priceDelta: 0 },
      { key: "pleated", label: "จีบ", priceDelta: 0 },
    ],
  },
  {
    groupKey: "finish",
    groupLabel: "พื้นผิว",
    choices: [
      { key: "matte", label: "ด้าน", priceDelta: 0 },
      { key: "satin", label: "ซาติน", priceDelta: 0 },
    ],
  },
];

export function slugifyOptionKey(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);
}

export function buildOptionSnapshot(
  groups: ProductOptionGroupDto[],
  selected: SelectedProductOptions,
) {
  const optionLabels: Record<string, string> = {};
  const groupLabels: Record<string, string> = {};
  let priceDelta = 0;

  for (const group of groups) {
    groupLabels[group.groupKey] = group.groupLabel;
    const choiceKey = selected[group.groupKey];
    if (!choiceKey) continue;
    const choice = group.choices.find((c) => c.key === choiceKey);
    if (choice) {
      optionLabels[group.groupKey] = choice.label;
      priceDelta += choice.priceDelta;
    } else {
      optionLabels[group.groupKey] = choiceKey;
    }
  }

  return {
    options: selected,
    optionLabels,
    groupLabels,
    priceDelta,
  };
}

/** Back fabric is only for a Double Roll (two-rail) roller. */
export function isOptionGroupApplicable(
  groupKey: string,
  selected: SelectedProductOptions,
): boolean {
  if (groupKey === "fabric_color_back") return selected.double_roll === "on";
  return true;
}

export function visibleOptionGroups(
  groups: ProductOptionGroupDto[],
  selected: SelectedProductOptions,
): ProductOptionGroupDto[] {
  return groups.filter((group) =>
    isOptionGroupApplicable(group.groupKey, selected),
  );
}

/** Drop back fabric when Double Roll is off so price and cart stay single-rail. */
export function syncDoubleRollFabric(
  selected: SelectedProductOptions,
): SelectedProductOptions {
  if (selected.double_roll === "on" || !selected.fabric_color_back)
    return selected;
  const next = { ...selected };
  delete next.fabric_color_back;
  return next;
}

export function defaultSelectedOptions(
  groups: ProductOptionGroupDto[],
): SelectedProductOptions {
  const initial: SelectedProductOptions = {};
  for (const group of groups) {
    if (!group.choices[0]) continue;
    if (group.groupKey === "fabric_color_back") continue;
    if (group.groupKey === "double_roll") {
      const off = group.choices.find((choice) => choice.key === "off");
      initial[group.groupKey] = off?.key ?? group.choices[0].key;
      continue;
    }
    initial[group.groupKey] = group.choices[0].key;
  }
  return initial;
}

export function validateSelectedOptions(
  groups: ProductOptionGroupDto[],
  selected: SelectedProductOptions,
): string | null {
  const cleaned = syncDoubleRollFabric(selected);
  for (const group of groups) {
    if (!group.required) continue;
    if (!isOptionGroupApplicable(group.groupKey, cleaned)) continue;
    if (!cleaned[group.groupKey]) {
      return `กรุณาเลือก${group.groupLabel}`;
    }
  }
  return null;
}

export function optionsSnapshotKey(snapshot: {
  options?: SelectedProductOptions;
}) {
  const options = snapshot.options ?? {};
  return JSON.stringify(
    Object.keys(options)
      .sort()
      .map((k) => [k, options[k]]),
  );
}
