import { api, toast, refresh } from "./api";
import { useState } from "react";
export type Catalog = {
  products: {
    id: number;
    name: string;
    price: number;
    stock: number;
    categoryId: number;
    sku: string;
    threshold: number;
  }[];
  customers: { id: number; email: string; city: string; name: string }[];
  categories: { id: number; name: string }[];
  discounts: { id: number; name: string; active: boolean; percent: number }[];
  store: { name: string; email: string };
};
export function Place({
  catalog: c,
  close,
}: {
  catalog: Catalog;
  close: () => void;
}) {
  const [error, report] = useState("");
  const [busy, set] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const v = new FormData(e.currentTarget);
        set(true);
        try {
          await api("sales", {
            customerId: Number(v.get("customer")),
            discountId: Number(v.get("offer")) || undefined,
            lines: [
              {
                productId: Number(v.get("product")),
                quantity: Number(v.get("quantity")),
              },
            ],
          });
          await refresh();
          close();
          toast("Order saved");
        } catch (err) {
          report((err as Error).message);
        } finally {
          set(false);
        }
      }}
    >
      <label>
        Customer
        <select aria-label="Customer" name="customer" required>
          {c.customers.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} · {i.email}
            </option>
          ))}
        </select>
      </label>
      <label>
        Product
        <select aria-label="Product" name="product" required>
          {c.products.map((i) => (
            <option key={i.id} value={i.id} disabled={!i.stock}>
              {i.name} · ${(i.price / 100).toFixed(2)} · {i.stock} left
            </option>
          ))}
        </select>
      </label>
      <label>
        Quantity
        <input
          type="number"
          min={1}
          max={1000}
          name="quantity"
          defaultValue="1"
          required
        />
      </label>
      <label>
        Discount
        <select name="offer">
          <option value="">None</option>
          {c.discounts
            .filter((i) => i.active)
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} · {i.percent}%
              </option>
            ))}
        </select>
      </label>
      <span role="alert">{error}</span>
      <button className="primary" disabled={busy}>
        Place order
      </button>
    </form>
  );
}
