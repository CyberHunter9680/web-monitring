import path from "node:path";
import { ensureDirectory, getHostname, getStoragePath } from "./scanner/helpers.js";

// All crime-related terms to highlight in forensic screenshots
const FORENSIC_HIGHLIGHT_TERMS = [
  // Illegal weapons
  "ak-47", "ak47", "ar-15", "glock", "pistol", "rifle", "buy gun", "no license",
  // Payment fraud
  "pay now", "pay advance", "send money", "western union", "bitcoin payment",
  // Phishing
  "enter your card", "verify your account", "your account has been", "enter cvv",
  "enter otp", "confirm your pin", "netbanking password",
  // Lottery/prize scam
  "you have won", "congratulations you", "claim your prize", "you are a winner",
  // Investment scam
  "guaranteed profit", "100% return", "daily income", "earn daily",
  // Counterfeit
  "iphone", "rolex", "louis vuitton", "gucci", "nike", "adidas",
  // Data crime
  "stolen card", "cc dump", "leaked database", "buy accounts",
  // Drug/Illegal
  "buy cocaine", "buy mdma", "buy heroin",
];

/**
 * Capture screenshots for evidence.
 * - Always captures homepage (first page).
 * - For suspicious pages: captures full page + tries forensic highlight screenshot.
 * - Uses targeted highlight approach — only captures if suspicious content is found on the page.
 */
export const captureScreenshotsForPages = async (browser, pages, crimeSignals = null) => {
  const screenshotsDir = await ensureDirectory(getStoragePath("screenshots"));
  const hostname = pages.length > 0 ? getHostname(pages[0].url) : "unknown";
  const results = [];

  // Determine screenshot targets:
  // - Always page[0] (homepage)
  // - Only suspicious sub-pages (saves time & avoids random captures)
  const targets = pages.filter((p, i) => i === 0 || p.isSuspicious).slice(0, 5);

  for (const pageInfo of targets) {
    const pageSlug = pageInfo.url.replace(/[^a-z0-9]/gi, "_").slice(-30);
    const filename = `${hostname}-${pageSlug}-${Date.now()}.png`;
    const absolutePath = path.join(screenshotsDir, filename);

    const page = await browser.newPage();
    try {
      await page.setViewport({ width: 1440, height: 1080 });
      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
      );

      // Block heavy resources for faster capture
      await page.setRequestInterception(true);
      page.on("request", (req) => {
        if (["font", "media"].includes(req.resourceType())) {
          req.abort();
        } else {
          req.continue();
        }
      });

      // Navigate with fallback
      try {
        await page.goto(pageInfo.url, { waitUntil: "networkidle2", timeout: 25000 });
      } catch {
        await page.goto(pageInfo.url, { waitUntil: "domcontentloaded", timeout: 15000 });
      }

      // Allow lazy-loaded content to appear
      await new Promise((r) => setTimeout(r, 1500));

      // Capture full-page screenshot
      await page.screenshot({ path: absolutePath, fullPage: true });
      results.push({
        url: pageInfo.url,
        path: `/storage/screenshots/${filename}`,
        absolutePath,
        type: "full_page",
        isSuspicious: pageInfo.isSuspicious,
      });

      // ── Forensic Evidence Screenshot (only for suspicious pages) ────────
      if (pageInfo.isSuspicious) {
        const forensicFilename = `${hostname}-FORENSIC-${Date.now()}.png`;
        const forensicPath = path.join(screenshotsDir, forensicFilename);

        const foundAndHighlighted = await page.evaluate((terms) => {
          // Find the element with the best crime signal match
          const allElements = Array.from(
            document.querySelectorAll("p, h1, h2, h3, h4, span, div, li, a, b, strong, td, label, button")
          );

          let bestMatch = null;
          let bestScore = 0;

          for (const el of allElements) {
            const text = (el.innerText || "").toLowerCase();
            if (text.length < 5 || text.length > 600) continue;

            // Score: how many crime terms match in this element
            const score = terms.filter((t) => text.includes(t.toLowerCase())).length;
            if (score > bestScore) {
              bestScore = score;
              bestMatch = el;
            }
          }

          if (!bestMatch || bestScore === 0) return false;

          // Scroll into view and apply forensic highlight
          bestMatch.scrollIntoView({ behavior: "instant", block: "center" });

          // Red highlight border
          bestMatch.style.outline = "4px solid #ef4444";
          bestMatch.style.outlineOffset = "4px";
          bestMatch.style.backgroundColor = "rgba(239, 68, 68, 0.08)";
          bestMatch.style.boxShadow = "0 0 24px rgba(239, 68, 68, 0.6)";

          // Add a forensic label above the element
          const label = document.createElement("div");
          label.style.cssText = [
            "position: relative",
            "background: #ef4444",
            "color: #fff",
            "font-size: 12px",
            "font-weight: bold",
            "padding: 4px 10px",
            "border-radius: 4px",
            "margin-bottom: 4px",
            "font-family: monospace",
            "display: inline-block",
            "z-index: 9999",
          ].join("; ");
          label.textContent = "⚠ FORENSIC EVIDENCE — FLAGGED CONTENT";
          bestMatch.parentElement?.insertBefore(label, bestMatch);

          return true;
        }, FORENSIC_HIGHLIGHT_TERMS);

        if (foundAndHighlighted) {
          await new Promise((r) => setTimeout(r, 600));
          // Capture just the viewport (where the highlighted element is visible)
          await page.screenshot({ path: forensicPath, fullPage: false });
          results.push({
            url: `${pageInfo.url} [FORENSIC EVIDENCE]`,
            path: `/storage/screenshots/${forensicFilename}`,
            absolutePath: forensicPath,
            type: "forensic_highlight",
            isSuspicious: true,
          });
        }
      }
    } catch (error) {
      console.error(`[Screenshot] Failed for ${pageInfo.url}:`, error.message);
    } finally {
      await page.close();
    }
  }

  return results;
};
