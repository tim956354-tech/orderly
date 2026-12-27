import { db, api, fail, id } from "./core.ts";
import { order, createOrder, changeStatus } from "./orders.ts";
import { z } from "zod";
api.get("/catalog", async (_, s) => {
  const [products, customers, categories, discounts, store] = await Promise.all(
    [
      db.product.findMany({ orderBy: { id: "desc" } }),
      db.customer.findMany({ orderBy: { name: "asc" } }),
      db.category.findMany(),
      db.discount.findMany(),
      db.store.findFirst(),
    ],
  );
  s.json({ products, customers, categories, discounts, store });
});
api.get("/sales", async (_, s) =>
  s.json(
    await db.sale.findMany({
      orderBy: { id: "desc" },
      include: { lines: true, changes: { orderBy: { id: "desc" } } },
    }),
  ),
);
api.use((r, s, next) => {
  if (r.method !== "GET" && s.locals.user.role === "Viewer") fail();
  next();
});
api.post("/sales", async (r, s) =>
  s.json(await createOrder(order.parse(r.body), s.locals.user.name)),
);
api.patch("/sales/:id", async (r, s) => {
  await changeStatus(
    id.parse(r.params.id),
    z.enum(["Shipped", "Completed", "Cancelled"]).parse(r.body.status),
    s.locals.user.name,
  );
  s.json({ ok: true });
});
import { email, label, hash, password, userFields } from "./core.ts";
import PDFDocument from "pdfkit";
const range = z.object({ from: z.iso.date(), to: z.iso.date() });
api.get("/metrics", async (r, s) => {
  const { from, to } = range.parse(r.query);
  if (from > to) fail(400, "End date must follow the start date");
  const orders = await db.sale.findMany({
    where: {
      created: { gte: new Date(from), lt: new Date(+new Date(to) + 86400000) },
      status: { not: "Cancelled" },
    },
    select: { total: true, created: true, customerId: true },
    orderBy: { created: "asc" },
  });
  const series = new Map<string, number>();
  let total = 0;
  for (const o of orders) {
    const day = o.created.toISOString().slice(0, 7);
    series.set(day, (series.get(day) || 0) + o.total);
    total += o.total;
  }
  s.json({
    total,
    count: orders.length,
    customers: new Set(orders.map((o) => o.customerId)).size,
    average: orders.length ? Math.round(total / orders.length) : 0,
    series: [...series].map(([date, cents]) => ({
      date,
      revenue: cents / 100,
    })),
  });
});
api.get("/invoices/:id", async (r, s) => {
  const sale = await db.sale.findUniqueOrThrow({
    where: { id: id.parse(r.params.id) },
    include: { customer: true, lines: true },
  });
  const store = await db.store.findFirstOrThrow();
  const doc = new PDFDocument({ margin: 48 });
  s.attachment("invoice-" + sale.id + ".pdf");
  doc.pipe(s);
  doc.fontSize(24).text(store.name).fontSize(11).text(store.email).moveDown(2);
  doc
    .fontSize(20)
    .text("Invoice #" + sale.id)
    .fontSize(12)
    .text(sale.created.toISOString().slice(0, 10) + "  /  " + sale.status)
    .moveDown()
    .text(sale.customer.name)
    .text(sale.customer.email)
    .moveDown(2);
  for (const l of sale.lines)
    doc.text(
      l.name +
        "   " +
        l.quantity +
        " x $" +
        (l.price / 100).toFixed(2) +
        "    $" +
        ((l.price * l.quantity) / 100).toFixed(2),
    );
  doc
    .moveDown()
    .text("Discount " + sale.percent + "%")
    .fontSize(18)
    .text("Total USD " + (sale.total / 100).toFixed(2));
  doc.end();
});
const product = z.object({
  sku: label,
  name: label,
  price: z.number().int().positive().max(10000000),
  stock: z.number().int().min(0).max(1000000),
  categoryId: id,
  threshold: z.number().int().min(0).max(100000),
});
const customer = z.object({ name: label, email, city: label });
api.post("/products", async (r, s) =>
  s.json(await db.product.create({ data: product.parse(r.body) })),
);
api.patch("/products/:id", async (r, s) => {
  const data = product
    .extend({ previousStock: z.number().int() })
    .parse(r.body);
  const { previousStock, ...edit } = data;
  const changed = await db.product.updateMany({
    where: { id: id.parse(r.params.id), stock: previousStock },
    data: edit,
  });
  if (!changed.count) fail(409);
  s.json(changed);
});
api.post("/customers", async (r, s) =>
  s.json(await db.customer.create({ data: customer.parse(r.body) })),
);
api.patch("/customers/:id", async (r, s) =>
  s.json(
    await db.customer.update({
      where: { id: id.parse(r.params.id) },
      data: customer.parse(r.body),
    }),
  ),
);
api.post("/categories", async (r, s) =>
  s.json(
    await db.category.create({ data: { name: label.parse(r.body.name) } }),
  ),
);
api.patch("/categories/:id", async (r, s) =>
  s.json(
    await db.category.update({
      where: { id: id.parse(r.params.id) },
      data: { name: label.parse(r.body.name) },
    }),
  ),
);
const discount = z.object({
  name: label,
  percent: z.number().int().min(1).max(100),
  active: z.boolean(),
});
api.post("/discounts", async (r, s) =>
  s.json(await db.discount.create({ data: discount.parse(r.body) })),
);
api.patch("/discounts/:id", async (r, s) =>
  s.json(
    await db.discount.update({
      where: { id: id.parse(r.params.id) },
      data: discount.parse(r.body),
    }),
  ),
);
api.use((_, s, next) => {
  if (s.locals.user.role !== "Owner") fail();
  next();
});
api.patch("/store", async (r, s) =>
  s.json(
    await db.store.update({
      where: { id: 1 },
      data: z.object({ name: label, email }).parse(r.body),
    }),
  ),
);
api.get("/staff", async (_, s) =>
  s.json(
    await db.user.findMany({ select: userFields, orderBy: { id: "asc" } }),
  ),
);
const role = z.enum(["Viewer", "Manager"]);
api.post("/staff", async (r, s) => {
  const data = z.object({ name: label, email, password, role }).parse(r.body);
  s.json(
    await db.user.create({
      data: {
        name: data.name,
        email: data.email,
        hash: await hash(data.password),
        role: data.role,
      },
      select: userFields,
    }),
  );
});
api.patch("/staff/:id", async (r, s) => {
  const userId = id.parse(r.params.id);
  if (userId === s.locals.user.id) fail();
  s.json(
    await db.user.update({
      where: { id: userId, role: { not: "Owner" } },
      data: { role: role.parse(r.body.role) },
      select: userFields,
    }),
  );
});
