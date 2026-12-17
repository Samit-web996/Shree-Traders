import React, { useContext, useState } from "react";
import {
  Link,
  useParams,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Plus } from "lucide-react";
import { states } from "../shared/states";
import {
  Session,
  api,
  Load,
  Table,
  Header,
  money,
  date,
  useAction,
  Status,
} from "./common";
const units = ["Pcs", "Kg", "Box"],
  regions = Object.values(states).sort();
const lists = {
  products: [
    "Products",
    "product",
    "unit",
    units,
    ["Product", "SKU", "Rate", "GST", "Stock", "Actions"],
  ],
  customers: [
    "Customers",
    "customer",
    "state",
    regions,
    ["Customer", "Contact", "State", "GSTIN", "Actions"],
  ],
  orders: [
    "Sales orders",
    "order",
    "status",
    ["Draft", "Confirmed", "Invoiced", "Cancelled"],
    ["Order", "Customer", "Date", "Status", "Total", "Invoice"],
  ],
  ledger: [
    "Stock ledger",
    "",
    "type",
    ["Opening", "Sale", "Reversal"],
    ["Date & time", "Type", "Reference", "In", "Out", "Balance", "User"],
  ],
};
export function List({ kind }) {
  const { id } = useParams(),
    [params, update] = useSearchParams();
  const admin = useContext(Session).role === "Admin";
  const [version, refresh] = useState(0),
    { busy, run, alert } = useAction();
  const [title, singular, filter, options, headers] = lists[kind];
  const page = Number(params.get("page")) || 1,
    q = params.get("q") || "",
    selected = params.get(filter) || "";
  const path = id ? "products/" + id + "/ledger" : kind;
  function change(values) {
    update({ q, [filter]: selected, page: 1, ...values }, { replace: true });
  }
  function row(r) {
    const url = "/" + kind + "/" + r._id;
    const actions = (
      <div className="row">
        {kind === "products" && <Link to={url + "/ledger"}>Ledger</Link>}
        <Link to={url + "/edit"}>Edit</Link>
        {admin && (
          <button
            className="danger"
            disabled={busy}
            onClick={() =>
              confirm("Delete " + r.name + "?") &&
              run(async () => {
                await api(kind + "/" + r._id, "DELETE");
                change({});
                refresh(version + 1);
              })
            }
          >
            Delete
          </button>
        )}
      </div>
    );
    switch (kind) {
      case "products":
        return [
          <b>{r.name}</b>,
          r.sku,
          money(r.price),
          r.gst + "%",
          <span className={r.stock <= r.reorder ? "badge Draft" : ""}>
            {r.stock} {r.unit}
          </span>,
          actions,
        ];
      case "customers":
        return [
          <>
            <b>{r.name}</b>
            <div className="sub">{r.address}</div>
          </>,
          <>
            {r.phone}
            <div className="sub">{r.email}</div>
          </>,
          r.state,
          r.gstin,
          actions,
        ];
      case "orders":
        return [
          <Link to={url}>{r.number}</Link>,
          r.buyer.name,
          date(r.createdAt),
          <Status value={r.status} />,
          money(r.total),
          r.invoiceNumber || "—",
        ];
      case "ledger":
        return [
          new Date(r.createdAt).toLocaleString("en-IN"),
          r.type,
          r.reference,
          r.in,
          r.out,
          <b>{r.balance}</b>,
          r.user,
        ];
    }
  }
  return (
    <>
      <Header title={title}>
        {id ? (
          <Link to="/products">Back to products</Link>
        ) : (
          <Link className="button" to={"/" + kind + "/new"}>
            <Plus />
            New {singular}
          </Link>
        )}
      </Header>
      {id && (
        <Load path={"products/" + id}>
          {(p) => (
            <h2>
              {p.name} · {p.sku} · {p.stock} {p.unit} available
            </h2>
          )}
        </Load>
      )}
      <section>
        <div className="filters row">
          <input
            type="search"
            aria-label="Search"
            value={q}
            placeholder={
              {
                products: "Search name or SKU",
                customers: "Search name or phone",
                orders: "Search orders",
                ledger: "Search references",
              }[kind]
            }
            onChange={(e) => change({ q: e.target.value })}
          />
          <select
            aria-label={filter}
            value={selected}
            onChange={(e) => change({ [filter]: e.target.value })}
          >
            <option value="">
              All {filter === "status" ? "statuses" : filter + "s"}
            </option>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </div>
        {alert}
        <Load
          key={version}
          path={
            path +
            "?" +
            new URLSearchParams({
              page,
              q,
              limit: 10,
              ...(selected ? { [filter]: selected } : {}),
            })
          }
        >
          {({ items, total }) => (
            <>
              <Table headers={headers} rows={items.map(row)} />
              <div className="row pages">
                <span>
                  {total} records · Page {page} of{" "}
                  {Math.max(1, Math.ceil(total / 10))}
                </span>
                <button
                  className="secondary"
                  disabled={page <= 1}
                  onClick={() => change({ page: page - 1 })}
                >
                  Previous
                </button>
                <button
                  className="secondary"
                  disabled={page * 10 >= total}
                  onClick={() => change({ page: page + 1 })}
                >
                  Next
                </button>
              </div>
            </>
          )}
        </Load>
      </section>
    </>
  );
}
const number = { type: "number", min: 0, max: 1000000 };
const fields = {
  products: [
    ["name", "Product name"],
    ["sku", "SKU"],
    ["unit", "Unit", units],
    ["price", "Selling price (₹)", { ...number, min: 0.01, step: 0.01 }],
    ["gst", "GST (%)", [0, 5, 12, 18, 28]],
    ["opening", "Opening stock", number],
    ["reorder", "Reorder level", number],
  ],
  customers: [
    ["name", "Customer name"],
    [
      "phone",
      "Phone",
      { pattern: "[0-9]{10}", title: "Enter 10 digits", type: "tel" },
    ],
    ["email", "Email", { type: "email" }],
    ["address", "Billing address"],
    ["state", "State", regions],
    [
      "gstin",
      "GSTIN",
      {
        pattern:
          "[0-9]{2}[a-zA-Z]{5}[0-9]{4}[a-zA-Z][a-zA-Z0-9][zZ][a-zA-Z0-9]",
        title: "Enter a 15-character GSTIN beginning with the state code",
      },
    ],
  ],
};
export function Master({ kind }) {
  const { id } = useParams(),
    go = useNavigate(),
    { busy, run, alert } = useAction();
  const singular = lists[kind][1],
    path = kind + (id ? "/" + id : "");
  function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    for (const key in body)
      body[key] = ["price", "gst", "opening", "reorder"].includes(key)
        ? Number(body[key])
        : body[key].trim();
    run(async () => {
      if (body.gstin) {
        body.gstin = body.gstin.toUpperCase();
        if (states[body.gstin.slice(0, 2)] !== body.state)
          throw Error("GSTIN state code must match the selected state.");
      }
      await api(path, id ? "PUT" : "POST", body);
      go("/" + kind);
    });
  }
  function form(data) {
    return (
      <section>
        <form onSubmit={save}>
          <div className="grid">
            {fields[kind]
              .filter(([key]) => !id || key !== "opening")
              .map(([name, label, config]) => (
                <label key={name}>
                  {label}
                  {Array.isArray(config) ? (
                    <select
                      required
                      name={name}
                      defaultValue={data[name] ?? ""}
                    >
                      <option value="">Select</option>
                      {config.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      name={name}
                      defaultValue={data[name]}
                      {...config}
                    />
                  )}
                </label>
              ))}
          </div>
          {alert}
          <div className="row controls">
            <button disabled={busy}>Save {singular}</button>
            <Link to={"/" + kind}>Cancel</Link>
          </div>
        </form>
      </section>
    );
  }
  return (
    <>
      <Header title={(id ? "Edit " : "New ") + singular} />
      {id ? <Load path={path}>{form}</Load> : form({})}
    </>
  );
}
