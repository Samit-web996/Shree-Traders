import { app, connect } from "../server/app.js";

let connection;

export default async function handler(req, res) {
  try {
    process.env.MONGO_URI ||= process.env.MONGODB_URI || "";
    if (!(process.env.JWT_SECRET?.length >= 32)) {
      throw new Error("Missing JWT configuration");
    }
    connection ??= connect().catch((error) => {
      connection = undefined;
      throw error;
    });
    await connection;
  } catch {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ message: "Database or authentication configuration unavailable" }));
  }
  return app(req, res);
}
