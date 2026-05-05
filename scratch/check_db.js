import mongoose from "mongoose";
import { ScanModel } from "./backend/src/models/Scan.js";
import { env } from "./backend/src/config/env.js";

async function check() {
  try {
    await mongoose.connect("mongodb://localhost:27017/webscanner");
    const count = await ScanModel.countDocuments();
    console.log("Scan count in MongoDB:", count);
    const scans = await ScanModel.find().limit(5);
    console.log("Sample scans:", scans);
    await mongoose.disconnect();
  } catch (err) {
    console.error("Error connecting to MongoDB:", err.message);
  }
}

check();
