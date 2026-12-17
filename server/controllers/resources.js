import { Product, Customer, Order, Movement } from "../models/index.js";
import {
  check,
  openProduct,
  saveDraft,
  transition,
  dashboard,
} from "../services/orders.js";
import * as schema from "../validation.js";
const recordId = (req) => schema.id.parse(req.params.id);
function list(model, fields, filter, scope = () => ({})) {
  return async (req, res) => {
    const params = schema.query.parse(req.query);
    const { page, limit, q } = params;
    const where = scope(req);
    if (params[filter]) where[filter] = params[filter];
    if (q) {
      const literal = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      where.$or = fields.map((key) => ({ [key]: literal }));
    }
    const sort =
      model === Movement ? { sequence: -1 } : { createdAt: -1, _id: -1 };
    const [items, total] = await Promise.all([
      model
        .find(where)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      model.countDocuments(where),
    ]);
    res.json({ items, total });
  };
}
function get(model, scope = {}) {
  return async (req, res) => {
    const record = await model.findOne({ _id: recordId(req), ...scope });
    check(record, "Record not found", 404);
    res.json(record);
  };
}
export function master(model) {
  const products = model === Product;
  const validator = products ? schema.product : schema.customer;
  const active = { archived: false };
  return {
    list: list(
      model,
      products ? ["name", "sku"] : ["name", "phone"],
      products ? "unit" : "state",
      () => ({ ...active }),
    ),
    get: get(model, active),
    create: async (req, res) => {
      const data = validator.parse(req.body);
      res
        .status(201)
        .json(
          products
            ? await openProduct(data, req.user.email)
            : await Customer.create(data),
        );
    },
    change: async (req, res) => {
      const remove = req.method === "DELETE";
      const data = remove
        ? { archived: true }
        : (products ? validator.omit({ opening: true }) : validator).parse(
            req.body,
          );
      const record = await model.findOneAndUpdate(
        { _id: recordId(req), ...active },
        { $set: data },
        { new: true, runValidators: true },
      );
      check(record, "Record not found", 404);
      res.json(record);
    },
  };
}
export const ledger = list(Movement, ["reference", "user"], "type", (req) => ({
  product: recordId(req),
}));
export const orders = list(
  Order,
  ["number", "buyer.name", "invoiceNumber"],
  "status",
);
export const detail = get(Order);
export const save = async (req, res) => {
  const id = req.params.id && recordId(req);
  res
    .status(id ? 200 : 201)
    .json(await saveDraft(id, schema.draft.parse(req.body), req.user.email));
};
export const act = (action) => async (req, res) =>
  res.json(await transition(recordId(req), action, req.user));
export const summary = async (req, res) => res.json(await dashboard());
