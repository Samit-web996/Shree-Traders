import bcrypt from "bcryptjs";
import { Customer, User, Product } from "./models/index.js";
import { openProduct } from "./services/orders.js";
import { states } from "../shared/states.js";
export async function seed() {
  for (const [name, role] of [
    ["admin", "Admin"],
    ["sales", "Sales User"],
  ]) {
    const email = name + "@shree.test";
    if (!(await User.exists({ email })))
      await User.create({
        email,
        role,
        password: await bcrypt.hash("Demo-" + name + "-26!", 12),
      });
  }
  for (const [i, name] of [
    "Malwa Mart",
    "Kaveri Retail",
    "Aravali Stores",
    "Vindhya Bazaar",
    "Deccan Wholesale",
  ].entries()) {
    const code = ["23", "29", "08", "23", "27"][i];
    const email = "buyer" + i + "@example.com";
    if (!(await Customer.exists({ email })))
      await Customer.create({
        name,
        email,
        address:
          10 +
          i +
          " Market Road, " +
          ["Indore", "Mysuru", "Jaipur", "Bhopal", "Pune"][i],
        state: states[code],
        phone: "900000000" + i,
        gstin: code + "ABCDE123" + i + "F1Z5",
      });
  }
  for (const [i, name] of [
    "Packing tape",
    "Rice",
    "Paper cups",
    "Wheat flour",
    "Ball pens",
    "Cartons",
    "Notebooks",
    "Soap",
    "Tea",
    "Sugar",
  ].entries()) {
    const sku = "ST-" + (101 + i);
    if (!(await Product.exists({ sku })))
      await openProduct(
        {
          sku,
          name,
          unit: [
            "Pcs",
            "Kg",
            "Box",
            "Kg",
            "Box",
            "Pcs",
            "Pcs",
            "Box",
            "Kg",
            "Kg",
          ][i],
          opening: 5 + i * 8,
          reorder: 15,
          price: 25 + i * 12,
          gst: [18, 5, 12, 5, 18, 12, 12, 18, 5, 0][i],
        },
        "admin@shree.test",
      );
  }
}
