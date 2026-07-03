import { nombaRequest } from "./client.js";
import { generateTxRef } from "../utils/idempotency.js";
import { toKobo } from "../utils/kobo.js";
import logger from "../utils/logger.js";

export async function createVirtualAccount({ accountName, amount, expiryDate }) {
  const accountRef = generateTxRef("va");

  logger.info("virtual_account_create_start", { accountRef, accountName });

  const body = {
    accountRef,
    accountName,
  };

  if (amount) body.amount = toKobo(amount);
  if (expiryDate) body.expiryDate = expiryDate;

  const data = await nombaRequest("POST", "/accounts/virtual", body, accountRef);

  logger.info("virtual_account_created", {
    accountRef,
    accountId: data.data?.accountId,
  });

  return data.data;
}

export async function getVirtualAccount(accountId) {
  logger.info("virtual_account_fetch", { accountId });

  const data = await nombaRequest(
    "GET",
    `/accounts/virtual/${accountId}`,
    null,
    accountId
  );

  return data.data;
}