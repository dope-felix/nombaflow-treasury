import express from "express";
import crypto from "crypto";
import { env } from "../config/env.js";
import { WebhookEvent } from "../models/WebhookEvent.js";
import { Transfer } from "../models/Transfer.js";
import { PayoutBatch } from "../models/PayoutBatch.js";
import logger from "../utils/logger.js";

export const webhooksRouter = express.Router();

webhooksRouter.get("/", async (req, res, next) => {
  try {
    const { limit = 25 } = req.query;

    const events = await WebhookEvent.find()
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit, 10) || 25, 100));

    return res.json({
      success: true,
      data: events,
    });
  } catch (err) {
    next(err);
  }
});

webhooksRouter.post(
  "/nomba",
  async (req, res) => {
    // step 1 — verify signature
    const signature = req.headers["nomba-signature"];

    const expected = crypto
      .createHmac("sha256", env.nomba.webhookSecret)
      .update(req.body)
      .digest("hex");

    const signatureBuffer = Buffer.from(signature || "", "hex");
    const expectedBuffer = Buffer.from(expected, "hex");
    const validSignature =
      signatureBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(signatureBuffer, expectedBuffer);

    if (!validSignature) {
      logger.warn("webhook_signature_invalid");
      return res.status(401).json({ error: "Invalid signature" });
    }

    // step 2 — parse payload
    const event = JSON.parse(req.body.toString());

    logger.info("webhook_received", {
      requestId: event.requestId,
      eventType: event.type,
    });

    // step 3 — check for duplicate
    try {
      await WebhookEvent.create({
        requestId: event.requestId,
        eventType: event.type,
        payload: event,
      });
    } catch (err) {
      if (err.code === 11000) {
        logger.warn("webhook_duplicate_ignored", { requestId: event.requestId });
        return res.sendStatus(200);
      }
      throw err;
    }

    // step 4 — handle by event type
    try {
      switch (event.type) {
        case "payout_success":
        case "transfer.success":
          await handleTransferSuccess(event.data);
          break;

        case "payout_failed":
        case "payout_refund":
        case "transfer.failed":
          await handleTransferFailed(event.data);
          break;

        case "virtual_account.funded":
          await handleVirtualAccountFunded(event.data);
          break;

        case "payment_success":
          logger.info("payment_success_received", { data: event.data });
          break;

        default:
          logger.warn("webhook_unhandled_event", { type: event.type });
      }
    } catch (err) {
      logger.error("webhook_handler_error", { message: err.message });
    }

    // step 5 — always acknowledge
    return res.sendStatus(200);
  }
);

async function handleTransferSuccess(data) {
  const merchantTxRef = data.merchantTxRef || data.merchant_tx_ref || data.transactionRef;
  if (!merchantTxRef) {
    logger.warn("transfer_success_missing_reference", { data });
    return;
  }

  const transfer = await Transfer.findOne({ merchantTxRef });
  if (!transfer) {
    logger.warn("transfer_not_found_on_success", {
      merchantTxRef,
    });
    return;
  }

  if (transfer.status !== "pending") {
    logger.info("transfer_success_already_final", {
      merchantTxRef,
      status: transfer.status,
    });
    return;
  }

  transfer.status = "success";
  transfer.nombaRef = data.reference || data.transactionRef || data.sessionId;
  await transfer.save();

  await updateBatchProgress(transfer.batchRef, "success");

  logger.info("transfer_success_processed", {
    merchantTxRef,
  });
}

async function handleTransferFailed(data) {
  const merchantTxRef = data.merchantTxRef || data.merchant_tx_ref || data.transactionRef;
  if (!merchantTxRef) {
    logger.warn("transfer_failure_missing_reference", { data });
    return;
  }

  const transfer = await Transfer.findOne({ merchantTxRef });
  if (!transfer) {
    logger.warn("transfer_not_found_on_failure", {
      merchantTxRef,
    });
    return;
  }

  if (transfer.status !== "pending") {
    logger.info("transfer_failure_already_final", {
      merchantTxRef,
      status: transfer.status,
    });
    return;
  }

  transfer.status = "failed";
  await transfer.save();

  await updateBatchProgress(transfer.batchRef, "failed");

  logger.info("transfer_failed_processed", {
    merchantTxRef,
  });
}

async function handleVirtualAccountFunded(data) {
  logger.info("virtual_account_funded", {
    accountRef: data.accountRef,
    amountReceived: data.amount,
  });
}

async function updateBatchProgress(batchRef, result) {
  const batch = await PayoutBatch.findOne({ batchRef });
  if (!batch) return;

  if (result === "success") {
    batch.successCount += 1;
  } else {
    batch.failureCount += 1;
  }

  const total = batch.successCount + batch.failureCount;

  if (total >= batch.totalRecipients) {
    batch.status =
      batch.failureCount === 0
        ? "completed"
        : batch.successCount === 0
        ? "failed"
        : "partial";
  } else {
    batch.status = "processing";
  }

  await batch.save();

  logger.info("batch_progress_updated", {
    batchRef,
    successCount: batch.successCount,
    failureCount: batch.failureCount,
    status: batch.status,
  });
}
