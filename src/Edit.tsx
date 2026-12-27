import { useState } from "react";
import { api, refresh, toast } from "./api";
import { type Catalog } from "./Place";
export type Entity =
  "products" | "customers" | "categories" | "discounts" | "staff" | "store";
export type Fields = {
  id?: number;
  name?: string;
  categoryId?: number;
  sku?: string;
  price?: number;
  stock?: number;
  threshold?: number;
  city?: string;
  email?: string;
  percent?: number;
  active?: boolean;
};
export function Edit({
  entity: k,
  item: i,
  catalog: c,
  close,
}: {
  entity: Entity;
  item: Fields;
  catalog: Catalog;
  close: () => void;
}) {
  const [busy, set] = useState(false),
    [error, report] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget),
          d: Record<string, unknown> = Object.fromEntries(form);
        if (k === "products") {
          for (const key of ["stock", "threshold", "categoryId"])
            d[key] = Number(d[key]);
          d.price = Math.round(Number(d.price) * 100);
          if (i.id) d.previousStock = i.stock;
        }
        if (k === "discounts") {
          d.percent = Number(d.percent);
          d.active = form.has("active");
        }
        set(true);
        try {
          await api(
            k + (i.id && k !== "store" ? "/" + i.id : ""),
            d,
            i.id || k === "store" ? "PATCH" : "POST",
          );
          await refresh();
          close();
          toast("Changes saved");
        } catch (e) {
          report((e as Error).message);
        } finally {
          set(false);
        }
      }}
    >
      <label>
        Name
        <input name="name" required maxLength={64} defaultValue={i.name} />
      </label>
      {k === "products" && (
        <>
          <label>
            SKU
            <input name="sku" required defaultValue={i.sku} />
          </label>
          <label>
            Category
            <select name="categoryId" defaultValue={i.categoryId} required>
              {c.categories.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Price (USD)
            <input
              type="number"
              name="price"
              min=".01"
              max="100000"
              step=".01"
              required
              defaultValue={i.price ? i.price / 100 : undefined}
            />
          </label>
          <label>
            Stock
            <input
              type="number"
              min={0}
              name="stock"
              required
              defaultValue={i.stock ?? 0}
            />
          </label>
          <label>
            Low stock at
            <input
              type="number"
              min={0}
              name="threshold"
              required
              defaultValue={i.threshold ?? 8}
            />
          </label>
        </>
      )}
      {["customers", "staff", "store"].includes(k) && (
        <label>
          Email
          <input type="email" name="email" required defaultValue={i.email} />
        </label>
      )}
      {k === "customers" && (
        <label>
          City
          <input name="city" required defaultValue={i.city} />
        </label>
      )}
      {k === "discounts" && (
        <>
          <label>
            Percent
            <input
              required
              type="number"
              min={1}
              max={100}
              name="percent"
              defaultValue={i.percent}
            />
          </label>
          <label className="flex">
            <input
              name="active"
              type="checkbox"
              defaultChecked={i.active ?? true}
            />
            Active
          </label>
        </>
      )}
      {k === "staff" && (
        <>
          <label>
            Role
            <select name="role">
              <option>Viewer</option>
              <option>Manager</option>
            </select>
          </label>
          {import.meta.env.MODE !== "pages" && (
            <label>
              Initial password
              <input
                type="password"
                autoComplete="new-password"
                name="password"
                required
                minLength={12}
              />
            </label>
          )}
        </>
      )}
      <span role="alert">{error}</span>
      <button disabled={busy} className="primary">
        Save changes
      </button>
    </form>
  );
}
