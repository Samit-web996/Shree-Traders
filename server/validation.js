import { z } from "zod";
import { states } from "../shared/states.js";
export const id = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid record ID")
  .toLowerCase();
const name = z.string().trim().min(1).max(120);
const quantity = z.int().min(0).max(1000000);
const price = z.number().positive().max(1000000).multipleOf(0.01);
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const login = z.strictObject({
  email,
  password: z.string().min(1).max(72),
});
export const customer = z
  .strictObject({
    name,
    phone: z.string().regex(/^\d{10}$/, "Enter a 10-digit phone number"),
    email,
    address: z.string().trim().min(1).max(500),
    state: z.enum(Object.values(states)),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/,
        "Invalid GSTIN format",
      ),
  })
  .refine(
    (c) => states[c.gstin.slice(0, 2)] === c.state,
    "GSTIN state code does not match billing state",
  );
export const product = z.strictObject({
  sku: z.string().trim().min(1).max(50).toUpperCase(),
  name,
  unit: z.enum(["Pcs", "Kg", "Box"]),
  price,
  gst: z.literal([0, 5, 12, 18, 28]),
  opening: quantity,
  reorder: quantity,
});
export const draft = z.strictObject({
  customer: id,
  items: z
    .array(
      z.strictObject({ product: id, quantity: quantity.min(1), rate: price }),
    )
    .min(1)
    .max(50)
    .refine(
      (lines) => new Set(lines.map((l) => l.product)).size === lines.length,
      "Each product must appear once",
    ),
});
export const query = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  q: z.string().trim().max(100).default(""),
  ...Object.fromEntries(
    ["state", "unit", "type", "status"].map((k) => [
      k,
      name.optional().or(z.literal("")),
    ]),
  ),
});
