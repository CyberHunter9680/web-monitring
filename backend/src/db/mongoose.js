import mongoose from "mongoose";
import { env } from "../config/env.js";

let mongoEnabled = false;

export const connectToDatabase = async () => {
  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 3000
    });
    mongoEnabled = true;
    console.log("MongoDB connected");
  } catch (error) {
    mongoEnabled = false;
    console.warn("MongoDB unavailable, falling back to in-memory storage");
  }
};

export const isMongoEnabled = () => mongoEnabled;

