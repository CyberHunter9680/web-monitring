import { Router } from "express";
import { exportService } from "../services/exportService.js";

const router = Router();

router.get("/export", async (request, response, next) => {
  try {
    const format = request.query.format === "excel" ? "excel" : "pdf";
    const sessionId = request.query.sessionId;
    const file = await exportService.exportAllScans(format, sessionId);
    response.json({
      success: true,
      format,
      downloadUrl: file.publicPath
    });
  } catch (error) {
    next(error);
  }
});

router.get("/report/:id", async (request, response, next) => {
  try {
    const { storageService } = await import("../services/storageService.js");
    const scan = await storageService.getScanById(request.params.id);
    if (!scan) return response.status(404).json({ success: false, message: "Scan not found" });

    if (scan.pdfReportPath) {
      return response.json({ success: true, downloadUrl: scan.pdfReportPath });
    }

    const evidence = await storageService.getEvidenceByScanId(scan.id);
    const pdfPath = await exportService.generateDetailedPdf(scan, evidence);
    
    await storageService.updateScan(scan.id, { pdfReportPath: pdfPath });
    
    response.json({
      success: true,
      downloadUrl: pdfPath
    });
  } catch (error) {
    next(error);
  }
});

export default router;

