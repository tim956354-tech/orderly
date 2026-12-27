import { db, fail, id } from "./core.ts";
import { z } from "zod";
export const order = z.object({
  customerId: id,
  discountId: id.optional(),
  lines: z
    .array(
      z.object({ productId: id, quantity: z.number().int().min(1).max(1000) }),
    )
    .min(1)
    .max(60),
});
export function net(cents: number, percent: number) {
  return Math.floor((cents * (100 - percent) + 50) / 100);
}
export async function createOrder(data: z.infer<typeof order>, actor: string) {
  return db.$transaction(async (tx) => {
    const percent = data.discountId
      ? (
          await tx.discount.findFirstOrThrow({
            where: { id: data.discountId, active: true },
          })
        ).percent
      : 0;
    const lines = [];
    // A consistent lock order avoids cycles between multi-line orders.
    for (const l of data.lines.sort((a, b) => a.productId - b.productId)) {
      const p = await tx.product.updateManyAndReturn({
        where: { id: l.productId, stock: { gte: l.quantity } },
        data: { stock: { decrement: l.quantity } },
      });
      if (!p.length) fail(422, "Not enough stock. Refresh the catalog.");
      lines.push({ ...l, price: p[0].price, name: p[0].name });
    }
    const subtotal = lines.reduce((t, l) => t + l.price * l.quantity, 0);
    if (subtotal > 2000000000) fail(400, "Order exceeds the invoice limit");
    return tx.sale.create({
      data: {
        customerId: data.customerId,
        percent,
        total: net(subtotal, percent),
        status: "Processing",
        lines: { create: lines },
        changes: { create: { actor, status: "Processing" } },
      },
    });
  });
}
export async function changeStatus(key: number, status: string, actor: string) {
  await db.$transaction(async (tx) => {
    const from = status === "Completed" ? "Shipped" : "Processing";
    const { count } = await tx.sale.updateMany({
      where: { id: key, status: from },
      data: { status },
    });
    if (!count) fail(409);
    if (status === "Cancelled") {
      const lines = await tx.line.findMany({
        where: { saleId: key },
        orderBy: { productId: "asc" },
      });
      for (const line of lines)
        await tx.product.update({
          where: { id: line.productId },
          data: { stock: { increment: line.quantity } },
        });
    }
    await tx.change.create({ data: { saleId: key, status, actor } });
  });
}
