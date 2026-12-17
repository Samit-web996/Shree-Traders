import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { User } from "../models/index.js";
import { login } from "../validation.js";
import { check } from "../services/orders.js";
export async function signIn(req, res) {
  const data = login.parse(req.body);
  const user = await User.findOne({ email: data.email });
  check(
    user && (await bcrypt.compare(data.password, user.password)),
    "Incorrect email or password",
    401,
  );
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: "8h",
  });
  res.json({ token, email: user.email, role: user.role });
}
export async function authenticate(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(
      req.get("authorization")?.match(/^Bearer (.+)$/i)?.[1],
      process.env.JWT_SECRET,
      { algorithms: ["HS256"] },
    );
  } catch {
    return res.status(401).json({ message: "Please sign in again" });
  }
  req.user = await User.findById(payload.sub).select("email role");
  check(req.user, "Account unavailable", 401);
  next();
}
export function admin(req, res, next) {
  check(req.user.role === "Admin", "Admin access required", 403);
  next();
}
