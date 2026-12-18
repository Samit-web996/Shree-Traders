import React, { useState, useContext } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ToWords } from "to-words";
import { Trash2, Printer } from "lucide-react";
import { calculate } from "../shared/tax";
import {
  api,
  Session,
  Load,
  Header,
  Status,
  Table,
  money,
  date,
  useAction,
} from "./common";
async function all(kind) {
  const records = [];
  for (let page = 1; ; page++) {
    const { items, total } = await api(kind + "?limit=100&page=" + page);
    records.push(...items);
    if (!items.length || records.length >= total) return records;
  }
}
async function options(path) {
  const [customers, products, order] = await Promise.all([
    all("customers"),
    all("products"),
    path === "new" ? {} : api(path),
  ]);
  return { customers, products, order };
}
export function Editor() {
  const { id } = useParams();
  return (
    <>
      <Header title={id ? "Edit draft" : "New order"} />
      <Load path={id ? "orders/" + id : "new"} load={options}>
        {(data) =>
          data.order.status && data.order.status !== "Draft" ? (
            <p role="alert">Only draft orders can be edited.</p>
          ) : !data.products.length || !data.customers.length ? (
            <p>
              Add a <Link to="/customers/new">customer</Link> and a{" "}
              <Link to="/products/new">product</Link> before creating an order.
            </p>
          ) : (
            <Draft {...data} />
          )
        }
      </Load>
    </>
  );
}
function Totals({ order }) {
  return (
    <dl>
      {Object.entries({
        Subtotal: "base",
        CGST: "cgst",
        SGST: "sgst",
        IGST: "igst",
        "Grand total": "total",
      }).map(([label, key]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{money(order[key])}</dd>
        </div>
      ))}
    </dl>
  );
}
function Draft({ customers, products, order }) {
  const go = useNavigate(),
    { busy, run, alert } = useAction();
  const empty = { product: "", quantity: 1, rate: "" };
  const lookup = new Map(products.map((p) => [p._id, p]));
  const [customer, choose] = useState(order.customer || "");
  const [items, set] = useState(
    order.items?.map(({ product, quantity, rate }) => ({
      product,
      quantity,
      rate,
    })) || [empty],
  );
  const buyer = customers.find((c) => c._id === customer);
  function update(i, patch) {
    set(items.map((item, j) => (i === j ? { ...item, ...patch } : item)));
  }
  const totals = calculate(
    items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      rate: Number(item.rate),
      gst: lookup.get(item.product)?.gst || 0,
    })),
    buyer?.state || "",
  );
  function save(e) {
    e.preventDefault();
    run(async () => {
      if (!buyer || items.some((item) => !lookup.has(item.product)))
        throw Error("Select an active customer and products.");
      const body = {
        customer,
        items: items.map(({ product, quantity, rate }) => ({
          product,
          quantity: Number(quantity),
          rate: Number(rate),
        })),
      };
      const saved = await api(
        order._id ? "orders/" + order._id : "orders",
        order._id ? "PUT" : "POST",
        body,
      );
      go("/orders/" + saved._id);
    });
  }
  return (
    <section>
      <form onSubmit={save}>
        <label>
          Customer
          <select
            name="customer"
            value={customer}
            required
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Select customer</option>
            {customers.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} · {c.state} · {c.phone}
              </option>
            ))}
          </select>
        </label>
        {items.map(({ product, quantity, rate }, i) => (
          <div className="line" key={i}>
            <label>
              Product
              <select
                required
                name="product"
                value={product}
                onChange={(e) => {
                  const value = e.target.value;
                  update(i, {
                    product: value,
                    rate: lookup.get(value)?.price ?? "",
                  });
                }}
              >
                <option value="">Select product</option>
                {products.map((p) => (
                  <option
                    key={p._id}
                    value={p._id}
                    disabled={items.some(
                      (item, j) => j !== i && item.product === p._id,
                    )}
                  >
                    {p.name} · {p.sku} · {p.stock} {p.unit}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity
              <input
                name="quantity"
                required
                type="number"
                min="1"
                max="1000000"
                value={quantity}
                onChange={(e) => update(i, { quantity: e.target.value })}
              />
            </label>
            <label>
              Rate (₹)
              <input
                name="rate"
                required
                type="number"
                min=".01"
                max="1000000"
                step=".01"
                value={rate}
                onChange={(e) => update(i, { rate: e.target.value })}
              />
            </label>
            <div>
              GST {totals.items[i].gst}%<br />
              <b>{money(totals.items[i].total)}</b>
            </div>
            <button
              title="Remove item"
              type="button"
              className="secondary"
              disabled={items.length === 1}
              onClick={() => set(items.filter((_, j) => i !== j))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="secondary"
          disabled={items.length >= Math.min(products.length, 50)}
          onClick={() => set([...items, empty])}
        >
          Add item
        </button>
        <Totals order={totals} />
        {alert}
        <div className="row controls">
          <button disabled={busy}>Save draft</button>
          <Link to="/orders">Cancel</Link>
        </div>
      </form>
    </section>
  );
}
export function Order() {
  const { id } = useParams(),
    [version, set] = useState(0);
  const path = "orders/" + id;
  const { busy, run, alert } = useAction(),
    admin = useContext(Session).role === "Admin";
  function action(key, label) {
    return (
      <button
        disabled={busy}
        className={key === "cancel" ? "danger" : ""}
        onClick={() =>
          confirm(label + "?") &&
          run(async () => {
            await api(path + "/" + key, "POST", {});
            set(version + 1);
          })
        }
      >
        {label}
      </button>
    );
  }
  return (
    <Load key={version} path={path}>
      {(order) => {
        const { buyer, status, invoiceNumber, items } = order;
        return (
          <>
            <Header title={invoiceNumber ? "Tax invoice" : order.number}>
              {status === "Draft" && (
                <>
                  <Link to={"/" + path + "/edit"}>Edit draft</Link>
                  {action("confirm", "Confirm order")}
                </>
              )}
              {(status === "Draft" || (admin && status === "Confirmed")) &&
                action("cancel", "Cancel order")}
              {status === "Confirmed" && action("invoice", "Generate invoice")}
              {invoiceNumber && (
                <button onClick={() => window.print()}>
                  <Printer />
                  Print invoice
                </button>
              )}
            </Header>
            {status === "Confirmed" && !admin && (
              <p className="sub">
                Only an admin can cancel this confirmed order. Once invoiced,
                the order cannot be cancelled.
              </p>
            )}
            {alert}
            <section>
              <div className="row">
                <Status value={status} />
                <b>{invoiceNumber}</b>
                {order.number} · {date(order.invoicedAt || order.createdAt)}
              </div>
              <div className="grid parties">
                <div>
                  <small>Seller</small>
                  <h2>Shree Traders</h2>Indore, Madhya Pradesh
                  <br />
                  GSTIN 23ABCDE1234F1Z5
                </div>
                <div>
                  <small>Bill to</small>
                  <h2>{buyer.name}</h2>
                  {buyer.address}, {buyer.state}
                  <br />
                  GSTIN {buyer.gstin}
                  <br />
                  {buyer.phone} · {buyer.email}
                </div>
              </div>
              <Table
                headers={[
                  "Product",
                  "Qty",
                  "Rate",
                  "Taxable",
                  "GST",
                  "CGST",
                  "SGST",
                  "IGST",
                  "Total",
                ]}
                rows={items.map((r) => [
                  <>
                    {r.name}
                    <div className="sub">{r.sku}</div>
                  </>,
                  r.quantity + " " + r.unit,
                  money(r.rate),
                  money(r.base),
                  r.gst + "%",
                  money(r.cgst),
                  money(r.sgst),
                  money(r.igst),
                  money(r.total),
                ])}
              />
              <Totals order={order} />
              {invoiceNumber && (
                <b>
                  {new ToWords({ localeCode: "en-IN" }).convert(order.total, {
                    currency: true,
                  })}
                </b>
              )}
            </section>
          </>
        );
      }}
    </Load>
  );
}
