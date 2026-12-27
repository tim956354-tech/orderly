import { test, expect } from "@playwright/test";
import { db } from "../server/core.ts";
test("record an order from the catalog", async ({ page }) => {
  const product = await db.product.findFirstOrThrow({
    where: { stock: { gte: 2 } },
    orderBy: { id: "asc" },
  });
  const sku = crypto.randomUUID();
  const customer = await db.customer.create({
    data: {
      name: "Browser fixture",
      email: sku + "@example.test",
      city: "Bath",
    },
  });
  try {
    await page.goto("/");
    await page.getByText("Explore demo").click();
    await page.getByRole("button", { name: "New order" }).click();
    await page
      .getByRole("combobox", { name: "Customer", exact: true })
      .selectOption(String(customer.id));
    await page
      .getByRole("combobox", { name: "Product", exact: true })
      .selectOption(String(product.id));
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByText("Order saved")).toBeVisible();
    const sale = await db.sale.findFirstOrThrow({
      where: { customerId: customer.id },
    });
    expect(sale.total).toBe(product.price);
    expect(
      (await db.product.findUniqueOrThrow({ where: { id: product.id } })).stock,
    ).toEqual(product.stock - 1);
  } finally {
    await db.$transaction(async (tx) => {
      const sales = await tx.sale.findMany({
        where: { customerId: customer.id },
      });
      for (const { id } of sales) {
        await tx.change.deleteMany({ where: { saleId: id } });
        await tx.line.deleteMany({ where: { saleId: id } });
        await tx.sale.delete({ where: { id } });
        await tx.product.update({
          where: { id: product.id },
          data: { stock: { increment: 1 } },
        });
      }
      await tx.customer.delete({ where: { id: customer.id } });
    });
  }
});
