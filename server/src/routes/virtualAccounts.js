import express from "express";
import { createVirtualAccount, getVirtualAccount } from "../nomba/virtualAccounts.js";
import logger from "../utils/logger.js";

export const virtualAccountsRouter = express.Router();

// create a virtual account
virtualAccountsRouter.post("/", async (req, res, next) => {
  try {
    const { accountName, amount, expiryDate } = req.body;

    if (!accountName) {
      return res.status(400).json({
        success: false,
        error: "accountName is required",
      });
    }

    const result = await createVirtualAccount({
      accountName,
      amount,
      expiryDate,
    });

    logger.info("virtual_account_route_success", {
      accountRef: result?.accountRef,
    });

    return res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

// get virtual account details
virtualAccountsRouter.get("/:accountId", async (req, res, next) => {
  try {
    const { accountId } = req.params;

    const result = await getVirtualAccount(accountId);

    return res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});