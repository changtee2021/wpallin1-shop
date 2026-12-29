import assert from "node:assert/strict";
import { test } from "node:test";

import { solidColorFromOptionCode } from "./solid-swatch.ts";
import {
  buildWscBlindPreviewSpec,
  wscOptionPreviewColor,
  type ProductAttributeDef,
} from "./wsc-blind-preview.ts";
import { wscSwatchColorFromCode } from "./wsc-swatch-colors.ts";

function def(key: string, codes: string[], labels?: string[]): ProductAttributeDef {
  return {
    id: key,
    attribute_key: key,
    label_json: { th: key },
    input_type: "select",
    is_required: false,
    sort_order: 0,
    options: codes.map((code, index) => ({
      id: `${key}-${code}`,
      option_code: code,
      label_json: { th: labels?.[index] ?? code },
    })),
  };
}

test("T01 is white and unnamed tape codes stay blank", () => {
  assert.equal(wscSwatchColorFromCode("T01"), "#f7f7f5");
  assert.equal(wscSwatchColorFromCode("T20"), null);
  assert.equal(wscOptionPreviewColor("T01", "เทป T01"), "#f7f7f5");
  assert.equal(wscOptionPreviewColor("T20", "เทป T20"), null);
  assert.equal(wscOptionPreviewColor("W01", "ไม้ W01"), null);
  assert.equal(wscOptionPreviewColor("LS01", "LS01"), null);
});

test("named wood and rail finishes use the label, not a hashed code", () => {
  assert.equal(solidColorFromOptionCode("White"), "#f7f7f5");
  assert.equal(wscOptionPreviewColor("WMP-01", "White"), "#f7f7f5");
  assert.equal(wscOptionPreviewColor("DARK BRAWN", "DARK BRAWN"), "#3e2723");
  assert.equal(wscOptionPreviewColor("WMP05", "Amber"), "#d4a017");
});

test("wood preview paints T01 white and uses sampled tape color", () => {
  const taped = buildWscBlindPreviewSpec({
    defs: [def("tape_color", ["T01"], ["เทป T01"])],
    selections: { tape_color: "tape_color-T01" },
    widthCm: "100",
    heightCm: "150",
    categoryCode: "BLIND_WOOD",
  });
  assert.equal(taped.structureColor, "#f7f7f5");

  const sampled = buildWscBlindPreviewSpec({
    defs: [def("tape_color", ["T04"], ["เทป T04"])],
    selections: { tape_color: "tape_color-T04" },
    widthCm: "100",
    heightCm: "150",
    categoryCode: "BLIND_WOOD",
    swatchColorByOptionId: { "tape_color-T04": "#8a6234" },
  });
  assert.equal(sampled.structureColor, "#8a6234");

  const unnamed = buildWscBlindPreviewSpec({
    defs: [def("tape_color", ["T20"], ["เทป T20"])],
    selections: { tape_color: "tape_color-T20" },
    widthCm: "100",
    heightCm: "150",
    categoryCode: "BLIND_WOOD",
  });
  assert.equal(unnamed.structureColor, "#f5f0e8");
  assert.notEqual(unnamed.structureColor, "#7c3aed");
});

test("aluminum slat 9015-L uses the sampled black face", () => {
  const spec = buildWscBlindPreviewSpec({
    defs: [def("alum_color", ["9015-L"], ["9015-L"])],
    selections: { alum_color: "alum_color-9015-L" },
    widthCm: "100",
    heightCm: "150",
    categoryCode: "BLIND_ALUMINUM",
  });
  assert.equal(spec.materialColor, "#161616");
});
