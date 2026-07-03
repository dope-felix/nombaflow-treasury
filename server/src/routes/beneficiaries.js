import express from "express";
import { Beneficiary } from "../models/Beneficiary.js";
import { lookupAccount } from "../nomba/transfers.js";
import { generateTxRef } from "../utils/idempotency.js";
import logger from "../utils/logger.js";

export const beneficiariesRouter = express.Router();

// get all saved beneficiaries
beneficiariesRouter.get("/", async (req, res, next) => {
  try {
    const beneficiaries = await Beneficiary.find().sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: beneficiaries,
    });
  } catch (err) {
    next(err);
  }
});

// add and verify a new beneficiary
beneficiariesRouter.post("/", async (req, res, next) => {
  try {
    const { accountNumber, bankCode, bankName } = req.body;

    if (!accountNumber || !bankCode) {
      return res.status(400).json({
        success: false,
        error: "accountNumber and bankCode are required",
      });
    }

    // check if already saved
    const existing = await Beneficiary.findOne({ accountNumber, bankCode });
    if (existing) {
      return res.json({
        success: true,
        data: existing,
        message: "Beneficiary already exists",
      });
    }

    // lookup from Nomba to verify
    const lookup = await lookupAccount(bankCode, accountNumber);

    const beneficiary = await Beneficiary.create({
      accountNumber,
      bankCode,
      bankName: bankName || lookup.bankName || "Unknown bank",
      accountName: lookup.accountName,
      accountRef: generateTxRef("ben"),
    });

    logger.info("beneficiary_saved", {
      accountNumber,
      accountName: lookup.accountName,
    });

    return res.status(201).json({
      success: true,
      data: beneficiary,
    });
  } catch (err) {
    next(err);
  }
});

// delete a beneficiary
beneficiariesRouter.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;

    await Beneficiary.findByIdAndDelete(id);

    logger.info("beneficiary_deleted", { id });

    return res.json({
      success: true,
      message: "Beneficiary removed",
    });
  } catch (err) {
    next(err);
  }
});
