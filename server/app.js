import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { ZodError } from "zod";
import path from "node:path";
import { api } from "./routes/index.js";
export const app = express();
app.use(helmet(), express.json({ limit: "100kb" }));
app.use("/api", api, (_req, res) =>
  res.status(404).json({ message: "Unknown endpoint" }),
);
app.use(express.static("client/dist"));
app.get("/{*path}", (_req, res) =>
  res.sendFile(path.resolve("client/dist/index.html")),
);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError)
    return res
      .status(422)
      .json({
        message: err.issues
          .map((i) => [i.path.join("."), i.message].filter(Boolean).join(" - "))
          .join(", "),
      });
  if (err.code === 11000)
    return res
      .status(409)
      .json({ message: "Duplicate " + Object.keys(err.keyPattern || {})[0] });
  if (err.public) return res.status(err.status).json({ message: err.message });
  if (err.status === 400 || err.status === 413)
    return res.status(err.status).json({ message: "Invalid request body" });
  console.error(err.name, err.code);
  res.status(500).json({ message: "Unable to complete the request" });
});
export async function connect() {
  if (!process.env.MONGO_URI) throw Error("Set MONGO_URI");
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 8000,
  });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
export async function serve() {
  if (!(process.env.JWT_SECRET?.length >= 32))
    throw Error("Set JWT_SECRET to at least 32 random characters");
  await connect();
  const port = Number(process.env.PORT || 4000);
  return app.listen(port, "127.0.0.1", () =>
    console.log("Open http://127.0.0.1:" + port),
  );
}
