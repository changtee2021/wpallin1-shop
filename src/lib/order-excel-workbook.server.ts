import ExcelJS from "exceljs";

export type OrderExcelChoice = { key: string; label: string };
export type OrderExcelOptionGroup = {
  groupKey: string;
  groupLabel: string;
  choices: OrderExcelChoice[];
};
export type OrderExcelProduct = {
  sku: string;
  name: string;
  moq: number;
  price: number;
  options: OrderExcelOptionGroup[];
};

const ORDER_ROWS = 80;
const MAX_OPTION_COLS = 3;
const INPUT_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFFF2CC" },
};

export function excelSkuToken(sku: string): string {
  const cleaned = sku.replace(/[^A-Za-z0-9]/g, "_").replace(/_+/g, "_");
  return cleaned.replace(/^_+|_+$/g, "").slice(0, 40) || "SKU";
}

function optionRangeName(token: string, groupIndex: number): string {
  return `O${groupIndex}_${token}`.slice(0, 250);
}

export async function buildOrderExcelWorkbook(
  products: OrderExcelProduct[],
): Promise<ArrayBuffer> {
  const unique = new Map<string, OrderExcelProduct>();
  const tokenCount = new Map<string, number>();
  const tokenBySku = new Map<string, string>();

  for (const product of products) {
    if (!product.sku || unique.has(product.sku)) continue;
    unique.set(product.sku, product);
    let token = excelSkuToken(product.sku);
    const seen = tokenCount.get(token) ?? 0;
    tokenCount.set(token, seen + 1);
    if (seen > 0) token = `${token}_${seen}`.slice(0, 40);
    tokenBySku.set(product.sku, token);
  }

  const catalog = [...unique.values()];
  const lastCatalog = Math.max(catalog.length + 1, 2);
  const optionCols = Math.min(
    MAX_OPTION_COLS,
    catalog.reduce((max, product) => Math.max(max, product.options.length), 0),
  );

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "WP ALL";
  workbook.created = new Date();

  const orderSheet = workbook.addWorksheet("สั่งสินค้า", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const catalogSheet = workbook.addWorksheet("สินค้า", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const listsSheet = workbook.addWorksheet("_ตัวเลือก", { state: "hidden" });
  const helpSheet = workbook.addWorksheet("วิธีใช้");

  catalogSheet.columns = [
    { header: "SKU", key: "sku", width: 22 },
    { header: "ชื่อสินค้า", key: "name", width: 42 },
    { header: "จำนวนขั้นต่ำ", key: "moq", width: 14 },
    { header: "ราคา/ชิ้น", key: "price", width: 12 },
    { header: "คำอธิบายตัวเลือก", key: "hint", width: 40 },
    { header: "_token", key: "token", width: 18 },
    ...Array.from({ length: optionCols }, (_, i) => ({
      header: `ตัวเลือก ${i + 1}`,
      key: `opt${i}`,
      width: 28,
    })),
  ];

  for (const product of catalog) {
    const hint = product.options
      .slice(0, optionCols)
      .map((group) => group.groupLabel)
      .filter(Boolean)
      .join(" / ");
    catalogSheet.addRow([
      product.sku,
      product.name,
      product.moq,
      product.price,
      hint,
      tokenBySku.get(product.sku) ?? "",
      ...Array.from({ length: optionCols }, (_, i) => {
        const group = product.options[i];
        if (!group) return "";
        return `${group.groupLabel}: ${group.choices.map((c) => c.label).join(", ")}`;
      }),
    ]);
  }
  catalogSheet.getColumn(6).hidden = true;
  catalogSheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: lastCatalog, column: 6 + optionCols },
  };
  catalogSheet.getRow(1).font = { bold: true };

  const definedNames = workbook.definedNames as unknown as {
    add: (location: string, name: string) => void;
  };

  let listRow = 1;
  for (const product of catalog) {
    const token = tokenBySku.get(product.sku);
    if (!token) continue;
    for (let g = 0; g < optionCols; g += 1) {
      const group = product.options[g];
      const labels = group?.choices.map((c) => c.label).filter(Boolean) ?? [];
      if (!labels.length) continue;
      const start = listRow;
      for (const label of labels) {
        listsSheet.getCell(listRow, 1).value = label;
        listRow += 1;
      }
      const end = listRow - 1;
      definedNames.add(
        `'_ตัวเลือก'!$A$${start}:$A$${end}`,
        optionRangeName(token, g),
      );
      listRow += 1;
    }
  }

  const orderHeaders = [
    "SKU",
    "ชื่อสินค้า",
    "คำอธิบายตัวเลือก",
    ...Array.from({ length: optionCols }, (_, i) => `ตัวเลือก ${i + 1}`),
    "จำนวน",
    "ราคา/ชิ้น",
    "รวม",
    "ขั้นต่ำ",
  ];
  orderSheet.addRow(orderHeaders);
  orderSheet.getRow(1).font = { bold: true };
  orderSheet.columns = orderHeaders.map((header) => ({
    header,
    width: header === "ชื่อสินค้า" ? 36 : header.startsWith("ตัวเลือก") ? 22 : 16,
  }));

  const skuCol = 1;
  const nameCol = 2;
  const hintCol = 3;
  const firstOptCol = 4;
  const qtyCol = firstOptCol + optionCols;
  const priceCol = qtyCol + 1;
  const totalCol = priceCol + 1;
  const moqCol = totalCol + 1;
  const colLetter = (n: number) => orderSheet.getColumn(n).letter;

  for (let i = 0; i < ORDER_ROWS; i += 1) {
    const row = i + 2;
    const skuCell = `${colLetter(skuCol)}${row}`;
    const qtyCell = `${colLetter(qtyCol)}${row}`;
    const priceCell = `${colLetter(priceCol)}${row}`;
    const excelRow = orderSheet.getRow(row);

    excelRow.getCell(nameCol).value = {
      formula: `IF(${skuCell}="","",IFERROR(VLOOKUP(${skuCell},สินค้า!$A$2:$B$${lastCatalog},2,FALSE),""))`,
    };
    excelRow.getCell(hintCol).value = {
      formula: `IF(${skuCell}="","",IFERROR(VLOOKUP(${skuCell},สินค้า!$A$2:$E$${lastCatalog},5,FALSE),""))`,
    };
    excelRow.getCell(priceCol).value = {
      formula: `IF(${skuCell}="","",IFERROR(VLOOKUP(${skuCell},สินค้า!$A$2:$D$${lastCatalog},4,FALSE),""))`,
    };
    excelRow.getCell(moqCol).value = {
      formula: `IF(${skuCell}="","",IFERROR(VLOOKUP(${skuCell},สินค้า!$A$2:$C$${lastCatalog},3,FALSE),""))`,
    };
    excelRow.getCell(totalCol).value = {
      formula: `IF(OR(${skuCell}="",${qtyCell}=""),"",IFERROR(${qtyCell}*${priceCell},""))`,
    };

    const skuInput = excelRow.getCell(skuCol);
    skuInput.fill = INPUT_FILL;
    skuInput.dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [`สินค้า!$A$2:$A$${lastCatalog}`],
      showErrorMessage: true,
      errorStyle: "warning",
      errorTitle: "SKU",
      error: "เลือก SKU จากรายการสินค้า",
    };

    const qtyInput = excelRow.getCell(qtyCol);
    qtyInput.fill = INPUT_FILL;
    if (i === 0) qtyInput.value = 1;

    for (let g = 0; g < optionCols; g += 1) {
      const optCell = excelRow.getCell(firstOptCol + g);
      optCell.fill = INPUT_FILL;
      optCell.dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [
          `INDIRECT("O${g}_"&VLOOKUP(${skuCell},สินค้า!$A$2:$F$${lastCatalog},6,FALSE))`,
        ],
        showErrorMessage: true,
        errorStyle: "warning",
        errorTitle: "ตัวเลือก",
        error: "เลือกจากตัวเลือกของสินค้านั้น หรือเว้นว่างถ้าไม่มี",
      };
    }
  }

  helpSheet.columns = [{ width: 88 }];
  helpSheet.addRows([
    ["เทมเพลตสั่งสินค้า WP ALL"],
    [""],
    ["1. กด Enable Editing ถ้า Excel ขึ้นแถบ Protected View"],
    ["2. ที่ชีต สั่งสินค้า คอลัมน์สีเหลืองคือช่องกรอก"],
    ["3. คอลัมน์ SKU เป็นดรอปดาวน์จากสินค้าจริงในชีต สินค้า"],
    ["4. ชื่อสินค้า / ราคา / ขั้นต่ำ ขึ้นอัตโนมัติเมื่อเลือก SKU"],
    ["5. ตัวเลือก 1–3 เป็นดรอปดาวน์ตามสินค้าที่เลือก (ถ้าสินค้ามีตัวเลือก)"],
    ["6. กรอกจำนวน แล้วบันทึกไฟล์"],
    ["7. กลับไปหน้าสั่งด่วน กดอัปโหลดไฟล์"],
    [""],
    ["ชีต สินค้า ใช้กรองค้นหาได้ อย่าเปลี่ยนชื่อคอลัมน์ SKU"],
    ["แถวตัวอย่างจำนวน = 1 แถวแรก ลบหรือแก้ได้"],
  ]);
  helpSheet.getRow(1).font = { bold: true, size: 14 };

  const buffer = await workbook.xlsx.writeBuffer();
  return buffer as ArrayBuffer;
}
