import { clamp } from "./helpers.js";
import { checkComplaintMatch, checkLearnedPatternsMatch, detectScamCluster } from "./learningEngine.js";

// ─────────────────────────────────────────────────────────────────────────────
// CRIME CATEGORY DEFINITIONS
// ─────────────────────────────────────────────────────────────────────────────
// Each entry: { pattern, risk (0-100), reason, category, requiresContext? }
// requiresContext: if true, only fires when NOT an educational/news context

export const STRONG_CRIME_SIGNALS = [
  // ── ILLEGAL CONTENT (WEAPONS / DRUGS / SERVICES) ─────────────────────────
  {
    pattern: /\b(?:buy\s+)?(?:ak[-\s]?47|ar[-\s]?15|uzi|glock|pistol|revolver|rifle|shotgun|handgun)\s*(?:online|now|cheap|sale|order|purchase|no\s+license|without\s+license)\b/i,
    risk: 90, category: "ILLEGAL_SELLING",
    reason: "Illegal weapon sale without license compliance"
  },
  {
    pattern: /\b(?:stolen|cloned)\s+(?:credit\s+card|debit\s+card|cc\s+dump|cvv\s+dump|bank\s+account)\b/i,
    risk: 100, category: "ILLEGAL_SELLING",
    reason: "Stolen card / financial credential selling detected"
  },
  {
    pattern: /\b(?:buy|purchase|order)\s+(?:mdma|cocaine|heroin|meth|lsd|kratom|crystal\s+meth|darknet\s+drugs)\b/i,
    risk: 95, category: "ILLEGAL_SELLING",
    reason: "Illegal drug purchase/sale detected"
  },
  {
    pattern: /\bhire\s+(?:a\s+)?(?:hacker|hitman|assassin|killer)\b/i,
    risk: 100, category: "ILLEGAL_SELLING",
    reason: "Criminal-for-hire service detected"
  },

  // ── PORNOGRAPHY / ADULT CONTENT ──────────────────────────────────────────
  {
    pattern: /\b(?:porn|pornography|nude|naked|xxx|sex|escorts?|camgirls?|onlyfans\s+leak)\b/i,
    risk: 100, category: "ADULT_CONTENT",
    reason: "Explicit adult content or pornography detected"
  },

  // ── PIRACY / ILLEGAL DOWNLOADS ───────────────────────────────────────────
  {
    pattern: /\b(?:download\s+free\s+(?:movies|software|crack|keygen|torrent)|pirated\s+movies|watch\s+free\s+online\s+hd|torrent\s+download)\b/i,
    risk: 85, category: "PIRACY",
    reason: "Illegal media download or piracy pattern detected"
  },

  // ── PAYMENT FRAUD ────────────────────────────────────────────────────────
  {
    pattern: /(?:pay|send)\s+(?:rs\.?\s*\d+|inr\s*\d+|\$\s*\d+|usd\s*\d+)\s+(?:advance|upfront|first|before|to\s+claim|to\s+unlock)\b/i,
    risk: 85, category: "PAYMENT_FRAUD",
    reason: "Advance fee / pay-to-claim fraud pattern"
  },
  {
    pattern: /(?:upi|paytm|gpay|phonepe)\s*(?:id|pay)\s*[:=]\s*[\w.@]+\s*(?:no\s+receipt|no\s+invoice|no\s+bill|personal\s+account)/i,
    risk: 80, category: "PAYMENT_FRAUD",
    reason: "Personal UPI collection without business registration or invoice"
  },

  // ── SCAM / CHEATING ──────────────────────────────────────────────────────
  {
    pattern: /(?:your\s+account\s+(?:has\s+been\s+)?(?:suspended|blocked|hacked|compromised)|verify\s+your\s+(?:account|identity|bank|card)\s+(?:now|immediately|or|to\s+avoid))/i,
    risk: 80, category: "SCAM_CHEATING",
    reason: "Account suspension phishing urgency pattern"
  },
  {
    pattern: /\b(?:enter|provide|confirm)\s+(?:your\s+)?(?:card\s+number|cvv|otp|pin|netbanking\s+password|aadhaar\s+number)\s+(?:here|below|to\s+verify|to\s+receive)\b/i,
    risk: 95, category: "SCAM_CHEATING",
    reason: "Credential harvesting / phishing form detected"
  },
  {
    pattern: /\bcongratulations[\s!,]+you\s+(?:have\s+)?(?:won|been\s+selected|are\s+a\s+winner)\b.*\b(?:click|claim|verify|pay)\b/i,
    risk: 85, category: "SCAM_CHEATING",
    reason: "Lottery/prize scam with action requirement"
  },
  {
    pattern: /\b(?:fake\s+earning|earn\s+money\s+fast|make\s+money\s+online|easy\s+money|guaranteed\s+returns)\b/i,
    risk: 80, category: "SCAM_CHEATING",
    reason: "Fake earning / get rich quick scheme"
  },

  // ── BETTING / GAMBLING ───────────────────────────────────────────────────
  {
    pattern: /\b(?:betting|casino|gambling|slots|roulette|poker|jackpot|odds\s+of|sports\s+betting)\s+(?:online|app|play|win|cash)\b/i,
    risk: 85, category: "GAMBLING",
    reason: "Online betting/gambling platform detected"
  },
];

export const MODERATE_CRIME_SIGNALS = [
  {
    pattern: /\b(?:crypto|bitcoin|ethereum|usdt|binance)\s+(?:investment|doubling|multiplier|profit|scheme)\b/i,
    risk: 40, category: "CRYPTO_SCAM",
    reason: "Cryptocurrency investment/multiplier scheme"
  },
  {
    pattern: /\bno\s+(?:terms|privacy\s+policy|return\s+policy|refund\s+policy)\b/i,
    risk: 25, category: "MISSING_LEGAL",
    reason: "Missing legal/compliance pages"
  },
  {
    pattern: /\bonly\s+(?:\d+\s+)?(?:items?\s+)?left[\s!].*\b(?:buy|order)\s+now\b/i,
    risk: 20, category: "DARK_PATTERN",
    reason: "Artificial scarcity dark pattern"
  },
  {
    pattern: /\b(?:click\s+below|act\s+now|limited\s+time|expires?\s+(?:today|in\s+\d+\s+minutes|soon)|offer\s+ends)\b.*\b(?:pay|buy|purchase|order|subscribe)\b/i,
    risk: 25, category: "URGENCY_MANIPULATION",
    reason: "Urgency manipulation combined with payment demand"
  },
  {
    pattern: /\b(?:whatsapp|telegram)\s+(?:group|channel)\s+(?:for\s+)?(?:investment|profit|earning|trading\s+signals?|tips)\b/i,
    risk: 35, category: "SOCIAL_SCAM",
    reason: "Social media investment signal group (common scam channel)"
  },
  {
    pattern: /\bsend\s+(?:message|msg|text)\s+(?:to|at)\s+(?:whatsapp|wa\.me|telegram)\s+(?:to\s+)?(?:invest|earn|profit|join)\b/i,
    risk: 40, category: "SOCIAL_SCAM",
    reason: "WhatsApp/Telegram-based investment scheme"
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// SAFE CONTEXT OVERRIDES — When these match, REDUCE or NEGATE risk score
// ─────────────────────────────────────────────────────────────────────────────
const SAFE_CONTEXT_PATTERNS = [
  { pattern: /\b(?:safety|training|education|awareness|prevention|research|history|museum|documentary|awareness campaign)\b/i, negate: true },
  { pattern: /\b(?:licensed|ffl\s+dealer|federal\s+firearms|legal\s+purchase|authorized\s+dealer|certified\s+dealer)\b/i, negate: true },
  { pattern: /\b(?:news|article|report|journalist|study|analysis|statistics|academic)\b/i, negate: true, condition: "ILLEGAL_WEAPONS" },
  { pattern: /\b(?:cybersecurity|infosec|penetration\s+testing|ethical\s+hacking|bug\s+bounty|ctf|capture\s+the\s+flag)\b/i, negate: true, condition: "CRIMINAL_SERVICES" },
  { pattern: /\b(?:gst|invoice|receipt|registered\s+company|cin\s+number|pan\s+number|company\s+registration)\b/i, negate: true, condition: "UNREGISTERED_PAYMENT" },
  { pattern: /\b(?:bank|registered|licensed|nse|bse|sebi\s+registered|amfi\s+registered)\b/i, negate: true, condition: "INVESTMENT_SCAM" },
];

// ─────────────────────────────────────────────────────────────────────────────
// PHONE NUMBER VALIDATION
// ─────────────────────────────────────────────────────────────────────────────
const VALID_PHONE_REGEXES = [
  /\+91[\s-]?[6-9]\d{9}\b/,                          // +91 mobile
  /\b0[6-9]\d{9}\b/,                                  // 0-prefixed mobile
  /\b[6-9]\d{9}\b/,                                   // 10-digit mobile (starts 6-9)
  /\b0\d{2,4}[-\s]\d{6,8}\b/,                         // STD landline: 0141-XXXXXXX
];

const INVALID_PHONE_PATTERNS = [
  /\b\d{6}\b/,             // PIN codes
  /\b\d{4}\b/,             // 4-digit codes
  /\b1[0-9]{9}\b/,         // starts with 1 (not Indian mobile)
  /\b\d{11,}\b/,           // > 11 digits (likely not a phone)
];

export const validatePhoneNumbers = (rawNumbers) => {
  return rawNumbers.filter(num => {
    const clean = num.replace(/[\s\-().+]/g, "");
    // Must be 10–12 digits after cleaning
    if (clean.length < 10 || clean.length > 13) return false;
    // Must NOT match invalid patterns
    if (INVALID_PHONE_PATTERNS.some(p => p.test(clean))) return false;
    // Must match at least one valid pattern
    return VALID_PHONE_REGEXES.some(p => p.test(num));
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// PRICE ANOMALY DETECTION (brand-aware, with market thresholds)
// ─────────────────────────────────────────────────────────────────────────────
const BRAND_PRICE_THRESHOLDS = [
  { brand: "nike", minPrice: 1500, category: "Footwear/Apparel" },
  { brand: "adidas", minPrice: 1200, category: "Footwear/Apparel" },
  { brand: "puma", minPrice: 1000, category: "Footwear/Apparel" },
  { brand: "raymond", minPrice: 2000, category: "Clothing" },
  { brand: "iphone", minPrice: 30000, category: "Electronics" },
  { brand: "samsung galaxy", minPrice: 10000, category: "Electronics" },
  { brand: "macbook", minPrice: 60000, category: "Electronics" },
  { brand: "rolex", minPrice: 200000, category: "Watch" },
  { brand: "louis vuitton", minPrice: 10000, category: "Luxury" },
  { brand: "gucci", minPrice: 8000, category: "Luxury" },
];

export const detectPriceAnomalies = (text) => {
  const lower = text.toLowerCase();
  const prices = Array.from(
    lower.matchAll(/(?:rs\.?|inr|₹|\$)\s?(\d[\d,]*(?:\.\d{1,2})?)/g),
    m => parseFloat(m[1].replace(/,/g, ""))
  );

  const anomalies = [];
  for (const item of BRAND_PRICE_THRESHOLDS) {
    if (lower.includes(item.brand) && prices.some(p => p > 0 && p < item.minPrice)) {
      anomalies.push({
        brand: item.brand,
        category: item.category,
        lowestFound: Math.min(...prices.filter(p => p > 0 && p < item.minPrice)),
        threshold: item.minPrice,
        description: `${item.brand} (${item.category}) priced below market minimum ₹${item.minPrice}`
      });
    }
  }
  return anomalies;
};

// ─────────────────────────────────────────────────────────────────────────────
// CONTEXT VALIDATION ENGINE
// ─────────────────────────────────────────────────────────────────────────────
export const classifyContext = (text) => {
  const lowerText = text.toLowerCase();
  
  const hasECommerce = /\b(?:cart|checkout|shipping|delivery|return policy|refund|in stock|buy now|add to cart)\b/i.test(lowerText);
  const hasFintech = /\b(?:upi|wallet|bank|credit card|debit card|loan|insurance|kyc|emi|netbanking)\b/i.test(lowerText);
  const hasCommercial = /\b(?:buy|order|price|discount|sale|dm to buy|contact on telegram|purchase)\b/i.test(lowerText);
  const hasPlatform = /\b(?:login|signup|dashboard|deposit|withdraw|odds|bet now|spin|jackpot|multiplier|marketplace|services|freelance|hire)\b/i.test(lowerText);
  const hasInformative = /\b(?:news|blog|article|awareness|research|study|journal|wikipedia|history|museum|documentary|tutorial|guide|opinion|report|journalist)\b/i.test(lowerText);

  if (hasECommerce) return "E-COMMERCE";
  if (hasFintech) return "FINTECH";
  if (hasCommercial) return "COMMERCIAL";
  if (hasPlatform) return "PLATFORM";
  if (hasInformative) return "INFORMATIVE";

  return "UNKNOWN";
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN CONTEXT-AWARE CRIME DETECTION ENGINE
// ─────────────────────────────────────────────────────────────────────────────
export const detectCrimeSignals = (allPageTexts) => {
  const combinedText = allPageTexts.join("\n");
  const matches = {
    strong: [],
    moderate: [],
    safeContextActive: false,
    safeContextReasons: []
  };

  // Check safe context overrides first (global)
  const globalSafePatterns = SAFE_CONTEXT_PATTERNS.filter(p => !p.condition);
  for (const safe of globalSafePatterns) {
    if (safe.pattern.test(combinedText)) {
      matches.safeContextActive = true;
      matches.safeContextReasons.push(safe.pattern.toString());
    }
  }

  const contextType = classifyContext(combinedText);

  // Scan strong signals
  for (const signal of STRONG_CRIME_SIGNALS) {
    if (signal.pattern.test(combinedText)) {
      // Check if there's a category-specific safe context
      const categoryOverride = SAFE_CONTEXT_PATTERNS.find(
        p => p.condition === signal.category && p.pattern.test(combinedText)
      );
      if (categoryOverride) continue; // skip this signal — safe context found

      // IF illegal terms appear in INFORMATIVE context -> DO NOT FLAG
      // IF same terms appear with SELLING/TRANSACTION intent -> FLAG
      if (contextType === "INFORMATIVE" && ["ILLEGAL_SELLING", "ILLEGAL_WEAPONS", "DRUG_TRAFFICKING"].includes(signal.category)) {
        continue;
      }

      // If global safe context and this is an educational category — be lenient
      if (matches.safeContextActive && ["ILLEGAL_WEAPONS", "DRUG_TRAFFICKING"].includes(signal.category)) {
        continue;
      }

      // Extract evidence snippet
      const matchResult = combinedText.match(signal.pattern);
      const snippet = matchResult
        ? extractSnippet(combinedText, matchResult.index, 200)
        : null;

      matches.strong.push({ ...signal, snippet });
    }
  }

  // Scan moderate signals (only if safe context not globally blocking)
  for (const signal of MODERATE_CRIME_SIGNALS) {
    if (signal.pattern.test(combinedText)) {
      const matchResult = combinedText.match(signal.pattern);
      const snippet = matchResult
        ? extractSnippet(combinedText, matchResult.index, 150)
        : null;
      matches.moderate.push({ ...signal, snippet });
    }
  }

  return matches;
};

// Extract surrounding context for evidence
const extractSnippet = (text, index, radius = 200) => {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  return text.slice(start, end).replace(/\s+/g, " ").trim();
};

// ─────────────────────────────────────────────────────────────────────────────
// FINAL CLASSIFICATION ENGINE (strict false-positive prevention)
// ─────────────────────────────────────────────────────────────────────────────
export const computeRuleBasedRisk = (signals) => {
  let riskScore = 0;
  let trustScore = 100;
  const reasons = [];
  const evidenceItems = [];

  let strongCount = 0;
  let moderateCount = 0;

  const allPageTexts = signals.pages?.map(p => p.text || "") ?? [];
  const combinedText = allPageTexts.join(" ").toLowerCase();

  // ── 1. CRIME SIGNAL ANALYSIS ───────────────────────────────────────────
  const crimeSignals = detectCrimeSignals(allPageTexts);

  for (const s of crimeSignals.strong) {
    strongCount++;
    riskScore += s.risk;
    trustScore -= Math.min(40, s.risk * 0.4);
    reasons.push(`[STRONG - ${s.category}] ${s.reason}`);
    evidenceItems.push({
      type: "crime_signal",
      category: s.category,
      strength: "STRONG",
      reason: s.reason,
      snippet: s.snippet,
    });
  }

  for (const s of crimeSignals.moderate) {
    moderateCount++;
    riskScore += s.risk;
    trustScore -= Math.min(20, s.risk * 0.3);
    reasons.push(`[MODERATE - ${s.category}] ${s.reason}`);
    evidenceItems.push({
      type: "crime_signal",
      category: s.category,
      strength: "MODERATE",
      reason: s.reason,
      snippet: s.snippet,
    });
  }

  // ── 2. INFRASTRUCTURE ANALYSIS ────────────────────────────────────────
  if (!signals.httpsStatus) {
    // Only moderate if combined with other signals
    if (strongCount > 0 || moderateCount > 0) {
      moderateCount++;
      riskScore += 15;
      trustScore -= 15;
      reasons.push("[MODERATE - INFRASTRUCTURE] No HTTPS (unencrypted connection)");
    }
    // Alone, it's just informational
  }

  if (signals.domainAgeMonths < 3) {
    strongCount++;
    riskScore += 30;
    trustScore -= 25;
    reasons.push(`[STRONG - INFRASTRUCTURE] Extremely new domain (${signals.domainAgeMonths} months old) — typical of temporary fraud sites`);
  } else if (signals.domainAgeMonths < 6) {
    moderateCount++;
    riskScore += 15;
    trustScore -= 10;
    reasons.push(`[MODERATE - INFRASTRUCTURE] Recently created domain (${signals.domainAgeMonths} months old)`);
  } else if (signals.domainAgeMonths > 24) {
    trustScore = Math.min(100, trustScore + 15); // established domain = trust bonus
  }

  // ── 3. CONTACT INFORMATION VALIDATION ─────────────────────────────────
  const validPhones = validatePhoneNumbers(signals.phoneNumbers || []);
  const validEmails = (signals.emails || []).filter(e =>
    /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(e)
  );

  signals._validPhones = validPhones;
  signals._validEmails = validEmails;

  const hasContact = validPhones.length > 0 || validEmails.length > 0;

  const hasComplaint = checkComplaintMatch(signals.hostname);
  
  if (hasComplaint) {
    strongCount++;
    riskScore += 60;
    reasons.push(`[STRONG - COMPLAINT] Domain matches official cyber complaint dataset (VERIFIED FRAUD)`);
    evidenceItems.push({
      type: "crime_signal",
      category: "OFFICIAL_COMPLAINT",
      strength: "STRONG",
      reason: "Domain matches official cyber complaint dataset",
    });
  }

  // Learned Patterns Check
  const currentFeatures = {
    contextType: classifyContext(combinedText),
    paymentPattern: signals.paymentForms?.length > 0 ? "crypto_upi_form" : "none",
    uiPattern: /\b(?:betting|casino|gambling|win\s+cash)\b/i.test(combinedText) ? "gambling_ui" : "unknown",
    mediaFlags: signals.images?.length > 0 ? "has_images" : "none",
    scriptFlags: (signals.suspiciousScripts && signals.suspiciousScripts.length > 0) ? "has_suspicious_scripts" : "none",
    domainSignals: signals.hostname?.split('.').pop() || "unknown",
    complaintFlag: hasComplaint
  };

  const learnedMatchCount = checkLearnedPatternsMatch(currentFeatures);
  if (learnedMatchCount > 0) {
    moderateCount += learnedMatchCount;
    riskScore += (10 * learnedMatchCount);
    reasons.push(`[MODERATE - AI TRAINED] Domain or behavior matches previously trained fraud patterns (${learnedMatchCount} matches)`);
  }

  const isSuspiciousDomain = /\.(online|xyz|top|site|club|vip|click|live)$/i.test(signals.hostname || "");
  if (isSuspiciousDomain) {
    moderateCount++;
    riskScore += 10;
    reasons.push(`[MODERATE - DOMAIN] Suspicious TLD (.${signals.hostname?.split('.').pop()}) often used for fraud`);
  }

  // Scam Cluster Detection
  const clusteredDomain = detectScamCluster(signals.hostname, currentFeatures);
  if (clusteredDomain) {
    moderateCount++;
    riskScore += 25;
    reasons.push(`[MODERATE - NETWORK] Domain shares structural patterns with ${clusteredDomain}`);
  }

  // Missing contact is only a signal when site is NOT a known content/blog site
  const looksLikeBlogOrNews = /blog|news|article|post|wiki|forum|community/i.test(combinedText);
  if (!hasContact && !looksLikeBlogOrNews) {
    riskScore += 5;
    trustScore -= 5;
    reasons.push("[WEAK - IDENTITY] No valid contact information (phone/email) found on site");
  } else if (hasContact) {
    trustScore = Math.min(100, trustScore + 10); // contact info = trust indicator
  }

  // ── 4. PRICE ANOMALY ANALYSIS ──────────────────────────────────────────
  const priceAnomalies = detectPriceAnomalies(combinedText);
  if (priceAnomalies.length > 0) {
    // Only flag if page looks like an actual shop (has buy/cart/checkout)
    const isActualShop = /\b(?:add\s+to\s+cart|buy\s+now|checkout|place\s+order|proceed\s+to\s+pay)\b/i.test(combinedText);
    if (isActualShop) {
      strongCount++;
      riskScore += 35;
      trustScore -= 30;
      const anomalyList = priceAnomalies.map(a => a.description).join("; ");
      reasons.push(`[STRONG - COUNTERFEIT] Market-improbable pricing on retail interface: ${anomalyList}`);
      evidenceItems.push({
        type: "price_anomaly",
        category: "COUNTERFEIT_GOODS",
        strength: "STRONG",
        reason: "Luxury/brand goods priced far below market minimum",
        details: priceAnomalies
      });
    }
  }

  // ── 5. BEHAVIORAL / SCRIPT ANALYSIS ───────────────────────────────────
  let hasExternalUnknownRedirects = false;
  const baseDomain = signals.hostname?.replace(/^www\./, '');
  
  if (signals.redirects) {
    hasExternalUnknownRedirects = signals.redirects.some(r => {
      try {
         const url = new URL(r);
         const isInternal = baseDomain && url.hostname.includes(baseDomain);
         const isLoginOrPayment = /login|signin|oauth|auth|sso|payment|checkout|gateway/i.test(r);
         return !isInternal && !isLoginOrPayment;
      } catch { return true; }
    });
  }

  const hasChainRedirects = signals.pages?.some(p => (p.redirects?.length ?? 0) > 2) && hasExternalUnknownRedirects;
  if (hasChainRedirects) {
    riskScore += 5;
    reasons.push("[WEAK - BEHAVIOR] Multiple external redirect chains (≥3) detected");
  }

  const suspiciousScripts = signals.suspiciousScripts || [];
  if (suspiciousScripts.length > 0) {
    strongCount++;
    riskScore += 20;
    reasons.push(`[STRONG - BEHAVIOR] Obfuscated/malicious scripts detected: ${suspiciousScripts.slice(0, 2).join("; ")}`);
  }

  const hasSuspiciousBehavior = hasChainRedirects || suspiciousScripts.length > 0 || /\b(?:click\s+below|act\s+now|limited\s+time|expires?\s+(?:today|in\s+\d+\s+minutes|soon)|offer\s+ends)\b.*\b(?:pay|buy|purchase|order|subscribe)\b/i.test(combinedText);

  // ── TRUST VERIFICATION ENGINE (UPGRADE) ──────────────────────────────
  let trustSignalsCount = 0;
  let fakeTrustDetected = false;

  if (hasContact) {
    const knownProviders = /gmail\.com|outlook\.com|yahoo\.com|hotmail\.com|live\.com|icloud\.com|mail\.com|protonmail\.com|aws|shopify|customer|support/i;
    const emailMatchesDomain = signals._validEmails?.some(e => (baseDomain && e.includes(baseDomain)) || knownProviders.test(e));
    if (signals._validEmails?.length > 0 && !emailMatchesDomain) {
      fakeTrustDetected = true;
      moderateCount++;
      riskScore += 15;
      reasons.push("[MODERATE - TRUST] Contact email domain does not match website domain (Potential Fake Trust)");
    } else if (emailMatchesDomain || signals._validPhones?.length > 0) {
      trustSignalsCount++;
    }
  }

  if (signals.domainAgeMonths > 24) trustSignalsCount++;
  if (signals.httpsStatus) trustSignalsCount++;

  const socialLinks = signals.externalLinks?.filter(l => /facebook\.com|instagram\.com|linkedin\.com|twitter\.com|x\.com|youtube\.com/i.test(l));
  if (socialLinks && socialLinks.length > 0) {
    // Basic check for empty or # links mapped as external
    const hasFakeSocials = socialLinks.some(l => l.endsWith('#') || l.endsWith('/#') || l.includes('javascript:void(0)'));
    if (hasFakeSocials) {
      fakeTrustDetected = true;
      moderateCount++;
      riskScore += 15;
      reasons.push("[MODERATE - TRUST] Fake or empty social media links detected");
    } else {
      trustSignalsCount++;
    }
  }

  if (signals.websiteName && signals.websiteName.length > 3 && signals.websiteName.toLowerCase() !== "unknown") {
    // Quick brand name consistency check
    const brandRegex = new RegExp(signals.websiteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const titleMatch = signals.title && brandRegex.test(signals.title);
    const logoMatch = signals.logoAlt && brandRegex.test(signals.logoAlt);
    const footerMatch = signals.footerBrand && brandRegex.test(signals.footerBrand);
    const bodyMatch = brandRegex.test(combinedText);

    if (!titleMatch && !logoMatch && !footerMatch && !bodyMatch) {
       fakeTrustDetected = true;
       moderateCount++;
       riskScore += 10;
       reasons.push("[MODERATE - TRUST] Brand name inconsistency (Site name not found in title, logo, footer, or main content)");
    }
  }

  // ── PAYMENT INTELLIGENCE ───────────────────────────────────────────────
  const requiresPayment = /\b(?:pay|checkout|upi|crypto|bitcoin|usdt|buy\s+now|add\s+to\s+cart|payment\s+gateway)\b/i.test(combinedText);
  const hasRefundPolicy = /\b(?:refund\s+policy|terms\s+and\s+conditions|about\s+us)\b/i.test(combinedText);
  let hasPaymentAnomaly = false;
  
  if (requiresPayment && !hasContact && !hasRefundPolicy) {
    strongCount++;
    hasPaymentAnomaly = true;
    riskScore += 40;
    reasons.push("[STRONG - PAYMENT] Payment CTA present but missing identity, refund policy, and terms");
    evidenceItems.push({
      type: "crime_signal", category: "PAYMENT_FRAUD", strength: "STRONG", reason: "Payment required without business identity or terms"
    });
  }

  const hasCardFields = /\b(?:card\s+number|cvv|expiry\s+date|ccv)\b/i.test(combinedText);
  const hasProcessor = /\b(?:stripe|paypal|razorpay|payu|ccavenue|braintree)\b/i.test(combinedText);
  if (hasCardFields && !hasProcessor) {
    strongCount++;
    hasPaymentAnomaly = true;
    riskScore += 40;
    reasons.push("[STRONG - PAYMENT] Credit card fields detected without known payment processor (fake gateway)");
    evidenceItems.push({
      type: "crime_signal", category: "PAYMENT_FRAUD", strength: "STRONG", reason: "Potential fake payment gateway (card fields without processor)"
    });
  }

  // ── MULTI-MODAL ANALYSIS (IMAGE, AUDIO, VIDEO, PAYMENT) ───────────────
  const mediaContext = classifyContext(combinedText);
  
  if (signals.images) {
    const suspiciousImages = signals.images.filter(img => 
      /\b(?:porn|xxx|nude|weapon|gun|pistol|cocaine|weed|lsd)\b/i.test(img.alt || '') ||
      /\b(?:porn|xxx|nude|weapon|gun|pistol|cocaine|weed|lsd)\b/i.test(img.src || '')
    );
    if (suspiciousImages.length > 0) {
      if (mediaContext === "INFORMATIVE") {
        reasons.push(`[INFO - IMAGE_ANALYSIS] Ignored potential illicit images due to INFORMATIVE context.`);
      } else {
        strongCount++;
        riskScore += 25;
        reasons.push(`[STRONG - IMAGE_ANALYSIS] Suspicious images detected containing potential illegal content in ${mediaContext} context (count: ${suspiciousImages.length})`);
        evidenceItems.push({
          type: "crime_signal", category: "ILLEGAL_MEDIA", strength: "STRONG", reason: `Images flagged for potential illicit content in ${mediaContext} context`, details: suspiciousImages.map(i => i.src)
        });
        crimeSignals.strong.push({ category: "ILLEGAL_MEDIA", reason: `Images flagged for potential illicit content in ${mediaContext} context` });
      }
    }
  }

  if (signals.audio && signals.audio.length > 0) {
    moderateCount++;
    riskScore += 10;
    reasons.push(`[MODERATE - AUDIO_ANALYSIS] Audio files detected (requires manual transcript verification)`);
    crimeSignals.moderate.push({ category: "AUDIO_DETECTED", reason: "Audio files detected on page" });
  }

  if (signals.videos && signals.videos.length > 0) {
    const suspiciousVideos = signals.videos.filter(v => 
      /\b(?:porn|xxx|nude|weapon|gun|pistol|cocaine|weed|lsd|hack|scam)\b/i.test(v || '')
    );
    if (suspiciousVideos.length > 0) {
      if (mediaContext === "INFORMATIVE") {
        reasons.push(`[INFO - VIDEO_ANALYSIS] Ignored suspicious video embeds due to INFORMATIVE context.`);
      } else {
        strongCount++;
        riskScore += 25;
        reasons.push(`[STRONG - VIDEO_ANALYSIS] Suspicious video embeds detected in ${mediaContext} context`);
        evidenceItems.push({
          type: "crime_signal", category: "ILLEGAL_MEDIA", strength: "STRONG", reason: `Videos flagged for potential illicit content in ${mediaContext} context`, details: suspiciousVideos
        });
        crimeSignals.strong.push({ category: "ILLEGAL_MEDIA", reason: `Videos flagged for potential illicit content in ${mediaContext} context` });
      }
    } else {
      reasons.push(`[INFO - VIDEO_ANALYSIS] ${signals.videos.length} Video embeds extracted and analyzed (${mediaContext} context)`);
    }
  }

  if (signals.paymentForms && signals.paymentForms.length > 0) {
    const riskyForms = signals.paymentForms.filter(f => /crypto|bitcoin|wallet|upi/i.test(f));
    if (riskyForms.length > 0 && !hasContact) {
      strongCount++;
      hasPaymentAnomaly = true;
      riskScore += 30;
      reasons.push(`[STRONG - PAYMENT_ANALYSIS] Untraceable crypto/UPI payment form detected without business identity`);
      evidenceItems.push({
        type: "crime_signal", category: "PAYMENT_FRAUD", strength: "STRONG", reason: "Crypto/UPI payment form flagged without identity", details: riskyForms
      });
      crimeSignals.strong.push({ category: "PAYMENT_FRAUD", reason: "Crypto/UPI payment form flagged without identity" });
    } else {
      reasons.push(`[INFO - PAYMENT_ANALYSIS] ${signals.paymentForms.length} Payment forms extracted and analyzed`);
    }
  }

  // ── 6. SAFE CONTEXT BONUS ─────────────────────────────────────────────
  if (crimeSignals.safeContextActive) {
    // Reduce risk score when safe educational/news context is present
    riskScore = Math.round(riskScore * 0.4);
    trustScore = Math.min(100, trustScore + 20);
    reasons.push("[INFO] Safe educational/news context detected — risk score reduced");
  }

  // ── 7. ADAPTIVE DECISION ENGINE ────────────────────────────────────────
  riskScore = clamp(riskScore, 0, 100);
  trustScore = clamp(trustScore, 0, 100);

  let classification = "Safe";
  let confidence = "LOW";

  const contextType = classifyContext(combinedText);
  const isCommercialOrPlatform = contextType === "COMMERCIAL" || contextType === "PLATFORM" || contextType === "E-COMMERCE" || contextType === "FINTECH";
  const isEducationalOrNews = contextType === "INFORMATIVE" || crimeSignals.safeContextActive;

  const hasGamblingOrIllegal = crimeSignals.strong.some(s => s.category === "GAMBLING" || s.category === "ILLEGAL_SELLING" || s.category === "PAYMENT_FRAUD" || s.category === "ILLEGAL_MEDIA" || s.category === "ADULT_CONTENT" || s.category === "PIRACY");
  const hasAdult = crimeSignals.strong.some(s => s.category === "ADULT_CONTENT");
  const hasPiracy = crimeSignals.strong.some(s => s.category === "PIRACY");
  const hasIllegalContent = hasGamblingOrIllegal || hasAdult || hasPiracy;

  // Priority order:
  // -1. TRUST OVERRIDE (Absolute Priority)
  if (signals.domainAgeMonths > 36 && signals.httpsStatus && !hasIllegalContent && !hasPaymentAnomaly && !hasComplaint) {
    classification = "Safe";
    riskScore = Math.min(riskScore, 10);
    reasons.push("[TRUST OVERRIDE] Established secure domain with no illegal or payment fraud signals. Forced Safe.");
  }
  // 0. Context check (Educational/News bypass)
  else if (isEducationalOrNews && !hasComplaint && !hasPaymentAnomaly) {
    classification = "Safe";
  }
  // 1. ILLEGAL CONTENT
  else if (hasComplaint || hasIllegalContent) {
    if (hasComplaint || (hasAdult && hasPiracy) || (isCommercialOrPlatform && (hasAdult || hasPiracy)) || (hasGamblingOrIllegal && isCommercialOrPlatform)) {
      classification = "High Risk";
      confidence = "HIGH";
    } else if (hasAdult || hasPiracy || hasGamblingOrIllegal) {
      classification = "Suspicious";
      confidence = "HIGH";
    }
  }
  // 2. PAYMENT FRAUD
  else if (hasPaymentAnomaly) {
    classification = isCommercialOrPlatform ? "High Risk" : "Suspicious";
    confidence = "HIGH";
  }
  // 3. BEHAVIOR PATTERNS
  else if (strongCount >= 1) {
    classification = "Suspicious";
    confidence = "MEDIUM";
  }
  else if (moderateCount >= 2 && hasSuspiciousBehavior) {
    classification = "Suspicious";
    confidence = "LOW";
  }
  // 4. TRUST SIGNALS
  else if ((trustSignalsCount >= 3 || signals.domainAgeMonths >= 60) && strongCount === 0 && !clusteredDomain && !fakeTrustDetected) {
    classification = "Safe";
    riskScore = Math.min(riskScore, 15);
    reasons.push("[TRUST OVERRIDE] Highly trusted or established domain with no strong fraud signals. Forced Safe.");
  }
  // FINAL DECISION RULE
  else if (strongCount === 0 && !hasComplaint && !hasIllegalContent) {
    classification = "Safe";
    if ((contextType === "FINTECH" || contextType === "E-COMMERCE") && riskScore > 20) {
      riskScore = 15;
      reasons.push("[CONTEXT OVERRIDE] Clean E-Commerce/Fintech site detected. Risk score reduced.");
    }
    if (isCommercialOrPlatform && riskScore > 30) riskScore = 20; // Context correction
  }
  else {
    classification = "Safe";
  }

  // ── 8. EXPLAINABLE CONFIDENCE ENGINE ──────────────────────────────────
  let confidenceScore = 0;
  const confidenceBreakdown = {
    complaint_match: 0,
    payment_fraud: 0,
    behavior_pattern: 0,
    trust_validation: 0,
    cluster_match: 0
  };

  if (hasComplaint) {
    confidenceBreakdown.complaint_match = 40;
    confidenceScore += 40;
  }
  if (clusteredDomain) {
    confidenceBreakdown.cluster_match = 30;
    confidenceScore += 30;
  }
  if (hasPaymentAnomaly) {
    confidenceBreakdown.payment_fraud = 20;
    confidenceScore += 20;
  }
  if (hasSuspiciousBehavior || moderateCount >= 2) {
    confidenceBreakdown.behavior_pattern = 10;
    confidenceScore += 10;
  }

  // Trust Validation modifier
  if (classification === "Safe") {
    const trustMod = Math.min(100, trustSignalsCount * 25);
    confidenceBreakdown.trust_validation = trustMod;
    confidenceScore = Math.max(confidenceScore, trustMod);
  } else {
    if (fakeTrustDetected) {
      confidenceBreakdown.trust_validation = 20;
      confidenceScore += 20;
    } else if (trustSignalsCount === 0) {
      confidenceBreakdown.trust_validation = 15;
      confidenceScore += 15;
    }
  }

  confidenceScore = clamp(confidenceScore, 0, 100);
  
  if (confidenceScore >= 80) confidence = "HIGH";
  else if (confidenceScore >= 50) confidence = "MEDIUM";
  else confidence = "LOW";
  

  
  // Format for detailed output
  confidence = `${confidence} (${confidenceScore}%)`;

  return {
    trustScore,
    riskScore,
    reasons,
    classification,
    confidence,
    confidenceScore,
    confidenceBreakdown,
    strongSignalCount: strongCount,
    moderateSignalCount: moderateCount,
    crimeCategories: [
      ...crimeSignals.strong.map(s => s.category),
      ...crimeSignals.moderate.map(s => s.category)
    ],
    priceAnomalies: priceAnomalies.map(a => a.description),
    evidenceItems,
    validPhones: signals._validPhones,
    validEmails: signals._validEmails,
    safeContextDetected: crimeSignals.safeContextActive,
    currentFeatures
  };
};

// Legacy compatibility exports
export const detectWeakKeywords = () => [];
export const evaluatePageSuspicion = () => ({ score: 0, isSuspicious: false, issues: [] });
export const evaluateContextRisk = () => ({ score: 0, reasons: [], strongCount: 0, moderateCount: 0 });
