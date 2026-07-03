import { nombaRequest } from "./client.js";
import logger from "../utils/logger.js";

export async function fetchTransactions({ dateFrom, dateTo, status, type } = {}) {
  const params = new URLSearchParams();

  if (dateFrom) params.append("dateFrom", dateFrom);
  if (dateTo) params.append("dateTo", dateTo);
  if (status) params.append("status", status);
  if (type) params.append("type", type);

  const query = params.toString() ? `?${params.toString()}` : "";

  logger.info("transactions_fetch_start", { dateFrom, dateTo, status });

  const data = await nombaRequest("GET", `/transactions${query}`);

  logger.info("transactions_fetched", {
    count: data.data?.transactions?.length || 0,
  });

  return data.data;
}

export async function fetchTransaction(merchantTxRef) {
  logger.info("transaction_fetch_single", { merchantTxRef });

  const data = await nombaRequest(
    "GET",
    `/transactions/${merchantTxRef}`,
    null,
    merchantTxRef
  );

  return data.data;
}
