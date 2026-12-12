import assert from "node:assert/strict";
import test from "node:test";

import { resolveOrderTrackIndex } from "./order-track.ts";

test("new order sits on placed", () => {
  assert.equal(resolveOrderTrackIndex({ status: "pending_payment" }), 0);
});

test("slip or paid means sales received", () => {
  assert.equal(
    resolveOrderTrackIndex({ status: "awaiting_payment_verification" }),
    1,
  );
  assert.equal(resolveOrderTrackIndex({ status: "paid" }), 1);
});

test("erp deal without SO still counts as sales received", () => {
  assert.equal(
    resolveOrderTrackIndex({ status: "pending_payment", hasErpDeal: true }),
    1,
  );
});

test("factory in progress is producing", () => {
  assert.equal(
    resolveOrderTrackIndex({
      status: "paid",
      soStatus: "in_production",
      jobStatuses: ["in_progress"],
    }),
    2,
  );
});

test("all jobs done is produced", () => {
  assert.equal(
    resolveOrderTrackIndex({
      status: "confirmed",
      jobStatuses: ["completed", "completed"],
    }),
    3,
  );
});

test("shipped and completed sit at the end", () => {
  assert.equal(resolveOrderTrackIndex({ status: "shipped" }), 4);
  assert.equal(resolveOrderTrackIndex({ status: "completed" }), 5);
});

test("cancelled is outside the tracker", () => {
  assert.equal(resolveOrderTrackIndex({ status: "cancelled" }), -1);
});
