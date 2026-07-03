import express from "express";
import { lookupAccount, initiateTransfer, getTransferStatus } from "../nomba/transfers.js";
import { Beneficiary } from "../models/Beneficiary.js";
import { Transfer } from "../models/Transfer.js";
import { generateTxRef } from "../utils/idempotency.js";
import logger from "../utils/logger.js";

export const transfersRouter = express.Router();

// lookup account name before transfer
transfersRouter.post("/lookup", async (req, res, next) => {
  try {
    const { bankCode, accountNumber } = req.body;

    if (!bankCode || !accountNumber) {
      return res.status(400).json({
        success: false,
        error: "bankCode and accountNumber are required",
      });
    }

    const result = await lookupAccount(bankCode, accountNumber);
    const safeBankName = result.bankName || "Unknown bank";

    // save to beneficiaries for future reuse
    await Beneficiary.findOneAndUpdate(
      { accountNumber, bankCode },
      {
        accountNumber,
        bankCode,
        bankName: safeBankName,
        accountName: result.accountName,
        accountRef: generateTxRef("ben"),
      },
      { upsert: true, new: true }
    );

    return res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

// initiate a single transfer
transfersRouter.post("/", async (req, res, next) => {
  try {
    const { amount, bankCode, accountNumber, accountName, narration, batchRef } = req.body;

    if (!amount || !bankCode || !accountNumber || !accountName || !batchRef) {
      return res.status(400).json({
        success: false,
        error: "amount, bankCode, accountNumber, accountName and batchRef are required",
      });
    }

    const merchantTxRef = generateTxRef("transfer");

    // save transfer record immediately
    await Transfer.create({
      merchantTxRef,
      batchRef,
      accountNumber,
      bankCode,
      accountName,
      amount,
      narration: narration || "NombaFlow Treasury Payout",
      status: "pending",
    });

    let result;
    try {
      result = await initiateTransfer({
        amount,
        bankCode,
        accountNumber,
        accountName,
        narration: narration || "NombaFlow Treasury Payout",
        batchRef,
        merchantTxRef,
      });
    } catch (err) {
      await Transfer.findOneAndUpdate(
        { merchantTxRef },
        { status: "failed", failureReason: err.message }
      );
      throw err;
    }

    logger.info("transfer_record_saved", {
      merchantTxRef,
    });

    return res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

// check transfer status
transfersRouter.get("/:merchantTxRef", async (req, res, next) => {
  try {
    const { merchantTxRef } = req.params;

    const local = await Transfer.findOne({ merchantTxRef });
    if (!local) {
      return res.status(404).json({
        success: false,
        error: "Transfer not found",
      });
    }

    const nombaStatus = await getTransferStatus(merchantTxRef);

    return res.json({
      success: true,
      data: {
        local,
        nomba: nombaStatus,
      },
    });
  } catch (err) {
    next(err);
  }
});
