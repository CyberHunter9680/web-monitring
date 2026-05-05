import dotenv from "dotenv";

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || "mongodb://localhost:27017/webscanner",
  aiServiceUrl: process.env.AI_SERVICE_URL || "http://127.0.0.1:8000",
  scanCacheTtlSeconds: Number(process.env.SCAN_CACHE_TTL_SECONDS || 1800),
  scanConcurrency: Number(process.env.SCAN_CONCURRENCY || 10),
  enableScreenshots: process.env.ENABLE_SCREENSHOTS !== "false",
  puppeteerHeadless: process.env.PUPPETEER_HEADLESS !== "false",
  frontendOrigin: process.env.FRONTEND_ORIGIN || "*",
  backendUrl: process.env.BACKEND_URL || "http://localhost:5000"
};
