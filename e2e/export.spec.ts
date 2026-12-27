import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("invoice, search, CSV and pagination", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Explore demo").click();
  await page.getByRole("button", { name: "View", exact: true }).first().click();
  const pdf = page.waitForEvent("download");
  await page.getByText("Download PDF invoice").click();
  expect(
    (await readFile(await (await pdf).path())).subarray(0, 4).toString(),
  ).toBe("%PDF");
  await page.getByLabel("Close").click();
  await page.getByRole("button", { name: "Products", exact: true }).click();
  await page.getByLabel("Next page").click();
  await expect(page.getByText(/Page 2/)).toBeVisible();
  await page.getByLabel("Search").fill("JS-1000");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  const csv = page.waitForEvent("download");
  await page.getByText("CSV", { exact: true }).click();
  expect(await readFile(await (await csv).path(), "utf8")).toContain("JS-1000");
});
