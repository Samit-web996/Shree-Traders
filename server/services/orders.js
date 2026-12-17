import mongoose from "mongoose";
import {
  Product,
  Customer,
  Order,
  Counter,
  Movement,
} from "../models/index.js";
import { calculate } from "../../shared/tax.js";
export function check(condition, message, status = 409) {
  if (!condition)
    throw Object.assign(new Error(message), { status, public: true });
}
export const transaction = (fn) => mongoose.connection.transaction(fn);
const indiaNow = () => new Date(Date.now() + 19800000);
async function nextNumber(prefix, session) {
  const key = prefix + "-" + indiaNow().getUTCFullYear();
  const counter = await Counter.findByIdAndUpdate(
    key,
    { $inc: { value: 1 } },
    { upsert: true, new: true, session },
  );
  return key + "-" + String(counter.value).padStart(4, "0");
}
async function record(product, type, delta, reference, user, session) {
  await Movement.create(
    [
      {
        product: product._id,
        type,
        sequence: product.sequence,
        in: Math.max(0, delta),
        out: Math.max(0, -delta),
        balance: product.stock,
        reference,
        user,
      },
    ],
    { session },
  );
}
export function openProduct(data, user) {
  return transaction(async (session) => {
    const [product] = await Product.create([{ ...data, stock: data.opening }], {
      session,
    });
    await record(product, "Opening", data.opening, product.sku, user, session);
    return product;
  });
}
async function findOrder(id, session) {
  const order = await Order.findById(id).session(session);
  check(order, "Order not found", 404);
  return order;
}
export function saveDraft(id, data, user) {
  return transaction(async (session) => {
    const order = id
      ? await findOrder(id, session)
      : new Order({
          createdBy: user,
          status: "Draft",
          number: await nextNumber("SO", session),
        });
    check(order.status === "Draft", "Only drafts can be edited");
    const buyer = await Customer.findOne({
      _id: data.customer,
      archived: false,
    })
      .session(session)
      .lean();
    check(buyer, "Select an active customer", 422);
    const products = await Product.find({
      _id: { $in: data.items.map((i) => i.product) },
      archived: false,
    }).session(session);
    const lines = data.items.map((item) => {
      const p = products.find((p) => p.id === item.product);
      check(p, "Select active products", 422);
      return { ...item, sku: p.sku, name: p.name, unit: p.unit, gst: p.gst };
    });
    order.set({ customer: buyer._id, buyer, ...calculate(lines, buyer.state) });
    return order.save({ session });
  });
}
async function moveStock(order, sale, user, session) {
  for (const item of order.items) {
    const delta = sale ? -item.quantity : item.quantity;
    const filter = { _id: item.product };
    if (sale)
      Object.assign(filter, {
        stock: { $gte: item.quantity },
        archived: false,
      });
    const p = await Product.findOneAndUpdate(
      filter,
      { $inc: { stock: delta, sequence: 1 } },
      { new: true, session },
    );
    check(
      p,
      "Insufficient stock or inactive product: " +
        item.name +
        " (" +
        item.sku +
        "), required " +
        item.quantity,
    );
    await record(
      p,
      sale ? "Sale" : "Reversal",
      delta,
      order.number,
      user,
      session,
    );
  }
}
export function transition(id, action, user) {
  return transaction(async (session) => {
    const order = await findOrder(id, session);
    const confirmed = order.status === "Confirmed";
    if (action === "confirm") {
      check(order.status === "Draft", "Only drafts can be confirmed");
      check(
        await Customer.exists({ _id: order.customer, archived: false }).session(
          session,
        ),
        "Customer is inactive",
      );
      await moveStock(order, true, user.email, session);
      order.set({
        status: "Confirmed",
        confirmedBy: user.email,
        confirmedAt: new Date(),
      });
    } else if (action === "cancel") {
      check(confirmed || order.status === "Draft", "Cannot cancel this order");
      if (confirmed) {
        check(user.role === "Admin", "Admin access required", 403);
        await moveStock(order, false, user.email, session);
      }
      order.set({
        status: "Cancelled",
        cancelledBy: user.email,
        cancelledAt: new Date(),
      });
    } else {
      check(
        action === "invoice" && confirmed,
        "Only confirmed orders can be invoiced",
      );
      order.set({
        status: "Invoiced",
        invoicedBy: user.email,
        invoicedAt: new Date(),
        invoiceNumber: await nextNumber("INV", session),
      });
    }
    return order.save({ session });
  });
}
export async function dashboard() {
  const now = indiaNow();
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 19800000,
  );
  const sold = { $match: { status: { $in: ["Confirmed", "Invoiced"] } } };
  const [result] = await Order.aggregate([
    {
      $facet: {
        counts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        sales: [
          sold,
          { $match: { confirmedAt: { $gte: start } } },
          {
            $group: {
              _id: null,
              total: { $sum: { $round: [{ $multiply: ["$total", 100] }] } },
            },
          },
        ],
        top: [
          sold,
          { $unwind: "$items" },
          {
            $group: {
              _id: "$items.product",
              name: { $last: "$items.name" },
              quantity: { $sum: "$items.quantity" },
            },
          },
          { $sort: { quantity: -1, name: 1 } },
          { $limit: 5 },
        ],
      },
    },
  ]);
  const low = await Product.find({
    archived: false,
    $expr: { $lte: ["$stock", "$reorder"] },
  }).sort({ stock: 1 });
  return {
    sales: (result.sales[0]?.total || 0) / 100,
    counts: Object.fromEntries(
      result.counts.map((row) => [row._id, row.count]),
    ),
    top: result.top,
    low,
  };
}
