import assert from "node:assert/strict";
import test from "node:test";

import { cartItemIdsMatching, summaryItemIds } from "./cart-selection.ts";

const cart = [
  { id: "a", sku: "WR-CUR-001", productId: "p1" },
  { id: "b", sku: "wr-rol-001", productId: "p2" },
  { id: "c", sku: "OTHER", productId: "p3" },
];

test("matches SKU without caring about case", () => {
  assert.deepEqual(
    cartItemIdsMatching(cart, { skus: ["WR-ROL-001", "  wr-cur-001 "] }),
    ["a", "b"],
  );
});

test("matches product id when SKU is missing", () => {
  assert.deepEqual(
    cartItemIdsMatching([{ id: "x", sku: null, productId: "p9" }], {
      productIds: ["p9"],
    }),
    ["x"],
  );
});

test("falls back to every cart line when nothing matches", () => {
  assert.deepEqual(summaryItemIds(cart, { skus: ["MISSING"] }), ["a", "b", "c"]);
});

test("keeps only the lines just added", () => {
  assert.deepEqual(summaryItemIds(cart, { skus: ["WR-CUR-001"] }), ["a"]);
});
