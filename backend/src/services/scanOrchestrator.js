import fs from "node:fs/promises";
import puppeteer from "puppeteer";
import { env } from "../config/env.js";
import { predictRisk, queueTrainingSample } from "./aiClient.js";
import { exportService } from "./exportService.js";
import { jobService } from "./jobService.js";
import { buildModelFeatures } from "./scanner/featureEngineering.js";
import { normalizeUrl } from "./scanner/helpers.js";
import { computeRuleBasedRisk } from "./scanner/riskRules.js";
import { deepExtractWebsiteSignals } from "./scanner/extractWebsiteSignals.js";
import { saveTrainingData } from "./scanner/learningEngine.js";
import { captureScreenshotsForPages } from "./screenshotService.js";
import { storageService } from "./storageService.js";
import { scanCache } from "./cacheService.js";

// ─────────────────────────────────────────────────────────────────────────────
// RISK SCORE COMBINATION
// Rule-based engine is the AUTHORITATIVE classifier.
// AI score is used only as a secondary indicator — never overrides rule classification.
// ─────────────────────────────────────────────────────────────────────────────
const combineRiskScores = (ruleScore, aiScore) =>
  Math.round(ruleScore * 0.70 + aiScore * 0.30); // Rule engine has primary weight

const chunk = (items, size) => {
  const groups = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
};

export const scanUrl = async (rawUrl, jobId) => {
  const normalizedUrl = normalizeUrl(rawUrl);
  const cacheKey = `scan:${normalizedUrl}`;
  const cached = scanCache.get(cacheKey);
  if (cached) return cached;

  const sessionDataDir = `./storage/temp_chrome_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const browser = await puppeteer.launch({
    headless: env.puppeteerHeadless,
    userDataDir: sessionDataDir,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const isJobCancelled = () => jobId && jobService.getJob(jobId)?.status === "cancelled";

    // ── STEP 1: Deep Signal Extraction ──────────────────────────────────
    const signals = await deepExtractWebsiteSignals(normalizedUrl, browser, (progress) => {
      if (isJobCancelled()) throw new Error("SCAN_CANCELLED");
      if (jobId) jobService.updateProgress(jobId, progress);
    });

    // ── STEP 2: Rule-Based + AI Analysis ────────────────────────────────
    const features = buildModelFeatures(signals);
    const ruleAnalysis = computeRuleBasedRisk(signals);

    // AI is advisory only — rule engine decides classification
    const aiPrediction = await predictRisk(features);

    const classification = ruleAnalysis.classification;
    const confidence = ruleAnalysis.confidence;
    const combinedRisk = combineRiskScores(ruleAnalysis.riskScore, aiPrediction.risk_score);
    const trustScore = ruleAnalysis.trustScore;

    // ── STEP 3: Evidence-Based Screenshots ──────────────────────────────
    // Only capture screenshots for suspicious pages — evidence-based
    const suspiciousPages = signals.pages.filter(p => p.isSuspicious);
    const screenshotTargets = suspiciousPages.length > 0
      ? suspiciousPages
      : signals.pages.slice(0, 1); // Always capture at least homepage

    const screenshots = await captureScreenshotsForPages(
      browser,
      screenshotTargets,
      signals.crimeAnalysis
    );

    // ── STEP 4: Build Reasons & Evidence ────────────────────────────────
    const reasons = [...new Set([...ruleAnalysis.reasons])]; // Only rule-based reasons (no AI noise)

    const evidenceSummary = ruleAnalysis.evidenceItems.map(item => {
      let snippetDetails = item.snippet ? ` | Snippet: "${item.snippet}"` : "";
      if (item.details) snippetDetails += ` | Details: ${Array.isArray(item.details) ? item.details.join(', ') : item.details}`;
      return `[${item.strength} - ${item.category}] ${item.reason}${snippetDetails} | Location: ${normalizedUrl}`;
    });
    signals.evidence.forEach(e => {
      evidenceSummary.push(`[TRUST/META] ${e.label}: ${e.content} | Location: ${e.source}`);
    });

    // ── STEP 5: Save Scan ────────────────────────────────────────────────
    const provisionalScan = await storageService.saveScan({
      jobId,
      url: rawUrl,
      normalizedUrl,
      websiteName: signals.websiteName,
      trustScore,
      riskScore: combinedRisk,
      classification,
      confidence,
      reasons: reasons.length ? reasons : ["Automated intelligence scan completed — no crime signals detected"],
      evidenceSummary,
      features: { ...features, domain_age_months: signals.domainAgeMonths },
      aiPrediction,
      ruleScore: ruleAnalysis.riskScore,
      ipAddress: signals.ipAddress,
      pages: signals.pages,
      // Use validated contact info only
      emails: signals._validEmails || signals.emails || [],
      phoneNumbers: signals._validPhones || signals.phoneNumbers || [],
      redirects: signals.redirects,
      suspiciousScripts: signals.suspiciousScripts,
      externalLinks: signals.externalLinks,
      screenshotPath: screenshots.length > 0 ? screenshots[0].path : null,
      screenshots,
      skippedUrls: signals.skippedUrls || [],
      // New fields
      crimeCategories: ruleAnalysis.crimeCategories || [],
      strongSignalCount: ruleAnalysis.strongSignalCount || 0,
      moderateSignalCount: ruleAnalysis.moderateSignalCount || 0,
      safeContextDetected: ruleAnalysis.safeContextDetected || false,
      confidenceBreakdown: ruleAnalysis.confidenceBreakdown || null,
    });

    // ── STEP 6: Save Evidence ────────────────────────────────────────────
    const evidence = await storageService.saveEvidenceBatch(
      signals.evidence.map(item => ({
        ...item,
        scanId: provisionalScan.id,
        url: normalizedUrl,
      }))
    );

    // ── STEP 7: Generate PDF Report ──────────────────────────────────────
    const pdfReportPath = await exportService.generateDetailedPdf(provisionalScan, evidence);

    const completedScan = await storageService.updateScan(provisionalScan.id, {
      pdfReportPath,
      evidenceIds: evidence.map(item => item.id),
    });

    const finalResult = { ...completedScan, evidence };
    scanCache.set(cacheKey, finalResult);

    // Background training (non-blocking)
    storageService
      .saveTrainingSample({ sourceScanId: completedScan.id, features, label: classification })
      .catch(console.error);
    queueTrainingSample(features, classification).catch(console.error);
    
    // Real Memory Engine update
    if (ruleAnalysis.currentFeatures) {
      saveTrainingData(ruleAnalysis.currentFeatures, classification);
    }

    return finalResult;
  } catch (error) {
    if (error.message === "SCAN_CANCELLED") {
      console.log(`Scan job ${jobId} was manually stopped.`);
      return null;
    }
    console.error(`Deep scan failed for ${rawUrl}:`, error);
    throw error;
  } finally {
    await browser.close().catch(() => {});
    await fs.rm(sessionDataDir, { recursive: true, force: true }).catch(() => {});
  }
};

export const processScanJob = async (job) => {
  jobService.setStatus(job.id, "running");
  try {
    for (const group of chunk(job.urls, env.scanConcurrency)) {
      if (jobService.getJob(job.id)?.status === "cancelled") break;

      const results = await Promise.allSettled(
        group.map(url => scanUrl(url, job.id))
      );

      for (const result of results) {
        if (result.status === "fulfilled" && result.value) {
          jobService.appendResult(job.id, result.value);
        } else if (result.status === "rejected") {
          jobService.appendError(job.id, result.reason?.message || "Scan failed");
        }
      }
    }

    if (jobService.getJob(job.id)?.status !== "cancelled") {
      jobService.complete(job.id);
    }
  } catch (error) {
    jobService.fail(job.id, error.message);
  }
};
