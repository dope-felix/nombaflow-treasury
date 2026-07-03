import { nombaRequest } from "../nomba/client.js";
import { Transfer } from "../models/Transfer.js";
import { Transaction } from "../models/Transaction.js";
import { toKobo } from "../utils/kobo.js";
import logger from "../utils/logger.js";

export async function runReconciliation() {
  logger.info("reconciliation_start");

  const issues = [];

  try {
    // get yesterday's date range
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    const dateFrom = yesterday.toISOString().split("T")[0];
    const dateTo = dateFrom;

    // pull nomba's records
    const response = await nombaRequest(
      "GET",
      `/transactions?dateFrom=${dateFrom}&dateTo=${dateTo}&status=success`
    );

    const nombaTransactions = response.data?.transactions || [];

    logger.info("reconciliation_nomba_records_fetched", {
      count: nombaTransactions.length,
      dateFrom,
      dateTo,
    });

    for (const tx of nombaTransactions) {
      // save or update transaction record
      await Transaction.findOneAndUpdate(
        { merchantTxRef: tx.merchantTxRef },
        {
          merchantTxRef: tx.merchantTxRef,
          amount: tx.amount,
          status: tx.status,
          type: tx.type,
          reconciledAt: new Date(),
        },
        { upsert: true, new: true }
      );

      // check against local transfer records
      const local = await Transfer.findOne({
        merchantTxRef: tx.merchantTxRef,
      });

      if (!local) {
        // nomba has it, we don't
        issues.push({
          type: "orphan",
          merchantTxRef: tx.merchantTxRef,
          nombaAmount: tx.amount,
          message: "Transaction exists on Nomba but not in local DB",
        });

        await Transaction.findOneAndUpdate(
          { merchantTxRef: tx.merchantTxRef },
          { drift: true, driftReason: "orphan" }
        );

        logger.warn("reconciliation_orphan_found", {
          merchantTxRef: tx.merchantTxRef,
        });
      } else if (toKobo(local.amount) !== tx.amount) {
        // amount mismatch
        issues.push({
          type: "amount_drift",
          merchantTxRef: tx.merchantTxRef,
          localAmount: toKobo(local.amount),
          nombaAmount: tx.amount,
          message: "Amount mismatch between local DB and Nomba",
        });

        await Transaction.findOneAndUpdate(
          { merchantTxRef: tx.merchantTxRef },
          { drift: true, driftReason: "amount_drift" }
        );

        logger.warn("reconciliation_amount_drift", {
          merchantTxRef: tx.merchantTxRef,
          localAmount: toKobo(local.amount),
          nombaAmount: tx.amount,
        });
      } else if (local.status !== tx.status) {
        // status mismatch — webhook probably missed
        issues.push({
          type: "status_drift",
          merchantTxRef: tx.merchantTxRef,
          localStatus: local.status,
          nombaStatus: tx.status,
          message: "Status mismatch — updating local record",
        });

        // auto-heal status drift
        await Transfer.findOneAndUpdate(
          { merchantTxRef: tx.merchantTxRef },
          { status: tx.status }
        );

        await Transaction.findOneAndUpdate(
          { merchantTxRef: tx.merchantTxRef },
          { drift: true, driftReason: "status_drift" }
        );

        logger.warn("reconciliation_status_drift_healed", {
          merchantTxRef: tx.merchantTxRef,
          localStatus: local.status,
          nombaStatus: tx.status,
        });
      }
    }

    logger.info("reconciliation_complete", {
      totalChecked: nombaTransactions.length,
      totalIssues: issues.length,
    });

    return {
      success: true,
      totalChecked: nombaTransactions.length,
      totalIssues: issues.length,
      issues,
    };
  } catch (err) {
    logger.error("reconciliation_failed", { message: err.message });
    throw err;
  }
}
