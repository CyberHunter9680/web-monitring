import { Router } from "express";
import { jobService } from "../services/jobService.js";
import { processScanJob } from "../services/scanOrchestrator.js";
import { storageService } from "../services/storageService.js";
import { scanPayloadSchema } from "../utils/validation.js";

// STEP 1: FIX DATA STRUCTURE
let sessions = {};

const router = Router();

router.post("/scan", async (request, response, next) => {
  try {
    const payload = scanPayloadSchema.parse(request.body);
    const incomingUrls = payload.urls ?? payload.url;
    const sessionId = request.body.sessionId || `session_${Date.now()}`;

    if (!incomingUrls) {
      return response.status(400).json({
        success: false,
        message: "URL required"
      });
    }

    const urls = Array.isArray(incomingUrls) ? incomingUrls : incomingUrls.split(/[\n,]+/);
    const sanitizedUrls = urls.map((entry) => entry.trim()).filter(Boolean);

    if (!sanitizedUrls.length) {
      return response.status(400).json({
        success: false,
        message: "URL required"
      });
    }

    // STEP 2: FIX SCAN API - Link to sessionId
    const finalSessionId = sessionId || `session_${Date.now()}`;
    const job = jobService.createJob(sanitizedUrls, finalSessionId);
    
    if (!sessions[finalSessionId]) {
      sessions[finalSessionId] = { id: finalSessionId, results: [] };
    }

    processScanJob(job);

    // Track results in session as they come in
    const unsubscribe = jobService.subscribe(job.id, (updatedJob) => {
      if (updatedJob.results && updatedJob.results.length > sessions[finalSessionId].results.length) {
        // Update session results (simplified for now, ideally we merge carefully)
        sessions[finalSessionId].results = updatedJob.results;
        console.log(`[Session ${finalSessionId}] Updated results count: ${sessions[finalSessionId].results.length}`);
      }
    });

    response.status(202).json({
      success: true,
      jobId: job.id,
      sessionId: finalSessionId,
      total: sanitizedUrls.length
    });
  } catch (error) {
    next(error);
  }
});

// STEP 3: CREATE ARCHIVE APIs
router.get("/results/session/:sessionId", async (request, response, next) => {
  try {
    const { sessionId } = request.params;
    console.log("Fetching results for Session ID:", sessionId);
    
    // Check in-memory sessions first
    if (sessions[sessionId]) {
      return response.json({
        success: true,
        results: sessions[sessionId].results
      });
    }

    // Fallback to storageService using jobId (which we map to sessionId)
    const results = await storageService.getResults({ jobId: sessionId });
    response.json({
      success: true,
      results: results || []
    });
  } catch (error) {
    next(error);
  }
});

router.get("/results", async (request, response, next) => {
  try {
    // Return all session data combined
    let allResults = [];
    
    // Get from storage service (persisted)
    const storedResults = await storageService.getResults();
    allResults = [...storedResults];

    // Merge with any in-memory results that might not be in storage yet
    Object.values(sessions).forEach(session => {
      session.results.forEach(res => {
        if (!allResults.find(r => r.id === res.id)) {
          allResults.push(res);
        }
      });
    });

    response.json({
      success: true,
      count: allResults.length,
      results: allResults
    });
  } catch (error) {
    next(error);
  }
});

router.get("/results/:id", async (request, response, next) => {
  try {
    const scan = await storageService.getScanById(request.params.id);
    if (!scan) {
      return response.status(404).json({ success: false, message: "Scan result not found" });
    }

    const evidence = await storageService.getEvidenceByScanId(scan.id);
    response.json({
      success: true,
      result: {
        ...scan,
        evidence
      }
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/results/all", async (request, response, next) => {
  try {
    const success = await storageService.deleteAllScans();
    // Clear in-memory sessions too
    sessions = {};
    response.json({ success: true, message: "All scan results deleted" });
  } catch (error) {
    next(error);
  }
});

router.delete("/results/:id", async (request, response, next) => {
  try {
    const success = await storageService.deleteScan(request.params.id);
    let foundInSession = false;
    Object.values(sessions).forEach(session => {
      const initialLength = session.results.length;
      session.results = session.results.filter(r => r.id !== request.params.id);
      if (session.results.length < initialLength) foundInSession = true;
    });

    if (!success && !foundInSession) {
      return response.status(404).json({ success: false, message: "Scan not found" });
    }
    response.json({ success: true, message: "Scan result deleted" });
  } catch (error) {
    next(error);
  }
});

router.delete("/jobs/:jobId", (request, response) => {
  jobService.cancelJob(request.params.jobId);
  response.json({ success: true, message: "Intelligence gathering halted" });
});

router.get("/progress/:jobId", (request, response) => {
  response.setHeader("Content-Type", "text/event-stream");
  response.setHeader("Cache-Control", "no-cache");
  response.setHeader("Connection", "keep-alive");

  const send = (payload) => {
    response.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const job = jobService.getJob(request.params.jobId);
  if (!job) {
    send({ status: "failed", errors: ["Scan session lost due to server restart. Please scan again."] });
    response.end();
    return;
  }

  send(job);

  const unsubscribe = jobService.subscribe(request.params.jobId, (payload) => {
    send(payload);

    if (payload.status === "completed" || payload.status === "failed") {
      response.end();
      unsubscribe();
    }
  });

  request.on("close", () => {
    unsubscribe();
    response.end();
  });
});

export default router;
