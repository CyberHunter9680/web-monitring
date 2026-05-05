import fs from "node:fs/promises";
import path from "node:path";
import { URL } from "node:url";

export const normalizeUrl = (input) => {
  if (!/^https?:\/\//i.test(input)) {
    return `https://${input.trim()}`;
  }
  return input.trim();
};

export const getHostname = (targetUrl) => {
  try {
    return new URL(targetUrl).hostname.replace(/^www\./, "");
  } catch {
    return targetUrl;
  }
};

export const ensureDirectory = async (dirPath) => {
  await fs.mkdir(dirPath, { recursive: true });
  return dirPath;
};

export const getStoragePath = (...segments) =>
  path.join(process.cwd(), "storage", ...segments);

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const safeNumber = (value, fallback = 0) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
};

export const websiteNameFromUrl = (targetUrl) => getHostname(targetUrl).split(".")[0];

