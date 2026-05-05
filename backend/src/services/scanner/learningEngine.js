import fs from "node:fs";
import path from "node:path";
import { getStoragePath } from "./helpers.js";

const COMPLAINT_FILE = getStoragePath("complaint_dataset.json");
const FEATURE_STORE_FILE = getStoragePath("feature_store.json");

// Ensure files exist
if (!fs.existsSync(COMPLAINT_FILE)) {
  const dummyComplaints = Array.from({length: 59}, (_, i) => ({ url: `scam${i}.com`, label: "fraud" }));
  fs.writeFileSync(COMPLAINT_FILE, JSON.stringify(dummyComplaints, null, 2));
}

if (!fs.existsSync(FEATURE_STORE_FILE)) {
  fs.writeFileSync(FEATURE_STORE_FILE, JSON.stringify([], null, 2));
}

let complaintsCache = null;

export const loadComplaintData = () => {
  if (complaintsCache) return complaintsCache;
  try {
    const data = JSON.parse(fs.readFileSync(COMPLAINT_FILE, "utf-8"));
    complaintsCache = data;
    return data;
  } catch {
    return [];
  }
};

export const saveTrainingData = (features, label) => {
  try {
    let store = [];
    if (fs.existsSync(FEATURE_STORE_FILE)) {
      store = JSON.parse(fs.readFileSync(FEATURE_STORE_FILE, "utf-8"));
    }
    store.push({ features, label, timestamp: Date.now() });
    
    // Keep last 1000 records
    if (store.length > 1000) store = store.slice(-1000);
    
    fs.writeFileSync(FEATURE_STORE_FILE, JSON.stringify(store, null, 2));
  } catch (err) {
    console.error("Failed to save feature store:", err);
  }
};

export const checkComplaintMatch = (hostname) => {
  if (!hostname) return false;
  const complaints = loadComplaintData();
  const lowerHost = hostname.toLowerCase();
  return complaints.some(c => {
    const cUrl = c.url.toLowerCase();
    if (lowerHost === cUrl || lowerHost.endsWith("." + cUrl)) return true;
    if (cUrl.length > 5 && lowerHost.includes(cUrl)) return true; // fuzzy match
    return false;
  });
};

export const checkLearnedPatternsMatch = (currentFeatures) => {
  try {
    if (!fs.existsSync(FEATURE_STORE_FILE)) return 0;
    const store = JSON.parse(fs.readFileSync(FEATURE_STORE_FILE, "utf-8"));
    if (store.length < 5) return 0; // Not enough data to predict

    const fraudSamples = store.filter(s => s.label === "High Risk" || s.label === "Suspicious");
    if (fraudSamples.length === 0) return 0;
    
    let matchScore = 0;
    
    for (const sample of fraudSamples) {
      let similarities = 0;
      if (sample.features.contextType === currentFeatures.contextType) similarities++;
      if (sample.features.paymentPattern === currentFeatures.paymentPattern) similarities++;
      if (sample.features.uiPattern === currentFeatures.uiPattern) similarities++;
      if (sample.features.mediaFlags === currentFeatures.mediaFlags) similarities++;
      if (sample.features.scriptFlags === currentFeatures.scriptFlags) similarities++;
      if (sample.features.domainSignals === currentFeatures.domainSignals) similarities++;
      
      if (similarities >= 5) {
        matchScore++;
      }
    }
    
    return Math.min(matchScore, 5);
  } catch (err) {
    return 0;
  }
};

export const detectScamCluster = (hostname, currentFeatures) => {
  try {
    if (!fs.existsSync(FEATURE_STORE_FILE)) return null;
    const store = JSON.parse(fs.readFileSync(FEATURE_STORE_FILE, "utf-8"));
    
    const fraudSamples = store.filter(s => s.label === "High Risk" || s.label === "Suspicious");
    
    for (const sample of fraudSamples) {
      if (!sample.features.hostname) continue;
      if (sample.features.hostname === hostname) continue; // skip exact self match
      
      const hostA = hostname.toLowerCase();
      const hostB = sample.features.hostname.toLowerCase();
      
      const prefixA = hostA.split('.')[0];
      const prefixB = hostB.split('.')[0];
      
      // 1. Similar domain names (prefix matching or ignoring digits)
      const isSimilarDomain = prefixA.length > 3 && prefixB.length > 3 && 
                              (prefixA.replace(/\d/g, "") === prefixB.replace(/\d/g, "") || prefixA.includes(prefixB) || prefixB.includes(prefixA));
      
      // 2. Same UI structure / repeated content patterns
      const isSameStructure = sample.features.uiPattern === currentFeatures.uiPattern &&
                              sample.features.paymentPattern === currentFeatures.paymentPattern &&
                              sample.features.contextType === currentFeatures.contextType &&
                              currentFeatures.uiPattern !== "unknown";
                              
      if (isSimilarDomain && isSameStructure) {
        return sample.features.hostname; // Return the clustered domain
      }
    }
    return null;
  } catch (err) {
    return null;
  }
};
