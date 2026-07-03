import cron from "node-cron";
import { runReconciliation } from "../services/reconciliation.js";
import logger from "../utils/logger.js";

export function startReconciliationJob() {
  // runs every night at midnight
  cron.schedule("0 0 * * *", async () => {
    logger.info("reconciliation_job_triggered");

    try {
      const result = await runReconciliation();

      if (result.totalIssues > 0) {
        logger.warn("reconciliation_issues_detected", {
          totalIssues: result.totalIssues,
          issues: result.issues,
        });
      } else {
        logger.info("reconciliation_clean", {
          totalChecked: result.totalChecked,
        });
      }
    } catch (err) {
      logger.error("reconciliation_job_failed", { message: err.message });
    }
  });

  logger.info("reconciliation_job_scheduled", {
    schedule: "daily at midnight",
  });
}