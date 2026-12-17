import mongoose from "mongoose";
import { states } from "../../shared/states.js";
const { Schema } = mongoose;
const required = { type: String, required: true, trim: true };
const amount = { type: Number, min: 0, required: true };
const ref = (name) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required: true,
});
const model = (name, fields) =>
  mongoose.model(name, new Schema(fields, { timestamps: true }));
export const User = model("User", {
  email: { ...required, unique: true },
  password: required,
  role: { ...required, enum: ["Admin", "Sales User"] },
});
const customer = {
  name: required,
  phone: required,
  email: required,
  address: required,
  state: { ...required, enum: Object.values(states) },
  gstin: { ...required, match: /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/ },
};
export const Customer = model("Customer", {
  ...customer,
  archived: { type: Boolean, default: false },
});
const product = {
  sku: required,
  name: required,
  unit: { ...required, enum: ["Pcs", "Kg", "Box"] },
  gst: { ...amount, enum: [0, 5, 12, 18, 28] },
};
export const Product = model("Product", {
  ...product,
  sku: { ...required, unique: true },
  price: amount,
  opening: amount,
  reorder: amount,
  stock: amount,
  sequence: { type: Number, default: 0 },
  archived: { type: Boolean, default: false },
});
const totals = {
  base: amount,
  cgst: amount,
  sgst: amount,
  igst: amount,
  total: amount,
};
export const statuses = ["Draft", "Confirmed", "Invoiced", "Cancelled"];
export const Order = model("Order", {
  number: { ...required, unique: true },
  invoiceNumber: { type: String, unique: true, sparse: true },
  customer: ref("Customer"),
  buyer: customer,
  items: [
    {
      ...product,
      product: ref("Product"),
      quantity: { ...amount, min: 1 },
      rate: amount,
      ...totals,
    },
  ],
  ...totals,
  status: { ...required, enum: statuses, index: true },
  createdBy: required,
  confirmedBy: String,
  cancelledBy: String,
  invoicedBy: String,
  confirmedAt: Date,
  invoicedAt: Date,
  cancelledAt: Date,
});
export const Counter = model("Counter", { _id: String, value: Number });
const movement = new Schema(
  {
    product: ref("Product"),
    sequence: amount,
    type: { ...required, enum: ["Opening", "Sale", "Reversal"] },
    in: amount,
    out: amount,
    balance: amount,
    reference: required,
    user: required,
  },
  { timestamps: true },
);
movement.index({ product: 1, sequence: 1 }, { unique: true });
export const Movement = mongoose.model("Movement", movement);
