import cron from "node-cron";
import { scanUrl } from "./scanOrchestrator.js";
import { storageService } from "./storageService.js";

export const startMonitoringService = () => {
  cron.schedule("0 * * * *", async () => {
    const results = await storageService.getResults();
    const monitoredTargets = results
      .filter((scan) => scan.classification !== "Safe")
      .slice(0, 5);

    await Promise.allSettled(
      monitoredTargets.map((scan) => scanUrl(scan.normalizedUrl, "scheduled-monitoring"))
    );
  });
};

