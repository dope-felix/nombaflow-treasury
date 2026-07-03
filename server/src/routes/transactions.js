import express from "express";
import { Transaction } from "../models/Transaction.js";
import { Transfer } from "../models/Transfer.js";
import { runReconciliation } from "../services/reconciliation.js";
import logger from "../utils/logger.js";

export const transactionsRouter = express.Router();

// get all transactions with optional filters
transactionsRouter.get("/", async (req, res, next) => {
  try {
    const { status, drift, limit = 50, page = 1 } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (drift !== undefined) filter.drift = drift === "true";

    const transactions = await Transaction.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Transaction.countDocuments(filter);

    return res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// manually trigger reconciliation
transactionsRouter.post("/reconcile", async (req, res, next) => {
  try {
    logger.info("manual_reconciliation_triggered");

    const result = await runReconciliation();

    return res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

// get drift report
transactionsRouter.get("/report/drift", async (req, res, next) => {
  try {
    const driftedTransactions = await Transaction.find({ drift: true })
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: {
        total: driftedTransactions.length,
        transactions: driftedTransactions,
      },
    });
  } catch (err) {
    next(err);
  }
});

// get single transaction by merchantTxRef
transactionsRouter.get("/:merchantTxRef", async (req, res, next) => {
  try {
    const { merchantTxRef } = req.params;

    const transaction = await Transaction.findOne({ merchantTxRef });
    const transfer = await Transfer.findOne({ merchantTxRef });

    if (!transaction && !transfer) {
      return res.status(404).json({
        success: false,
        error: "Transaction not found",
      });
    }

    return res.json({
      success: true,
      data: { transaction, transfer },
    });
  } catch (err) {
    next(err);
  }
});
