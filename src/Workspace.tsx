import { useState, useRef, useEffect, lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  LogOut,
  Download,
  ArrowUpDown,
  Search,
  X,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
} from "lucide-react";
import { api, refresh, logout, type User } from "./api";
import { Place, type Catalog } from "./Place";
import { Edit, type Entity, type Fields } from "./Edit";
const Trend = lazy(() => import("./Trend"));
type Sale = {
  id: number;
  customerId: number;
  created: string;
  status: string;
  total: number;
  lines: { id: number; name: string; quantity: number }[];
  changes: { id: number; time: string; status: string; actor: string }[];
};
type Metrics = {
  total: number;
  count: number;
  average: number;
  customers: number;
  series: { date: string; revenue: number }[];
};
const money = (n: number) =>
  (n / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const names: Record<Entity, string> = {
  products: "product",
  customers: "customer",
  categories: "category",
  discounts: "discount",
  staff: "employee",
  store: "store",
};
function compareCells(a: string | number, b: string | number) {
  return typeof a === "number" && typeof b === "number"
    ? a - b
    : String(a).localeCompare(String(b), "en", { numeric: true });
}
function csv(table: (string | number)[][]) {
  const data = table
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[=+@\-\t\r]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "text/csv" }));
  a.download = "orderly.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export default function Workspace({ me }: { me: User }) {
  const [params, set] = useSearchParams(),
    view = params.get("view") || "Overview",
    low = params.has("low");
  const [query, search] = useState(""),
    [page, go] = useState(0),
    [sort, by] = useState(0),
    [desc, reverse] = useState(true),
    [selected, pick] = useState<Sale>(),
    [edit, form] = useState<{ key: Entity; item: Fields }>(),
    [placing, place] = useState(false);
  const now = new Date(),
    [from, start] = useState(
      iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))),
    ),
    [to, end] = useState(iso(now));
  const modal = useRef<HTMLDialogElement>(null);
  const owner = me.role === "Owner",
    write = me.role !== "Viewer",
    home = view === "Overview",
    orders = home || view === "Orders";
  const catalog = useQuery({
    queryKey: ["catalog"],
    queryFn: () => api<Catalog>("catalog"),
  });
  const sales = useQuery({
    queryKey: ["sales"],
    queryFn: () => api<Sale[]>("sales"),
  });
  const metric = useQuery({
    queryKey: ["metrics", from, to],
    queryFn: () => api<Metrics>("metrics?from=" + from + "&to=" + to),
    enabled: home && !!from && !!to && from <= to,
  });
  const staff = useQuery({
    queryKey: ["staff"],
    queryFn: () => api<User[]>("staff"),
    enabled: owner && view === "Settings",
  });
  const c = catalog.data,
    m = metric.data;
  function close() {
    form(undefined);
    pick(undefined);
    place(false);
    modal.current?.close();
  }
  useEffect(() => {
    if (edit || selected || placing) modal.current?.showModal();
  }, [edit, selected, placing]);
  function visit(view: string, stock = false) {
    set(stock ? { view, low: "1" } : { view });
    search("");
    go(0);
    by(0);
    reverse(true);
  }
  if (catalog.error || sales.error)
    return <button onClick={() => refresh()}>Reload store</button>;
  if (!c || !sales.data) return <div className="skeleton">Loading store…</div>;
  const shortages = c.products.filter((p) => p.stock <= p.threshold),
    customers = new Map(c.customers.map((i) => [i.id, i.name])),
    categories = new Map(c.categories.map((i) => [i.id, i.name]));
  const tabs = [
    "Overview",
    "Orders",
    "Products",
    "Customers",
    "Categories",
    "Discounts",
    ...(owner ? ["Settings"] : []),
  ];
  const entity = view.toLowerCase() as Entity;
  type Row = { values: (string | number)[]; open: () => void };
  let fields: string[] = [],
    rows: Row[] = [];
  function add(item: Fields, values: (string | number)[]) {
    rows.push({ values, open: () => form({ key: entity, item }) });
  }
  if (orders) {
    fields = ["Order", "Customer", "Placed", "Status", "Total USD"];
    rows = sales.data
      .filter(
        (o) => o.created.slice(0, 10) >= from && o.created.slice(0, 10) <= to,
      )
      .map((o) => ({
        values: [
          o.id,
          customers.get(o.customerId) || "",
          o.created.slice(0, 10),
          o.status,
          o.total / 100,
        ],
        open: () => pick(o),
      }));
  }
  if (view === "Products") {
    fields = ["ID", "Name", "SKU", "Category", "Stock", "Price USD"];
    for (const p of low ? shortages : c.products)
      add(p, [
        p.id,
        p.name,
        p.sku,
        categories.get(p.categoryId) || "",
        p.stock,
        p.price / 100,
      ]);
  }
  if (view === "Customers") {
    fields = ["ID", "Name", "Email", "City"];
    for (const i of c.customers) add(i, [i.id, i.name, i.email, i.city]);
  }
  if (view === "Categories") {
    fields = ["ID", "Name"];
    for (const i of c.categories) add(i, [i.id, i.name]);
  }
  if (view === "Discounts") {
    fields = ["ID", "Code", "Percent", "State"];
    for (const i of c.discounts)
      add(i, [i.id, i.name, i.percent, i.active ? "Active" : "Paused"]);
  }
  const filtered = rows
    .filter((r) =>
      r.values.join(" ").toLowerCase().includes(query.toLowerCase()),
    )
    .sort(
      (a, b) => (desc ? -1 : 1) * compareCells(a.values[sort], b.values[sort]),
    );
  const index = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / 10) - 1),
  );
  const New = ({ k }: { k: Entity }) => (
    <button className="primary" onClick={() => form({ key: k, item: {} })}>
      <Plus />
      New {names[k]}
    </button>
  );
  return (
    <div className="store">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <strong>
          <img
            width="32"
            height="32"
            src={import.meta.env.BASE_URL + "logo.svg"}
            alt=""
          />
          Orderly
        </strong>
        <nav>
          {tabs.map((t) => (
            <button
              key={t}
              className={view === t ? "current" : ""}
              onClick={() => visit(t)}
            >
              {t}
            </button>
          ))}
        </nav>
        <button title="Low stock" onClick={() => visit("Products", true)}>
          <PackageOpen />
          {shortages.length}
        </button>
        <span>{me.name}</span>
        {import.meta.env.MODE !== "pages" && (
          <button aria-label="Sign out" onClick={logout}>
            <LogOut />
          </button>
        )}
      </header>
      <main id="content">
        <section className="heading">
          <div>
            <small>{c.store.name}</small>
            <h1>{low ? "Low stock" : home ? "Store overview" : view}</h1>
          </div>
          {orders && (
            <div className="dates">
              <input
                aria-label="From"
                type="date"
                value={from}
                onChange={(e) => {
                  start(e.target.value);
                  go(0);
                }}
              />
              –
              <input
                aria-label="To"
                type="date"
                value={to}
                onChange={(e) => {
                  end(e.target.value);
                  go(0);
                }}
              />
            </div>
          )}
          {write &&
            (orders ? (
              <button className="primary" onClick={() => place(true)}>
                <Plus />
                New order
              </button>
            ) : names[entity] ? (
              <New k={entity} />
            ) : null)}
        </section>
        {orders && (!from || !to || from > to) && (
          <p role="alert">Select a valid date range.</p>
        )}
        {home &&
          (metric.error ? (
            <button onClick={() => metric.refetch()}>Retry sales report</button>
          ) : !m ? (
            <div className="skeleton">Loading sales…</div>
          ) : (
            <>
              <section className="stats">
                {["Net sales", "Orders", "Average order", "Customers"].map(
                  (n, i) => (
                    <div key={n}>
                      <small>{n}</small>
                      <h2>
                        {
                          [
                            money(m.total),
                            m.count,
                            money(m.average),
                            m.customers,
                          ][i]
                        }
                      </h2>
                    </div>
                  ),
                )}
              </section>
              <div className="summary">
                <section>
                  <h2>Sales over time</h2>
                  <small>Monthly · USD · Excludes cancellations</small>
                  {m.series.length ? (
                    <Suspense
                      fallback={<div className="skeleton">Drawing chart…</div>}
                    >
                      <Trend series={m.series} />
                    </Suspense>
                  ) : (
                    <p>No sales in range</p>
                  )}
                </section>
                <section>
                  <h2>Restock soon</h2>
                  <small>
                    {shortages.length} products at or below threshold
                  </small>
                  {shortages
                    .sort((a, b) => a.stock - b.stock)
                    .slice(0, 4)
                    .map((p) => (
                      <div key={p.id} className="row">
                        {p.name}
                        <b>{p.stock} left</b>
                      </div>
                    ))}
                  <button onClick={() => visit("Products", true)}>
                    Review stock <ArrowRight />
                  </button>
                </section>
              </div>
            </>
          ))}
        {view === "Settings" && owner ? (
          <section className="panel">
            <button onClick={() => form({ key: "store", item: c.store })}>
              Edit store
            </button>{" "}
            <New k="staff" />
            <h2>Staff access</h2>
            {staff.data?.map((u) => (
              <div key={u.id} className="row">
                {u.name} · {u.email}
                {u.role === "Owner" ? (
                  " · Owner"
                ) : (
                  <select
                    value={u.role}
                    aria-label={"Role for " + u.name}
                    onChange={async (e) => {
                      await api(
                        "staff/" + u.id,
                        { role: e.target.value },
                        "PATCH",
                      );
                      await refresh();
                    }}
                  >
                    <option>Manager</option>
                    <option>Viewer</option>
                  </select>
                )}
              </div>
            ))}
          </section>
        ) : (
          <section className="panel">
            <div className="toolbar">
              {home && <h2>Recent orders</h2>}
              {!home && (
                <label>
                  <Search />
                  <input
                    type="search"
                    aria-label="Search"
                    placeholder={"Search " + view.toLowerCase() + "…"}
                    value={query}
                    onChange={(e) => {
                      go(0);
                      search(e.target.value);
                    }}
                  />
                </label>
              )}
              <button
                onClick={() => csv([fields, ...filtered.map((r) => r.values)])}
              >
                <Download />
                CSV
              </button>
              {home && (
                <button onClick={() => visit("Orders")}>
                  All orders
                  <ArrowRight />
                </button>
              )}
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {fields.map((k, i) => (
                      <th key={k}>
                        <button
                          onClick={() => {
                            by(i);
                            reverse(i === sort ? !desc : false);
                            go(0);
                          }}
                        >
                          {k}
                          <ArrowUpDown />
                        </button>
                      </th>
                    ))}
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered
                    .slice(index * 10, index * 10 + (home ? 5 : 10))
                    .map((r) => (
                      <tr key={r.values[0]}>
                        {r.values.map((v, j) => (
                          <td key={j}>
                            {fields[j] === "Status" ? (
                              <span className={"badge " + v}>{v}</span>
                            ) : fields[j] === "Placed" ? (
                              date(String(v))
                            ) : fields[j]?.endsWith("USD") ? (
                              money(Math.round(+v * 100))
                            ) : j === 0 ? (
                              "#" + v
                            ) : (
                              v
                            )}
                          </td>
                        ))}
                        <td>
                          {(orders || write) && (
                            <button onClick={r.open}>
                              {orders ? "View" : "Edit"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {!filtered.length && <p className="p-5">No matching records</p>}
            {!home && (
              <footer>
                <small>
                  {filtered.length} records · Page {index + 1}
                </small>
                <button
                  disabled={!index}
                  onClick={() => go(index - 1)}
                  aria-label="Previous page"
                >
                  <ChevronLeft />
                </button>
                <button
                  disabled={(index + 1) * 10 >= filtered.length}
                  onClick={() => go(index + 1)}
                  aria-label="Next page"
                >
                  <ChevronRight />
                </button>
              </footer>
            )}
          </section>
        )}
      </main>
      <dialog ref={modal} onCancel={close}>
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {placing && (
          <>
            <h2>New order</h2>
            <Place catalog={c} close={close} />
          </>
        )}
        {edit && (
          <>
            <h2>
              {edit.item.name ? "Edit" : "New"} {names[edit.key]}
            </h2>
            <Edit
              entity={edit.key}
              item={edit.item}
              catalog={c}
              close={close}
            />
          </>
        )}
        {selected && (
          <>
            <h2>Order #{selected.id}</h2>
            {selected.lines.map((l) => (
              <p key={l.id}>
                {l.quantity} × {l.name}
              </p>
            ))}
            <strong>{money(selected.total)}</strong>
            {import.meta.env.MODE === "pages" ? (
              <button
                onClick={async () => {
                  const { invoice } = await import("./demo/invoice");
                  await invoice(selected.id);
                }}
              >
                Download PDF invoice
              </button>
            ) : (
              <a href={"/api/invoices/" + selected.id} download>
                Download PDF invoice
              </a>
            )}
            <h3>History</h3>
            {selected.changes.map((i) => (
              <small key={i.id}>
                {date(i.time)} · {i.actor} · {i.status}
              </small>
            ))}
            {write &&
              (selected.status === "Processing"
                ? ["Shipped", "Cancelled"]
                : selected.status === "Shipped"
                  ? ["Completed"]
                  : []
              ).map((status) => (
                <button
                  key={status}
                  onClick={async () => {
                    if (!confirm("Mark as " + status + "?")) return;
                    await api("sales/" + selected.id, { status }, "PATCH");
                    await refresh();
                    close();
                  }}
                >
                  Mark as {status}
                </button>
              ))}
          </>
        )}
      </dialog>
    </div>
  );
}
