import assert from "node:assert/strict";
import test from "node:test";

import {
  formatOrderLinesText,
  parseOrderLinesParam,
  parseOrderLinesText,
} from "./order-share.ts";

test("parseOrderLinesText accepts comma, space, and x qty", () => {
  const text = "WR-CUR-001,2\nWR-ROL-001 x 5\nWR-WOOD-003 3";
  assert.deepEqual(parseOrderLinesText(text), [
    { sku: "WR-CUR-001", qty: 2 },
    { sku: "WR-ROL-001", qty: 5 },
    { sku: "WR-WOOD-003", qty: 3 },
  ]);
});

test("formatOrderLinesText round-trips through parseOrderLinesText", () => {
  const lines = [
    { sku: "WR-CUR-001", qty: 2 },
    { sku: "WR-ROL-001", qty: 5 },
  ];
  assert.deepEqual(parseOrderLinesText(formatOrderLinesText(lines)), lines);
});

test("parseOrderLinesParam reads share links", () => {
  assert.deepEqual(parseOrderLinesParam("WR-CUR-001:2,WR-ROL-001:5"), [
    { sku: "WR-CUR-001", qty: 2 },
    { sku: "WR-ROL-001", qty: 5 },
  ]);
});
