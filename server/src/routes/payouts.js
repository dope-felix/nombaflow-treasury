import express from "express";
import { PayoutBatch } from "../models/PayoutBatch.js";
import { Transfer } from "../models/Transfer.js";
import { lookupAccount, initiateTransfer } from "../nomba/transfers.js";
import { generateTxRef } from "../utils/idempotency.js";
import { toKobo } from "../utils/kobo.js";
import logger from "../utils/logger.js";

export const payoutsRouter = express.Router();

payoutsRouter.post("/", async (req, res, next) => {
  try {
    const { description, recipients } = req.body;

    if (!description || !recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({
        success: false,
        error: "description and recipients array are required",
      });
    }

    const batchRef = generateTxRef("batch");
    const totalAmount = recipients.reduce((sum, r) => sum + Number(r.amount || 0), 0);

    const batch = await PayoutBatch.create({
      batchRef,
      description,
      totalAmount: toKobo(totalAmount),
      totalRecipients: recipients.length,
      status: "processing",
    });

    logger.info("batch_created", {
      batchRef,
      totalRecipients: recipients.length,
      totalAmount,
    });

    res.status(202).json({
      success: true,
      message: "Payout batch accepted and processing",
      data: { batchRef, totalRecipients: recipients.length, totalAmount },
    });

    for (const recipient of recipients) {
      const merchantTxRef = generateTxRef("transfer");

      try {
        const lookup = await lookupAccount(recipient.bankCode, recipient.accountNumber);

        await Transfer.create({
          merchantTxRef,
          batchRef,
          accountNumber: recipient.accountNumber,
          bankCode: recipient.bankCode,
          accountName: lookup.accountName,
          amount: Number(recipient.amount || 0),
          narration: recipient.narration || description,
          status: "pending",
        });

        const result = await initiateTransfer({
          amount: recipient.amount,
          bankCode: recipient.bankCode,
          accountNumber: recipient.accountNumber,
          accountName: lookup.accountName,
          narration: recipient.narration || description,
          batchRef,
          merchantTxRef,
        });

        logger.info("batch_transfer_initiated", {
          batchRef,
          merchantTxRef: result.merchantTxRef,
          accountNumber: recipient.accountNumber,
        });
      } catch (err) {
        logger.error("batch_transfer_error", {
          batchRef,
          merchantTxRef,
          accountNumber: recipient.accountNumber,
          error: err.message,
        });

        await Transfer.findOneAndUpdate(
          { merchantTxRef },
          { status: "failed", failureReason: err.message }
        );

        batch.failureCount += 1;
        updateBatchStatus(batch);
        await batch.save();
      }
    }

    logger.info("batch_processing_complete", { batchRef });
  } catch (err) {
    next(err);
  }
});

function updateBatchStatus(batch) {
  const processed = batch.successCount + batch.failureCount;

  if (processed < batch.totalRecipients) {
    batch.status = "processing";
    return;
  }

  if (batch.failureCount === 0) {
    batch.status = "completed";
  } else if (batch.successCount === 0) {
    batch.status = "failed";
  } else {
    batch.status = "partial";
  }
}

payoutsRouter.get("/:batchRef", async (req, res, next) => {
  try {
    const { batchRef } = req.params;

    const batch = await PayoutBatch.findOne({ batchRef });
    if (!batch) {
      return res.status(404).json({
        success: false,
        error: "Batch not found",
      });
    }

    const transfers = await Transfer.find({ batchRef });

    return res.json({
      success: true,
      data: { batch, transfers },
    });
  } catch (err) {
    next(err);
  }
});

payoutsRouter.get("/", async (req, res, next) => {
  try {
    const batches = await PayoutBatch.find().sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: batches,
    });
  } catch (err) {
    next(err);
  }
});
