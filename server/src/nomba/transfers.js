import { nombaRequest } from "./client.js";
import { generateTxRef } from "../utils/idempotency.js";
import { toKobo } from "../utils/kobo.js";
import logger from "../utils/logger.js";

export async function lookupAccount(bankCode, accountNumber) {
  logger.info("account_lookup_start", { bankCode, accountNumber });

  const data = await nombaRequest("POST", "/transfers/bank/lookup", {
    bankCode,
    accountNumber,
  });

  logger.info("account_lookup_success", {
    bankCode,
    accountNumber,
    accountName: data.data.accountName,
  });

  return data.data;
}

export async function initiateTransfer({
  amount,
  bankCode,
  accountNumber,
  accountName,
  narration,
  batchRef,
  merchantTxRef = generateTxRef("transfer"),
}) {
  const amountInKobo = toKobo(amount);

  logger.info("transfer_start", {
    merchantTxRef,
    amount: amountInKobo,
    accountNumber,
    batchRef,
  });

  const data = await nombaRequest(
    "POST",
    "/transfers/bank",
    {
      amount: amountInKobo,
      bankCode,
      accountNumber,
      accountName,
      senderName: "NombaFlow Treasury",
      narration,
      merchantTxRef,
    },
    merchantTxRef
  );

  logger.info("transfer_initiated", {
    merchantTxRef,
    nombaRef: data.data?.reference,
  });

  return { merchantTxRef, ...data.data };
}

export async function getTransferStatus(merchantTxRef) {
  logger.info("transfer_status_check", { merchantTxRef });

  const data = await nombaRequest(
    "GET",
    `/transfers/${merchantTxRef}`,
    null,
    merchantTxRef
  );

  return data.data;
}
