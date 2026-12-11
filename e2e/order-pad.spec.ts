import { expect, test, type Page } from "@playwright/test";
import ExcelJS from "exceljs";

test.use({
  baseURL: process.env.SMOKE_BASE_URL?.trim() || "http://localhost:8080",
});

async function openOrderPage(page: Page) {
  await page.goto("/order");
  const accept = page.getByRole("button", { name: "ยอมรับทั้งหมด" }).first();
  await accept.click({ timeout: 10_000 }).catch(() => undefined);
  await accept.waitFor({ state: "hidden", timeout: 5_000 }).catch(() => undefined);
}

async function openPasteMode(page: Page) {
  await openOrderPage(page);
  const pasteTab = page.getByRole("tab", { name: "วางรายการ" });
  await pasteTab.evaluate((el) => (el as HTMLButtonElement).click());
  await expect(pasteTab).toHaveAttribute("data-state", "active");
}

test.describe("order pad", () => {
  test("quick mode has history tabs without the extra heading", async ({
    page,
  }) => {
    await openOrderPage(page);
    await expect(page.getByRole("tab", { name: "สั่งเร็ว" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "สั่งซ้ำเร็ว" })).toHaveCount(
      0,
    );
    await expect(page.getByRole("tab", { name: "ประวัติ" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "สั่งบ่อย" })).toBeVisible();
    await expect(
      page.getByText("ตัวอย่าง: WR-CUR-001,2 หรือ WR-ROL-001 x 5"),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "เพิ่ม", exact: true })).toHaveCount(
      0,
    );
  });

  test("paste mode hides clipboard and hint, keeps excel actions", async ({
    page,
  }) => {
    await openPasteMode(page);
    await expect(page.getByRole("button", { name: "โหลดเทมเพลต Excel" })).toBeVisible();
    await expect(page.getByRole("button", { name: "อัปโหลดไฟล์" })).toBeVisible();
    await expect(page.getByRole("button", { name: "วางจากคลิปบอร์ด" })).toHaveCount(
      0,
    );
    await expect(
      page.getByText("โหลดเทมเพลต เลือกสินค้า แล้วอัปโหลดมาลงช่องด้านล่าง"),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "เพิ่มทั้งหมด" })).toBeVisible();
  });

  test("uploading excel fills the paste box", async ({ page }) => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("สั่งสินค้า");
    sheet.addRow(["SKU", "จำนวน"]);
    sheet.addRow(["WR-CUR-001", 2]);
    sheet.addRow(["WR-ROL-001", 5]);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

    await openPasteMode(page);
    await page.locator('input[type="file"]').setInputFiles({
      name: "WPALL-order-filled.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer,
    });
    await expect(page.locator("textarea")).toHaveValue(
      "WR-CUR-001,2\nWR-ROL-001,5",
    );
    await expect(page.locator("#main-content").getByText("พบ 2 รายการ")).toBeVisible();
  });
});
