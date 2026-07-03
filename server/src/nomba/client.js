import fetch from "node-fetch";
import { env } from "../config/env.js";
import { getAccessToken } from "./auth.js";
import logger from "../utils/logger.js";

export async function nombaRequest(method, path, body = null, merchantTxRef = null) {
  const token = await getAccessToken();

  const options = {
    method,
    headers: {
      "Authorization": `Bearer ${token}`,
      "accountId": env.nomba.accountId,
      "Content-Type": "application/json",
    },
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const baseUrl = env.nomba.baseUrl.replace(/\/+$/, "");
  const normalizedBaseUrl = /^\/v\d+\//.test(path)
    ? baseUrl.replace(/\/v\d+$/, "")
    : baseUrl;
  const url = `${normalizedBaseUrl}${path}`;

  logger.info("nomba_request_start", { method, path, merchantTxRef });

  const res = await fetch(url, options);
  const data = await res.json();

  if (!res.ok) {
    logger.error("nomba_request_failed", {
      method,
      path,
      status: res.status,
      error: data,
      merchantTxRef,
    });
    throw new Error(data.message || "Nomba API request failed");
  }

  logger.info("nomba_request_success", { method, path, merchantTxRef });

  return data;
}
