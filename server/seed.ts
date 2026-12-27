import "dotenv/config";
import { db, demo, hash, password } from "./core.ts";
if (!demo) throw Error("Local demo only");
if (!(await db.store.count())) {
  const names = [
    "Olive",
    "Stone",
    "Linen",
    "Sage",
    "Moss",
    "Maple",
    "Sand",
    "Clay",
    "Pearl",
    "Rust",
  ];
  const kinds = [
    "Travel mug",
    "Market tote",
    "Journal",
    "Table lamp",
    "Tea towel",
    "Water bottle",
    "Desk tray",
    "Side table",
    "Wall clock",
    "Candle",
  ];
  const secret = await hash(password.parse(process.env.DEMO_PASSWORD));
  await db.$transaction(
    async (tx) => {
      await tx.store.create({
        data: { name: "Juniper Supply", email: "orders@example.test" },
      });
      await tx.user.createMany({
        data: ["Owner", "Manager", "Viewer"].map((role, i) => ({
          role,
          name: ["Alex Morgan", "Sam Park", "Olivia Finch"][i],
          email: ["alex", "sam", "olivia"][i] + "@example.test",
          hash: secret,
        })),
      });
      const categories = await Promise.all(
        ["Kitchen", "Bags", "Stationery", "Lighting", "Home"].map((name) =>
          tx.category.create({ data: { name } }),
        ),
      );
      await tx.discount.create({ data: { name: "SPRING", percent: 15 } });
      await tx.product.createMany({
        data: Array.from({ length: 100 }, (_, i) => ({
          sku: "JS-" + (1000 + i),
          name: names[i % 10] + " " + kinds[Math.floor(i / 10)],
          categoryId:
            categories[[0, 1, 2, 3, 0, 0, 2, 4, 4, 4][Math.floor(i / 10)]].id,
          stock: (i * 23 + 4) % 87,
          price: 1250 + i * 67,
        })),
      });
      await tx.customer.createMany({
        data: Array.from({ length: 200 }, (_, i) => ({
          name:
            [
              "June",
              "Rowan",
              "Emery",
              "Ava",
              "Matteo",
              "Neve",
              "Evan",
              "Lou",
              "Remy",
              "Mia",
            ][i % 10] +
            " " +
            [
              "Stone",
              "Kim",
              "Reed",
              "King",
              "West",
              "Cole",
              "Ramos",
              "Harris",
              "Ito",
              "Rivera",
              "Hill",
              "Lane",
              "Walsh",
              "Day",
              "Clark",
              "Park",
              "Hillier",
              "Ellis",
              "Boyd",
              "Fox",
            ][Math.floor(i / 10)],
          email: "buyer" + i + "@example.test",
          city: ["Bath", "Leeds", "Bristol", "Oxford", "York"][i % 5],
        })),
      });
      const products = await tx.product.findMany({ orderBy: { id: "asc" } }),
        customers = await tx.customer.findMany({ orderBy: { id: "asc" } });
      const now = Date.now(),
        today = new Date(),
        start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1);
      const history = Array.from({ length: 500 }, (_, i) => {
        const p = products[(i * 37) % 100],
          quantity = 1 + ((i * 17) % 4);
        const created = new Date(
          start + Math.floor((now - start) * Math.pow(i / 499, 0.87)),
        );
        const status =
          i % 23 === 0
            ? "Cancelled"
            : i < 475
              ? "Completed"
              : ["Processing", "Shipped", "Completed"][i % 3];
        return {
          customerId: customers[(i * 17) % 200].id,
          total: p.price * quantity,
          created,
          status,
        };
      });
      await tx.sale.createMany({ data: history });
      const orders = await tx.sale.findMany({ orderBy: { id: "asc" } });
      await tx.line.createMany({
        data: orders.map((o, i) => {
          const p = products[(i * 37) % 100];
          return {
            saleId: o.id,
            name: p.name,
            price: p.price,
            quantity: o.total / p.price,
            productId: p.id,
          };
        }),
      });
      await tx.change.createMany({
        data: orders.map((o) => ({
          saleId: o.id,
          actor: "Demo import",
          status: o.status,
          time: o.created,
        })),
      });
    },
    { timeout: 30000 },
  );
}
await db.$disconnect();
