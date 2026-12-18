import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { app, connect } from "../server/app.js";
import { seed } from "../server/fixtures.js";
import { calculate } from "../shared/tax.js";
import { randomBytes } from "node:crypto";
let db, server, admin, sales, customer, first, second;
async function request(
  path,
  method = "GET",
  data,
  token = admin,
  status = 200,
) {
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/" + path,
    {
      method,
      headers: {
        authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    },
  );
  const body = await response.json();
  if (status)
    assert.equal(response.status, status, path + " " + JSON.stringify(body));
  return status ? body : response.status;
}
before(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGO_URI = db.getUri("tests");
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  await connect();
  await seed();
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const login = async (name) =>
    (
      await request("login", "POST", {
        email: name + "@shree.test",
        password: "Demo-" + name + "-26!",
      })
    ).token;
  admin = await login("admin");
  sales = await login("sales");
  customer = (await request("customers?q=Malwa")).items[0]._id;
  first = (await request("products?q=ST-101")).items[0]._id;
  second = (await request("products?q=ST-102")).items[0]._id;
});
after(async () => {
  server?.close();
  await mongoose.disconnect();
  await db?.stop();
});
test("GST split, odd paisa and IGST", () => {
  const items = [{ quantity: 1, rate: 1, gst: 5 }];
  const local = calculate(items, "Madhya Pradesh");
  assert.deepEqual(
    [local.cgst, local.sgst, local.igst, local.total],
    [0.02, 0.03, 0, 1.05],
  );
  assert.equal(calculate(items, "Goa").igst, 0.05);
});
test("API access and paginated master operations", async () => {
  await request("orders", "GET", undefined, "invalid", 401);
  await request(
    "login",
    "POST",
    { email: "admin@shree.test", password: "wrong" },
    null,
    401,
  );
  assert.equal((await request("customers?limit=1&page=2")).total, 5);
  assert.equal((await request("products?limit=1")).total, 10);
  const buyer = {
    name: "Retail",
    email: "shop@example.com",
    phone: "9876543210",
    address: "Panaji",
    state: "Goa",
    gstin: "23ABCDE1234F1Z5",
  };
  await request("customers", "POST", buyer, sales, 422);
  buyer.gstin = "30ABCDE1234F1Z5";
  const product = {
    sku: "a",
    unit: "Kg",
    name: "Test",
    price: 12.34,
    gst: 5,
    opening: 10,
    reorder: 10,
  };
  for (const [path, data] of [
    ["customers", buyer],
    ["products", product],
  ]) {
    const created = await request(path, "POST", data, sales, 201);
    const url = path + "/" + created._id;
    if (path === "products") {
      await request(path, "POST", data, sales, 409);
      delete data.opening;
      await request(url, "PUT", { ...data, stock: 100 }, admin, 422);
    }
    await request(url, "PUT", { ...data, name: "Updated" }, sales);
    assert.equal((await request(url)).name, "Updated");
    await request(url, "DELETE", undefined, sales, 403);
    await request(url, "DELETE");
    await request(url, "GET", undefined, admin, 404);
  }
});
const line = (product, quantity) => ({ product, quantity, rate: 100 });
const draft = async (items) =>
  "orders/" +
  (await request("orders", "POST", { customer, items }, sales, 201))._id;
const stock = async (id) => (await request("products/" + id)).stock;
test("multi-line rollback, revision and reversal", async () => {
  await request(
    "orders",
    "POST",
    { customer, items: [line(first, 1), line(first, 1)] },
    admin,
    422,
  );
  const path = await draft([line(first, 1), line(second, 14)]);
  assert.match(
    (await request(path + "/confirm", "POST", undefined, sales, 409)).message,
    /Rice/,
  );
  assert.equal(await stock(first), 5);
  await request(path, "PUT", {
    customer,
    items: [line(first, 1), line(second, 2)],
  });
  assert.equal(
    (await request(path + "/confirm", "POST", undefined, sales)).total,
    328,
  );
  await request(path + "/cancel", "POST", undefined, sales, 403);
  for (const token of [admin, sales]) {
    const order = await request(path, "GET", undefined, token);
    assert.equal(order.status, "Confirmed");
    assert.equal(order.confirmedBy, "sales@shree.test");
    assert.equal((await request("dashboard", "GET", undefined, token)).sales, 328);
  }
  assert.equal(await stock(first), 4);
  assert.equal(await stock(second), 11);
  await request(path + "/cancel", "POST");
  assert.equal((await request(path, "GET", undefined, sales)).status, "Cancelled");
  await request(path + "/cancel", "POST", undefined, admin, 409);
  assert.equal(await stock(second), 13);
  const ledger = await request("products/" + first + "/ledger");
  assert.deepEqual(
    ledger.items.map((i) => i.balance),
    [5, 4, 5],
  );
  assert.equal((await request("dashboard")).sales, 0);
});
test("competing sales cannot oversell and invoicing locks the winner", async () => {
  const items = [line(first, 4)];
  const paths = [await draft(items), await draft(items)];
  const results = await Promise.all(
    paths.map((p) => request(p + "/confirm", "POST", undefined, sales, 0)),
  );
  assert.deepEqual([...results].sort(), [200, 409]);
  assert.equal(await stock(first), 1);
  const path = paths[results.indexOf(200)];
  const invoice = await request(path + "/invoice", "POST");
  assert.match(invoice.invoiceNumber, /^INV-\d{4}-0001$/);
  assert.match(invoice.number, /^SO-\d{4}-\d{4}$/);
  for (const action of ["cancel", "invoice", "confirm"])
    await request(path + "/" + action, "POST", undefined, admin, 409);
  await request(path, "PUT", { customer, items }, admin, 409);
  const report = await request("dashboard");
  assert.equal(report.sales, 472);
  assert.equal(report.top[0].quantity, 4);
  assert.equal(report.counts.Invoiced, 1);
  assert.ok(report.low.some((p) => p._id === first));
});
