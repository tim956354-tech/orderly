import type { Catalog } from "../Place";
import { me, now, transaction } from "./store";
type Line = {
  id: number;
  productId: number;
  name: string;
  quantity: number;
  price: number;
};
type Sale = {
  id: number;
  created: string;
  total: number;
  percent: number;
  customerId: number;
  status: string;
  lines: Line[];
  changes: { id: number; status: string; actor: string; time: string }[];
};
function seed() {
  const categories = ["Kitchen", "Bags", "Stationery", "Lighting", "Home"].map(
    (name, i) => ({ name, id: i + 1 }),
  );
  const staff = [
    me,
    { id: 2, name: "Sam Park", role: "Manager", email: "sam@example.test" },
    {
      id: 3,
      name: "Olivia Finch",
      role: "Viewer",
      email: "olivia@example.test",
    },
  ];
  const names = "Olive Stone Linen Sage Moss Maple Sand Clay Pearl Rust".split(
      " ",
    ),
    kinds = [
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
  const products = Array.from({ length: 100 }, (_, i) => ({
    id: i + 1,
    sku: "JS-" + (1000 + i),
    name: names[i % 10] + " " + kinds[Math.floor(i / 10)],
    price: 1250 + i * 67,
    stock: (i * 23 + 4) % 87,
    threshold: 8,
    categoryId: 1 + [0, 1, 2, 3, 0, 0, 2, 4, 4, 4][Math.floor(i / 10)],
  }));
  const customers = Array.from({ length: 200 }, (_, i) => ({
    id: i + 1,
    name:
      "June Rowan Emery Ava Matteo Neve Evan Lou Remy Mia".split(" ")[i % 10] +
      " " +
      "Stone Kim Reed King West Cole Ramos Harris Ito Rivera Hill Lane Walsh Day Clark Park Hillier Ellis Boyd Fox".split(
        " ",
      )[Math.floor(i / 10)],
    city: ["Bath", "Leeds", "Bristol", "Oxford", "York"][i % 5],
    email: "buyer" + i + "@example.test",
  }));
  const end = new Date(),
    start = Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11, 1);
  const sales: Sale[] = Array.from({ length: 500 }, (_, i) => {
    const p = products[(i * 37) % 100],
      quantity = 1 + ((i * 17) % 4),
      created = new Date(
        start + (+end - start) * Math.pow(i / 499, 0.87),
      ).toISOString();
    const status =
      i % 23 === 0
        ? "Cancelled"
        : i < 475
          ? "Completed"
          : ["Processing", "Shipped", "Completed"][i % 3];
    return {
      id: i + 1,
      created,
      total: p.price * quantity,
      percent: 0,
      customerId: 1 + ((i * 17) % 200),
      status,
      lines: [
        { id: i + 1, productId: p.id, name: p.name, price: p.price, quantity },
      ],
      changes: [{ id: i + 1, actor: "Demo import", status, time: created }],
    };
  }).reverse();
  const catalog: Catalog = {
    products: products.reverse(),
    customers,
    categories,
    discounts: [{ id: 1, name: "SPRING", percent: 15, active: true }],
    store: { name: "Juniper Supply", email: "orders@example.test" },
  };
  return { catalog, staff, sales };
}
export async function request(path: string, body: unknown, method: string) {
  if (path === "me") return me;
  const url = new URL(path, "https://local.invalid/"),
    [key, raw] = url.pathname.slice(1).split("/"),
    id = Number(raw);
  const input = (body || {}) as Record<string, unknown>;
  return transaction(
    seed,
    ({ catalog: c, sales, staff }) => {
      if (method === "GET") {
        if (key === "catalog") return c;
        if (key === "staff") return staff;
        if (key === "sales") return sales;
        if (key === "metrics") {
          const from = url.searchParams.get("from")!,
            to = url.searchParams.get("to")!;
          if (from > to) throw Error("End date must follow start date");
          const orders = sales.filter(
            (o) =>
              o.status !== "Cancelled" &&
              o.created.slice(0, 10) >= from &&
              o.created.slice(0, 10) <= to,
          );
          const months = new Map<string, number>();
          let total = 0;
          for (const order of orders.reverse()) {
            const month = order.created.slice(0, 7);
            months.set(month, (months.get(month) || 0) + order.total);
            total += order.total;
          }
          return {
            total,
            count: orders.length,
            customers: new Set(orders.map((o) => o.customerId)).size,
            average: orders.length ? Math.round(total / orders.length) : 0,
            series: [...months].map(([date, cents]) => ({
              date,
              revenue: cents / 100,
            })),
          };
        }
      }
      if (key === "sales" && !id) {
        const { customerId, lines, discountId } = input as {
          customerId: number;
          lines: Line[];
          discountId?: number;
        };
        const percent =
          c.discounts.find((d) => d.id === discountId && d.active)?.percent ||
          0;
        const items = lines.map(({ productId, quantity }, index) => {
          const p = c.products.find((i) => i.id === productId);
          if (
            !p ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > p.stock
          )
            throw Error("Insufficient stock");
          p.stock -= quantity;
          return {
            id: index + 1,
            name: p.name,
            price: p.price,
            quantity,
            productId,
          };
        });
        const subtotal = items.reduce(
            (sum, i) => sum + i.price * i.quantity,
            0,
          ),
          total = Math.floor((subtotal * (100 - percent) + 50) / 100);
        const created = now(),
          status = "Processing";
        const sale = {
          id: sales.length + 1,
          customerId,
          created,
          status,
          percent,
          total,
          lines: items,
          changes: [{ id: 1, status, time: created, actor: me.name }],
        };
        sales.unshift(sale);
        return sale;
      }
      if (key === "sales") {
        const sale = sales.find((s) => s.id === id),
          status = String(input.status);
        if (
          !sale ||
          !(
            (sale.status === "Processing" &&
              ["Shipped", "Cancelled"].includes(status)) ||
            (sale.status === "Shipped" && status === "Completed")
          )
        )
          throw Error("Order status has changed");
        if (status === "Cancelled")
          for (const line of sale.lines)
            c.products.find((p) => p.id === line.productId)!.stock +=
              line.quantity;
        sale.status = status;
        sale.changes.unshift({
          id: sale.changes.length + 1,
          status,
          time: now(),
          actor: me.name,
        });
        return sale;
      }
      if (key === "store") return Object.assign(c.store, input);
      const table = { ...c, staff }[
        key as "staff" | "products" | "customers" | "categories" | "discounts"
      ] as ({ id: number } & Record<string, unknown>)[];
      if (!Array.isArray(table)) throw Error("Unknown collection");
      const unique =
        key === "products"
          ? "sku"
          : ["staff", "customers"].includes(key)
            ? "email"
            : "name";
      if (
        input[unique] &&
        table.some((i) => i.id !== id && i[unique] === input[unique])
      )
        throw Error("This " + unique + " is already in use");
      const item = table.find((i) => i.id === id);
      if (item) {
        if (key === "products" && item.stock !== input.previousStock)
          throw Error("Stock changed. Reload this product.");
        Object.assign(item, input);
        return item;
      }
      const row = { ...input, id: table.length + 1 };
      table.unshift(row);
      return row;
    },
    method !== "GET",
  );
}
