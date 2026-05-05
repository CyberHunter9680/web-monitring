import fs from "node:fs/promises";
import { EventEmitter } from "node:events";
import { getStoragePath } from "./scanner/helpers.js";
import { scanUrl } from "../services/scanOrchestrator.js";
import { normalizeUrl, getHostname } from "./scanner/helpers.js";

const STATE_FILE = () => getStoragePath("auto_scan_state.json");

// ---------------------------------------------------------------------------
// Seed list — only used when queue is empty and no external links available
// ---------------------------------------------------------------------------
const SEED_URLS = [
  "https://www.amazon.in", "https://www.flipkart.com", "https://www.myntra.com",
  "https://www.paytm.com", "https://www.zerodha.com", "https://www.groww.in",
  "https://www.naukri.com", "https://www.indiamart.com", "https://www.justdial.com",
  "https://www.tradeindia.com", "https://www.exportersindia.com", "https://www.sulekha.com",
  "https://www.shopclues.com", "https://www.snapdeal.com", "https://www.meesho.com",
  "https://www.nykaa.com", "https://www.ajio.com", "https://www.lenskart.com",
  "https://www.pepperfry.com", "https://www.bigbasket.com", "https://www.zomato.com",
  "https://www.swiggy.com", "https://www.ola.money", "https://www.policybazaar.com",
  "https://www.bankbazaar.com", "https://www.moneycontrol.com", "https://www.livemint.com",
  "https://www.ndtv.com", "https://www.thehindu.com", "https://www.hindustantimes.com",
  "https://www.timesofindia.com", "https://www.economictimes.com", "https://www.bbc.co.uk",
  "https://www.reuters.com", "https://www.aljazeera.com", "https://www.cnbc.com",
  "https://www.techcrunch.com", "https://www.wired.com", "https://www.engadget.com",
  "https://www.theverge.com", "https://www.digitalocean.com", "https://www.hostinger.com",
  "https://www.godaddy.com", "https://www.namecheap.com", "https://www.bluehost.com",
  "https://www.siteground.com", "https://www.wix.com", "https://www.squarespace.com",
  "https://www.shopify.com", "https://www.wordpress.com"
];

// ---------------------------------------------------------------------------
// Trusted CDN / social domains — never add these to scanning queue
// ---------------------------------------------------------------------------
const SKIP_DOMAINS = new Set([
  "google.com", "googleapis.com", "gstatic.com", "googletagmanager.com",
  "facebook.com", "instagram.com", "twitter.com", "x.com", "linkedin.com",
  "youtube.com", "youtu.be", "tiktok.com", "pinterest.com", "reddit.com",
  "cloudflare.com", "cdn.jsdelivr.net", "unpkg.com", "cdnjs.cloudflare.com",
  "amazonaws.com", "azure.com", "akamaized.net", "fastly.net",
  "apple.com", "microsoft.com", "windows.com",
  "whatsapp.com", "telegram.org",
  "localhost", "127.0.0.1", "0.0.0.0"
]);

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
export const autoScanEvents = new EventEmitter();

let state = {
  status: "idle",
  queue: [],
  scannedSet: new Set(),
  lastScannedIndex: -1,
  currentUrl: null,
  nextUrl: null,
  totalScanned: 0,
  skipped: 0,
  discovered: 0,
  errors: []
};

let stopRequested = false;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const emit = () => autoScanEvents.emit("update", getStatus());

export const getStatus = () => ({
  status: state.status,
  currentUrl: state.currentUrl,
  nextUrl: state.nextUrl,
  totalScanned: state.totalScanned,
  skipped: state.skipped,
  discovered: state.discovered,
  queueSize: state.queue.length,
  lastScannedIndex: state.lastScannedIndex,
  errors: state.errors.slice(-5)
});

const isValidUrl = (url) => {
  try {
    const u = new URL(url);
    if (!["http:", "https:"].includes(u.protocol)) return false;
    const host = u.hostname.replace(/^www\./, "");
    if (SKIP_DOMAINS.has(host)) return false;
    if (u.pathname.match(/\.(css|js|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|pdf|zip)$/i)) return false;
    return true;
  } catch {
    return false;
  }
};

const normalizeAndClean = (url) => {
  try {
    const u = new URL(url);
    // Keep only origin + pathname (strip query/hash for dedup)
    return `${u.origin}${u.pathname === "/" ? "" : u.pathname}`.replace(/\/$/, "");
  } catch {
    return null;
  }
};

/** Inject newly discovered URLs into the queue, skipping already-seen ones */
const enqueueNew = (urls) => {
  let added = 0;
  for (const raw of urls) {
    if (!isValidUrl(raw)) continue;
    const clean = normalizeAndClean(raw);
    if (!clean) continue;
    if (state.scannedSet.has(clean)) continue;
    if (state.queue.includes(clean)) continue;
    state.queue.push(clean);
    state.discovered++;
    added++;
  }
  return added;
};

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------
const loadState = async () => {
  try {
    const raw = await fs.readFile(STATE_FILE(), "utf-8");
    const saved = JSON.parse(raw);

    state.scannedSet = new Set(saved.scannedSet || []);
    state.lastScannedIndex = saved.lastScannedIndex ?? -1;
    state.totalScanned = saved.totalScanned || 0;
    state.skipped = saved.skipped || 0;
    state.discovered = saved.discovered || 0;

    // Restore queue without already-scanned URLs
    const restoredQueue = (saved.queue || []).filter(u => !state.scannedSet.has(u));
    state.queue = restoredQueue;

    // If nothing left, re-seed
    if (state.queue.length === 0) {
      enqueueNew(SEED_URLS);
    }

    console.log(`[AutoScan] Restored: ${state.totalScanned} scanned, ${state.queue.length} queued`);
  } catch {
    // Fresh start
    state.scannedSet = new Set();
    state.queue = [];
    state.lastScannedIndex = -1;
    state.totalScanned = 0;
    state.skipped = 0;
    state.discovered = 0;
    enqueueNew(SEED_URLS);
    console.log(`[AutoScan] Fresh start with ${state.queue.length} seed URLs`);
  }
};

const saveState = async () => {
  try {
    await fs.writeFile(
      STATE_FILE(),
      JSON.stringify({
        scannedSet: [...state.scannedSet],
        queue: state.queue,
        lastScannedIndex: state.lastScannedIndex,
        totalScanned: state.totalScanned,
        skipped: state.skipped,
        discovered: state.discovered
      }),
      "utf-8"
    );
  } catch (err) {
    console.error("[AutoScan] Failed to save state:", err.message);
  }
};

// ---------------------------------------------------------------------------
// Main Engine
// ---------------------------------------------------------------------------
const runQueue = async () => {
  const DELAY_MS = 4000; // breathing time between scans

  while (!stopRequested) {
    // Auto-refill: if queue drops below 10, re-inject seeds not yet scanned
    if (state.queue.length < 10) {
      const added = enqueueNew(SEED_URLS);
      if (added > 0) {
        console.log(`[AutoScan] Queue low — re-seeded ${added} URLs`);
      }
      emit();
    }

    if (state.queue.length === 0) {
      // Nothing to scan — wait and retry
      await new Promise(r => setTimeout(r, 5000));
      continue;
    }

    const url = state.queue.shift();
    state.lastScannedIndex++;

    // Duplicate guard (double-check)
    const clean = normalizeAndClean(url) || url;
    if (state.scannedSet.has(clean)) {
      state.skipped++;
      emit();
      continue;
    }

    // Live update
    state.currentUrl = url;
    state.nextUrl = state.queue[0] || null;
    emit();

    try {
      const autoJobId = `auto_${Date.now()}`;
      const result = await scanUrl(url, autoJobId);

      // Mark scanned
      state.scannedSet.add(clean);
      state.totalScanned++;

      // ✅ DYNAMIC DISCOVERY: extract external links from result
      if (result && Array.isArray(result.externalLinks)) {
        const rawLinks = result.externalLinks.map(domain => {
          // externalLinks stores hostnames — convert to full https URLs
          return domain.startsWith("http") ? domain : `https://${domain}`;
        });
        const newlyAdded = enqueueNew(rawLinks);
        if (newlyAdded > 0) {
          console.log(`[AutoScan] Discovered ${newlyAdded} new URLs from ${url}`);
        }
      }

      // Save every 5 scans to avoid excessive I/O
      if (state.totalScanned % 5 === 0) {
        await saveState();
      }
    } catch (err) {
      console.error(`[AutoScan] Error scanning ${url}:`, err.message);
      state.errors.push(`${url}: ${err.message}`);
    }

    emit();

    if (!stopRequested) {
      await new Promise(r => setTimeout(r, DELAY_MS));
    }
  }

  // Cleanup
  state.status = stopRequested ? "stopped" : "idle";
  state.currentUrl = null;
  state.nextUrl = null;
  await saveState();
  emit();
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export const startAutoScan = async () => {
  if (state.status === "running") {
    return { success: false, message: "Auto scan already running" };
  }

  stopRequested = false;
  await loadState();
  state.status = "running";
  state.errors = [];
  emit();

  runQueue().catch(err => {
    console.error("[AutoScan] Fatal:", err.message);
    state.status = "stopped";
    emit();
  });

  return { success: true, message: "Dynamic auto scan started" };
};

export const stopAutoScan = async () => {
  stopRequested = true;
  state.status = "stopped";
  state.currentUrl = null;
  state.nextUrl = null;
  await saveState();
  emit();
  return { success: true, message: "Auto scan stopped — state saved" };
};

export const addUrlsToQueue = async (urls) => {
  const added = enqueueNew(urls);
  await saveState();
  emit();
  return { success: true, added, queueSize: state.queue.length };
};

export const resetAutoScan = async () => {
  stopRequested = true;
  state = {
    status: "idle",
    queue: [],
    scannedSet: new Set(),
    lastScannedIndex: -1,
    currentUrl: null,
    nextUrl: null,
    totalScanned: 0,
    skipped: 0,
    discovered: 0,
    errors: []
  };
  enqueueNew(SEED_URLS);
  await saveState();
  emit();
  return { success: true, message: "Auto scan reset — fresh state loaded" };
};
