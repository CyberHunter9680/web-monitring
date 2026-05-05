import path from "node:path";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import exportRoutes from "./routes/exportRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import predictRoutes from "./routes/predictRoutes.js";
import scanRoutes from "./routes/scanRoutes.js";
import autoScanRoutes from "./routes/autoScanRoutes.js";
import { env } from "./config/env.js";

export const createApp = () => {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: false
    })
  );
  app.use(
    cors({
      origin: env.frontendOrigin,
      methods: ["GET", "POST", "DELETE", "PATCH", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"]
    })
  );
  app.use((request, response, next) => {
    response.header("Access-Control-Allow-Origin", env.frontendOrigin);
    response.header("Access-Control-Allow-Methods", "GET,POST,DELETE,PATCH,OPTIONS");
    response.header("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (request.method === "OPTIONS") {
      return response.sendStatus(204);
    }

    next();
  });
  app.use(morgan("dev"));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(
    "/api",
    rateLimit({
      windowMs: 60 * 1000,
      max: 120
    })
  );

  app.use("/storage", express.static(path.join(process.cwd(), "storage")));
  app.use("/api", healthRoutes);
  app.use("/api", scanRoutes);
  app.use("/api", exportRoutes);
  app.use("/api", predictRoutes);
  app.use("/api", autoScanRoutes);

  app.use((error, _request, response, _next) => {
    const status = error.name === "ZodError" ? 400 : 500;
    response.status(status).json({
      success: false,
      message: error.message || "Unexpected server error",
      issues: error.issues || []
    });
  });

  return app;
};
