import "dotenv/config";
import { test, expect } from "vitest";
import request from "supertest";
import { app, finish, hash, password, db } from "../server/core.ts";
import "../server/routes.ts";
finish();
test("reject short passwords and randomize salts", async () => {
  expect(password.safeParse("short").success).toBe(false);
  expect(await hash("identical")).not.toBe(await hash("identical"));
});
test("health, missing session, origin and input validation", async () => {
  await request(app).get("/api/health").expect(200);
  await request(app).get("/api/me").expect(401);
  await request(app).post("/api/auth/login").send({}).expect(403);
  await request(app)
    .post("/api/auth/login")
    .set("x-app", "1")
    .set("Origin", "https://other.invalid")
    .send({})
    .expect(403);
  await request(app)
    .post("/api/auth/login")
    .set("x-app", "1")
    .send({})
    .expect(400);
});
const client = () => request.agent(app).set("x-app", "1");
import { net } from "../server/orders.ts";
test("rounds a half cent up", () => expect(net(105, 10)).toBe(95));
test("viewer denied and the final unit can only be allocated once", async () => {
  const a = client(),
    b = client();
  await a.post("/api/auth/demo").send({}).expect(200);
  await b
    .post("/api/auth/login")
    .send({ email: "olivia@example.test", password: process.env.DEMO_PASSWORD })
    .expect(200);
  const customerId = (await db.customer.findFirstOrThrow()).id;
  const item = await db.product.create({
    data: {
      name: "Concurrency fixture",
      sku: crypto.randomUUID(),
      stock: 1,
      price: 105,
      categoryId: (await db.category.findFirstOrThrow()).id,
    },
  });
  const payload = { customerId, lines: [{ productId: item.id, quantity: 1 }] };
  try {
    await b.post("/api/sales").send(payload).expect(403);
    const orders = await Promise.all([
      a.post("/api/sales").send(payload),
      a.post("/api/sales").send(payload),
    ]);
    expect(orders.map((r) => r.status).sort()).toEqual([200, 422]);
    expect(
      (await db.product.findUniqueOrThrow({ where: { id: item.id } })).stock,
    ).toBe(0);
    const path = "/api/sales/" + orders.find((r) => r.status === 200)!.body.id;
    await a.patch(path).send({ status: "Cancelled" }).expect(200);
    await a.patch(path).send({ status: "Cancelled" }).expect(409);
    expect(
      (await db.product.findUniqueOrThrow({ where: { id: item.id } })).stock,
    ).toBe(1);
  } finally {
    const ids = (await db.line.findMany({ where: { productId: item.id } })).map(
      (l) => l.saleId,
    );
    await db.change.deleteMany({ where: { saleId: { in: ids } } });
    await db.line.deleteMany({ where: { productId: item.id } });
    await db.sale.deleteMany({ where: { id: { in: ids } } });
    await db.product.delete({ where: { id: item.id } });
  }
});
test("monthly sales reconcile with the database and read-only users cannot manage employees", async () => {
  const a = client();
  await a
    .post("/api/auth/login")
    .send({ email: "olivia@example.test", password: process.env.DEMO_PASSWORD })
    .expect(200);
  await a.get("/api/staff").expect(403);
  const { body } = await a
    .get("/api/metrics?from=2001-01-01&to=2099-01-01")
    .expect(200);
  const result = await db.sale.aggregate({
    _sum: { total: true },
    where: { status: { not: "Cancelled" } },
  });
  expect(body.total).toBe(result._sum.total);
  expect(body.series.length).toBeGreaterThan(0);
  await a.get("/api/metrics?from=2025-12-12&to=2024-01-01").expect(400);
});
