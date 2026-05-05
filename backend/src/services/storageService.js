import { v4 as uuidv4 } from "uuid";
import fs from "node:fs/promises";
import path from "node:path";
import { isMongoEnabled } from "../db/mongoose.js";
import { EvidenceModel } from "../models/Evidence.js";
import { ScanModel } from "../models/Scan.js";
import { TrainingSampleModel } from "../models/TrainingSample.js";

// Local File DB Path
const LOCAL_DB_PATH = path.join(process.cwd(), "storage", "results_db.json");

let localStore = {
  scans: [],
  evidence: [],
  trainingData: []
};

// Sync local store to disk
const syncToDisk = async () => {
    try {
        await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(localStore, null, 2));
    } catch (err) {
        console.error("Failed to sync local DB:", err.message);
    }
};

// Initial load
try {
    const data = await fs.readFile(LOCAL_DB_PATH, "utf-8");
    localStore = JSON.parse(data);
} catch {
    // New setup
}

const toClientDocument = (document) => {
  if (!document) return null;
  const plain = typeof document.toObject === "function" ? document.toObject() : document;
  return { ...plain, id: String(plain._id || plain.id) };
};

export const storageService = {
  async saveScan(scan) {
    console.log(`[Storage] Processing save request for: ${scan.url}`);
    
    const record = {
      ...scan,
      id: scan.id || uuidv4(),
      _id: scan.id || uuidv4(),
      createdAt: scan.createdAt || new Date(),
      updatedAt: new Date()
    };

    // ALWAYS save to local store first to ensure data is never lost
    localStore.scans.unshift(record);
    if (localStore.scans.length > 500) localStore.scans = localStore.scans.slice(0, 500);

    try {
      const dir = path.dirname(LOCAL_DB_PATH);
      await fs.mkdir(dir, { recursive: true });
      await syncToDisk();
      console.log(`[Storage] Saved to local JSON: ${record.url}. Total: ${localStore.scans.length}`);
    } catch (err) {
      console.error("[Storage] Local Save Error:", err.message);
    }

    // Then try MongoDB if enabled
    if (isMongoEnabled()) {
      try {
        const created = await ScanModel.create(record);
        console.log(`[Storage] Saved to MongoDB: ${record.url}`);
        return toClientDocument(created);
      } catch (err) {
        console.error("[Storage] MongoDB Save Error:", err.message);
      }
    }

    return record;
  },

  async updateScan(id, patch) {
    console.log(`[Storage] Updating record: ${id}`);
    let updatedRecord = null;

    // Update Local Store
    const index = localStore.scans.findIndex((item) => item.id === id || item._id === id);
    if (index !== -1) {
      localStore.scans[index] = { ...localStore.scans[index], ...patch, updatedAt: new Date() };
      await syncToDisk().catch(() => {});
      updatedRecord = localStore.scans[index];
    }

    // Update MongoDB if enabled
    if (isMongoEnabled()) {
      try {
        const updated = await ScanModel.findByIdAndUpdate(id, patch, { new: true });
        if (updated) updatedRecord = toClientDocument(updated);
      } catch (err) {
        console.error("[Storage] MongoDB Update Error:", err.message);
      }
    }

    return updatedRecord;
  },

  async getResults({ jobId, classification } = {}) {
    console.log(`[Storage] Retrieval requested. jobId=${jobId}, classification=${classification}`);
    
    let mongoScans = [];
    if (isMongoEnabled()) {
      try {
        const query = {};
        if (jobId) query.jobId = jobId;
        if (classification) query.classification = classification;
        mongoScans = await ScanModel.find(query).sort({ createdAt: -1 }).lean();
        mongoScans = mongoScans.map((item) => ({ ...item, id: String(item._id) }));
        console.log(`[Storage] Retrieved ${mongoScans.length} from MongoDB`);
      } catch (err) {
        console.error("[Storage] MongoDB Fetch Error:", err.message);
      }
    }

    // Get local results
    let localScans = [...localStore.scans]
      .filter((scan) => (!jobId || scan.jobId === jobId))
      .filter((scan) => (!classification || scan.classification === classification));

    // Merge and deduplicate by ID
    const scanMap = new Map();
    // Add local first
    localScans.forEach(s => scanMap.set(String(s.id || s._id), s));
    // Add mongo (overwrite local if exists, as it might be more up-to-date)
    mongoScans.forEach(s => scanMap.set(String(s.id || s._id), s));

    const combinedScans = Array.from(scanMap.values())
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    console.log(`[Storage] Final result count: ${combinedScans.length} (Mongo: ${mongoScans.length}, Local: ${localScans.length})`);
    return combinedScans;
  },

  async getScanById(id) {
    console.log(`[Storage] Fetching single record: ${id}`);
    if (isMongoEnabled()) {
      try {
        const scan = await ScanModel.findById(id).lean();
        if (scan) return { ...scan, id: String(scan._id) };
      } catch {}
    }
    return localStore.scans.find((scan) => scan.id === id || scan._id === id) || null;
  },


  async saveEvidenceBatch(evidenceList) {
    if (!evidenceList.length) return [];
    console.log(`[Storage] Batching ${evidenceList.length} evidence items`);
    
    const records = evidenceList.map((item) => ({
      ...item,
      id: uuidv4(),
      _id: uuidv4(),
      createdAt: new Date()
    }));

    if (isMongoEnabled()) {
      try {
        const created = await EvidenceModel.insertMany(records);
        return created.map(toClientDocument);
      } catch (err) {
        console.error("[Storage] Evidence Batch Error:", err.message);
      }
    }

    localStore.evidence.push(...records);
    await syncToDisk().catch(() => {});
    return records;
  },

  async getEvidenceByScanId(scanId) {
    if (isMongoEnabled()) {
      try {
        const records = await EvidenceModel.find({ scanId }).lean();
        return records.map((item) => ({ ...item, id: String(item._id) }));
      } catch {}
    }
    return localStore.evidence.filter((item) => item.scanId === scanId);
  },

  async deleteAllScans() {
    console.log("[Storage] Purging all records");
    if (isMongoEnabled()) {
      try {
        await ScanModel.deleteMany({});
        await EvidenceModel.deleteMany({});
      } catch {}
    }

    localStore.scans = [];
    localStore.evidence = [];
    await syncToDisk().catch(() => {});
    return true;
  },

  async deleteScan(id) {
    console.log(`[Storage] Deleting record: ${id}`);
    if (isMongoEnabled()) {
      try {
        await ScanModel.findByIdAndDelete(id);
        await EvidenceModel.deleteMany({ scanId: id });
      } catch {}
    }

    const index = localStore.scans.findIndex((item) => item.id === id || item._id === id);
    if (index !== -1) {
      localStore.scans.splice(index, 1);
      localStore.evidence = localStore.evidence.filter(e => e.scanId !== id);
      await syncToDisk().catch(() => {});
      return true;
    }
    return false;
  },

  async saveTrainingSample(sample) {
    if (isMongoEnabled()) {
      try {
        const created = await TrainingSampleModel.create(sample);
        return toClientDocument(created);
      } catch {}
    }
    const record = { ...sample, id: uuidv4(), _id: uuidv4() };
    localStore.trainingData.push(record);
    await syncToDisk().catch(() => {});
    return record;
  }
};
