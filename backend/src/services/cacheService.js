import NodeCache from "node-cache";
import { env } from "../config/env.js";

export const scanCache = new NodeCache({
  stdTTL: env.scanCacheTtlSeconds,
  checkperiod: Math.max(60, Math.floor(env.scanCacheTtlSeconds / 2))
});

