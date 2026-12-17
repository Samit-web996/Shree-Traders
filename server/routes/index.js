import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { Product, Customer } from "../models/index.js";
import { signIn, authenticate, admin } from "../controllers/auth.js";
import * as handlers from "../controllers/resources.js";
export const api = Router();
api.post(
  "/login",
  rateLimit({
    windowMs: 600000,
    limit: 20,
    skipSuccessfulRequests: true,
    message: { message: "Too many attempts. Try again later." },
  }),
  signIn,
);
api.use(authenticate);
for (const [path, model] of [
  ["/customers", Customer],
  ["/products", Product],
]) {
  const actions = handlers.master(model);
  api.route(path).get(actions.list).post(actions.create);
  api
    .route(path + "/:id")
    .get(actions.get)
    .put(actions.change)
    .delete(admin, actions.change);
}
api.get("/products/:id/ledger", handlers.ledger);
api.route("/orders").get(handlers.orders).post(handlers.save);
api.route("/orders/:id").get(handlers.detail).put(handlers.save);
for (const action of ["confirm", "cancel", "invoice"])
  api.post("/orders/:id/" + action, handlers.act(action));
api.get("/dashboard", handlers.summary);
