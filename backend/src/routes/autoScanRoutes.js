import { Router } from "express";
import {
  startAutoScan,
  stopAutoScan,
  addUrlsToQueue,
  resetAutoScan,
  getStatus,
  autoScanEvents
} from "../services/autoScanService.js";

const router = Router();

// Start auto scan
router.post("/auto-scan/start", async (req, res, next) => {
  try {
    const result = await startAutoScan();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Stop auto scan
router.post("/auto-scan/stop", async (req, res, next) => {
  try {
    const result = await stopAutoScan();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Get current status
router.get("/auto-scan/status", (req, res) => {
  res.json({ success: true, ...getStatus() });
});

// Add URLs to queue
router.post("/auto-scan/add-urls", async (req, res, next) => {
  try {
    const { urls } = req.body;
    if (!Array.isArray(urls) || !urls.length) {
      return res.status(400).json({ success: false, message: "urls array required" });
    }
    const result = await addUrlsToQueue(urls);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Reset everything
router.post("/auto-scan/reset", async (req, res, next) => {
  try {
    const result = await resetAutoScan();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// SSE live progress stream
router.get("/auto-scan/progress", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const send = (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  // Send current state immediately
  send(getStatus());

  const listener = (data) => send(data);
  autoScanEvents.on("update", listener);

  // Heartbeat every 15s to keep connection alive
  const heartbeat = setInterval(() => {
    res.write(`: heartbeat\n\n`);
  }, 15000);

  req.on("close", () => {
    clearInterval(heartbeat);
    autoScanEvents.off("update", listener);
    res.end();
  });
});

export default router;
