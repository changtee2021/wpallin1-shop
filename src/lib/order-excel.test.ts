import assert from "node:assert/strict";
import test from "node:test";

import ExcelJS from "exceljs";

import { parseOrderExcelFile, rowsToOrderLines } from "./order-excel.ts";
import { excelSkuToken, buildOrderExcelWorkbook } from "./order-excel-workbook.server.ts";
import { formatOrderLinesText } from "./order-share.ts";

test("rowsToOrderLines reads SKU and จำนวน headers", () => {
  const lines = rowsToOrderLines([
    ["SKU", "ชื่อสินค้า", "จำนวน"],
    ["WR-CUR-001", "ม่านจีบ", 2],
    ["WR-ROL-001", "ม่านม้วน", 5],
    ["", "", 1],
  ]);
  assert.deepEqual(lines, [
    { sku: "WR-CUR-001", qty: 2 },
    { sku: "WR-ROL-001", qty: 5 },
  ]);
});

test("rowsToOrderLines skips sample and comment rows", () => {
  const lines = rowsToOrderLines([
    ["SKU", "จำนวน"],
    ["#หมายเหตุ", 9],
    ["ตัวอย่าง-1", 3],
    ["WR-CUR-001", "2"],
  ]);
  assert.deepEqual(lines, [{ sku: "WR-CUR-001", qty: 2 }]);
});

test("excelSkuToken is a valid named-range suffix", () => {
  assert.equal(excelSkuToken("WR-CUR-001"), "WR_CUR_001");
  assert.equal(excelSkuToken("5060-AA"), "5060_AA");
});

test("catalog workbook upload round-trips into paste text", async () => {
  const built = await buildOrderExcelWorkbook([
    {
      sku: "WR-CUR-001",
      name: "ม่านจีบ",
      moq: 1,
      price: 100,
      options: [
        {
          groupKey: "fabric",
          groupLabel: "ผ้า",
          choices: [
            { key: "a", label: "เรียบ" },
            { key: "b", label: "ดิมเอาท์" },
          ],
        },
      ],
    },
    {
      sku: "WR-ROL-001",
      name: "ม่านม้วน",
      moq: 1,
      price: 80,
      options: [],
    },
  ]);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(built);
  const sheet = wb.getWorksheet("สั่งสินค้า");
  assert.ok(sheet);
  const qtyCol = sheet.getRow(1).values.findIndex((value) => value === "จำนวน");
  assert.ok(qtyCol > 0);
  sheet.getCell("A2").value = "WR-CUR-001";
  sheet.getCell(2, qtyCol).value = 2;
  sheet.getCell("A3").value = "WR-ROL-001";
  sheet.getCell(3, qtyCol).value = 5;
  const filled = await wb.xlsx.writeBuffer();
  const file = new File(
    [filled],
    "WPALL-order-filled.xlsx",
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
  const parsed = await parseOrderExcelFile(file);
  assert.equal(formatOrderLinesText(parsed), "WR-CUR-001,2\nWR-ROL-001,5");
});
