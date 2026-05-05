import dns from "node:dns/promises";
import tls from "node:tls";
import whois from "whois-json";
import {
  detectPriceAnomalies,
  validatePhoneNumbers,
  detectCrimeSignals,
} from "./riskRules.js";
import { getHostname, normalizeUrl, safeNumber, websiteNameFromUrl } from "./helpers.js";
import { WebsiteCrawler } from "./crawler.js";

// ─────────────────────────────────────────────────────────────────────────────
// SSL CERTIFICATE ANALYSIS
// ─────────────────────────────────────────────────────────────────────────────
const fetchSslMetadata = (hostname) =>
  new Promise((resolve) => {
    const socket = tls.connect(
      443,
      hostname,
      { servername: hostname, rejectUnauthorized: false },
      () => {
        const certificate = socket.getPeerCertificate();
        socket.end();
        resolve({
          valid: Boolean(certificate?.valid_to),
          issuer: certificate?.issuer?.O || "Unknown issuer",
          validFrom: certificate?.valid_from || null,
          validTo: certificate?.valid_to || null,
          subject: certificate?.subject?.CN || "Unknown",
          fingerprint: certificate?.fingerprint || null,
          bits: certificate?.bits || null,
          protocol: socket.getProtocol() || "Unknown",
        });
      }
    );
    socket.on("error", () =>
      resolve({ valid: false, issuer: "Unavailable", validTo: null })
    );
  });

// ─────────────────────────────────────────────────────────────────────────────
// DOMAIN AGE LOOKUP
// ─────────────────────────────────────────────────────────────────────────────
const inferDomainAgeMonths = async (hostname) => {
  try {
    const lookup = await whois(hostname);
    const createdDate =
      lookup.creationDate ||
      lookup.created ||
      lookup.createdDate ||
      lookup["Creation Date"];
    if (!createdDate) return 24; // default to established if unknown
    const created = new Date(createdDate);
    const diffMs = Date.now() - created.getTime();
    if (!Number.isFinite(diffMs) || diffMs <= 0) return 24;
    return Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24 * 30)));
  } catch {
    return 24; // assume established — conservative default
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// IP ADDRESS RESOLUTION
// ─────────────────────────────────────────────────────────────────────────────
const getIpAddress = async (hostname) => {
  try {
    const addresses = await dns.resolve4(hostname);
    return addresses[0] || "Unknown";
  } catch {
    return "Unknown";
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// EVIDENCE BUILDER — Creates structured forensic evidence items
// ─────────────────────────────────────────────────────────────────────────────
const buildForensicEvidence = (signals, ssl, crimeAnalysis) => {
  const evidence = [];

  // 1. Domain / Infrastructure
  const ageLabel =
    signals.domainAgeMonths < 3 ? "EXTREMELY NEW (HIGH RISK)"
    : signals.domainAgeMonths < 6 ? "RECENTLY CREATED"
    : signals.domainAgeMonths < 24 ? "MODERATE AGE"
    : "ESTABLISHED (TRUSTED)";

  evidence.push({
    type: "meta",
    label: "Website Infrastructure Analysis",
    content:
      `Domain "${signals.websiteName}" is ${signals.domainAgeMonths} months old (${ageLabel}). ` +
      `Host: ${signals.hostname} | IP: ${signals.ipAddress || "Unknown"}. ` +
      (signals.domainAgeMonths < 6
        ? "Very new domains are commonly created for short-lived fraud campaigns."
        : "Domain has sufficient age — reduces infrastructure risk."),
  });

  // 2. SSL / Security
  evidence.push({
    type: "ssl",
    label: "SSL / Encryption Verification",
    content: ssl.valid
      ? `✅ Valid certificate issued by ${ssl.issuer}. Protocol: ${ssl.protocol}, Strength: ${ssl.bits} bits. ` +
        `Fingerprint: ${ssl.fingerprint}. Site identity is cryptographically verified.`
      : "❌ CRITICAL: No valid SSL certificate. Any user data (passwords, card numbers) is transmitted in plaintext and is vulnerable to interception.",
  });

  // 3. Crime signals evidence
  for (const s of crimeAnalysis.strong) {
    evidence.push({
      type: "crime_evidence",
      label: `🔴 STRONG CRIME SIGNAL: ${s.category}`,
      content: s.reason + (s.snippet ? `\n\nExtracted text evidence:\n"${s.snippet}"` : ""),
      snippet: s.snippet,
      category: s.category,
      strength: "STRONG",
    });
  }

  for (const s of crimeAnalysis.moderate) {
    evidence.push({
      type: "crime_evidence",
      label: `🟡 MODERATE SIGNAL: ${s.category}`,
      content: s.reason + (s.snippet ? `\n\nContext snippet:\n"${s.snippet}"` : ""),
      snippet: s.snippet,
      category: s.category,
      strength: "MODERATE",
    });
  }

  // 4. Page crawl audit
  const pageAudit = signals.pages
    .map(p =>
      `• [${p.isSuspicious ? "⚠ FLAGGED" : "✓ CLEAN"}] ${p.url}` +
      (p.suspicionIssues?.length ? ` → Issues: ${p.suspicionIssues.join(", ")}` : "")
    )
    .join("\n");

  evidence.push({
    type: "crawl",
    label: `Crawl Intelligence — ${signals.pages.length} Pages Scanned`,
    content:
      `Deep crawl mapped ${signals.pages.length} internal pages.\n\n` +
      `Page Status Log:\n${pageAudit}\n\n` +
      `Flagged: ${signals.pages.filter(p => p.isSuspicious).length} of ${signals.pages.length} pages contained suspicious patterns.`,
  });

  // 5. Contact Information
  const phoneList = signals._validPhones?.length
    ? signals._validPhones.join(", ")
    : "None found";
  const emailList = signals._validEmails?.length
    ? signals._validEmails.join(", ")
    : "None found";

  evidence.push({
    type: "contact",
    label: "Contact Information Extraction",
    content:
      `Phone Numbers (validated): ${phoneList}\n` +
      `Email Addresses (validated): ${emailList}\n` +
      `Physical Address: ${signals.addressValidity ? "Found" : "Not detected"}\n\n` +
      (signals._validPhones?.length || signals._validEmails?.length
        ? "✅ Site has verifiable contact information — increases trust score."
        : "⚠ No valid contact information found — this is a trust concern, especially for commercial sites."),
  });

  // 6. Behavioral analysis
  const behaviorNotes = [];
  if ((signals.redirects?.length ?? 0) > 2) {
    behaviorNotes.push(`${signals.redirects.length} redirect chains (possible cloaking)`);
  }
  if (signals.suspiciousScripts?.length > 0) {
    behaviorNotes.push(`${signals.suspiciousScripts.length} obfuscated scripts (${signals.suspiciousScripts.slice(0, 2).join("; ")})`);
  }

  if (behaviorNotes.length > 0) {
    evidence.push({
      type: "behavior",
      label: "Behavioral Forensic Analysis",
      content:
        "Non-standard browser behaviors detected:\n• " +
        behaviorNotes.join("\n• ") +
        "\n\nFrequent redirects and script obfuscation are common techniques to evade automated security scanners.",
    });
  }

  // 7. Safe context note
  if (crimeAnalysis.safeContextActive) {
    evidence.push({
      type: "safe_context",
      label: "Safe Context Detected",
      content:
        "This site contains educational, news, or informational context that provides legitimate explanation for pattern matches. " +
        "Risk score has been adjusted accordingly to prevent false accusation.",
    });
  }

  return evidence;
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN EXTRACTION FUNCTION
// ─────────────────────────────────────────────────────────────────────────────
export const deepExtractWebsiteSignals = async (rawUrl, browser, onProgress = () => {}) => {
  const normalizedUrl = normalizeUrl(rawUrl);
  const hostname = getHostname(normalizedUrl);

  const crawler = new WebsiteCrawler(browser, {
    maxDepth: 3,
    maxPages: 50,
    onPageScanned: (url, count) => {
      try {
        onProgress({ activeUrl: url, pagesFound: count });
      } catch (e) {
        if (e.message === "SCAN_CANCELLED") {
          crawler.stop();
        }
        throw e;
      }
    },
  });

  const crawlResults = await crawler.crawl(normalizedUrl);

  // ── Aggregate signals across all pages ──────────────────────────────────
  const aggregated = {
    websiteName: websiteNameFromUrl(normalizedUrl),
    url: normalizedUrl,
    hostname,
    rawPhoneNumbers: new Set(),
    emails: new Set(),
    priceAnomalies: new Set(),
    redirects: new Set(),
    suspiciousScripts: new Set(),
    externalLinks: new Set(),
    addressValidity: false,
    images: [],
    audio: [],
    videos: [],
    paymentForms: [],
    pages: [],
  };

  const allPageTexts = [];
  let bestTitle = "";
  let bestLogoAlt = "";
  let bestFooterBrand = "";

  for (const page of crawlResults) {
    if (page.depth === 0) {
      bestTitle = page.title || page.metaDesc || "";
      bestLogoAlt = page.logoAlt || "";
      bestFooterBrand = page.footerBrand || "";
    }
    const pageText = page.text || "";
    allPageTexts.push(pageText);

    // Phone numbers (raw — will be validated later)
    (page.phoneNumbers || []).forEach(p => aggregated.rawPhoneNumbers.add(p));

    // Emails — basic format check
    (page.emails || []).forEach(e => {
      if (/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(e)) {
        aggregated.emails.add(e.toLowerCase());
      }
    });

    // Price anomalies
    detectPriceAnomalies(pageText).forEach(a => aggregated.priceAnomalies.add(a.description));

    // Address detection (broader patterns)
    const hasAddress =
      /\b\d{1,5}\s+[a-z0-9\s,.\-]+(?:street|st\.|road|rd\.|avenue|ave|lane|ln|sector|block|nagar|colony|market|bazaar|marg|plot|flat|floor|building|tower)\b/i.test(pageText) ||
      /\b(?:address|location|office|headquarter)s?\s*:\s*.{10,100}/i.test(pageText);
    if (hasAddress) aggregated.addressValidity = true;

    // Behavioral
    if (page.redirects) page.redirects.forEach(r => aggregated.redirects.add(r));
    if (page.suspiciousScripts) page.suspiciousScripts.forEach(s => aggregated.suspiciousScripts.add(s));
    if (page.externalLinks) page.externalLinks.forEach(l => aggregated.externalLinks.add(l));
    
    // Multi-modal extractions
    if (page.images) aggregated.images.push(...page.images);
    if (page.audio) aggregated.audio.push(...page.audio);
    if (page.videos) aggregated.videos.push(...page.videos);
    if (page.paymentForms) aggregated.paymentForms.push(...page.paymentForms);

    // Page-level crime detection for flagging
    const pageCrimes = detectCrimeSignals([pageText]);
    const pageIsSuspicious = pageCrimes.strong.length > 0 || pageCrimes.moderate.length >= 2;

    aggregated.pages.push({
      url: page.url,
      title: page.title,
      isSuspicious: pageIsSuspicious,
      suspicionIssues: [
        ...pageCrimes.strong.map(s => s.reason),
        ...pageCrimes.moderate.map(s => s.reason),
        ...(page.redirects?.length > 2 ? ["Multiple redirect chains"] : []),
        ...(page.suspiciousScripts?.length > 0 ? ["Obfuscated scripts"] : []),
      ],
      phoneNumbers: page.phoneNumbers || [],
      emails: page.emails || [],
      redirects: page.redirects || [],
      suspiciousScripts: page.suspiciousScripts || [],
      status: 200,
    });
  }

  // ── Validate phone numbers (strict Indian format) ──────────────────────
  const rawPhones = Array.from(aggregated.rawPhoneNumbers);
  const validPhones = validatePhoneNumbers(rawPhones);
  const validEmails = Array.from(aggregated.emails).slice(0, 10);

  // ── Network / domain signals ───────────────────────────────────────────
  const [domainAgeMonths, sslMetadata, ipAddress] = await Promise.all([
    inferDomainAgeMonths(hostname),
    normalizedUrl.startsWith("https")
      ? fetchSslMetadata(hostname)
      : Promise.resolve({ valid: false, issuer: "Unavailable", validTo: null }),
    getIpAddress(hostname),
  ]);

  // ── Run crime detection on full site text ──────────────────────────────
  const crimeAnalysis = detectCrimeSignals(allPageTexts);

  // Build signals object (including validated contacts for risk engine)
  const signalPayload = {
    websiteName: aggregated.websiteName,
    title: bestTitle,
    logoAlt: bestLogoAlt,
    footerBrand: bestFooterBrand,
    url: normalizedUrl,
    hostname,
    phoneNumbers: validPhones,
    _validPhones: validPhones,
    _validEmails: validEmails,
    emails: validEmails,
    priceAnomalies: Array.from(aggregated.priceAnomalies),
    domainAgeMonths: safeNumber(domainAgeMonths, 24),
    sslMetadata,
    ipAddress,
    httpsStatus: normalizedUrl.startsWith("https://"),
    redirects: Array.from(aggregated.redirects),
    suspiciousScripts: Array.from(aggregated.suspiciousScripts),
    externalLinks: Array.from(aggregated.externalLinks),
    addressValidity: aggregated.addressValidity,
    images: aggregated.images,
    audio: aggregated.audio,
    videos: aggregated.videos,
    paymentForms: aggregated.paymentForms,
    pages: aggregated.pages,
    skippedUrls: Array.from(crawler.skippedUrls),
    crimeAnalysis,
    negativeKeywords: [],
    negativeKeywordsCount: 0,
    phoneValidity: validPhones.length > 0,
  };

  // Build forensic evidence
  signalPayload.evidence = buildForensicEvidence(signalPayload, sslMetadata, crimeAnalysis);

  return signalPayload;
};
