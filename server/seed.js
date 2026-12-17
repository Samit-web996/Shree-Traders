import mongoose from "mongoose";
import { connect } from "./app.js";
import { seed } from "./fixtures.js";
try {
  await connect();
  await seed();
  console.log("Demo data ready");
} finally {
  await mongoose.disconnect();
}
