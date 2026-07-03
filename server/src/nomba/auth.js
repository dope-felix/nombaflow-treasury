import fetch from "node-fetch";
import { env } from "../config/env.js";
import logger from "../utils/logger.js";

let cachedToken = null;
let tokenExpiresAt = null;

export async function getAccessToken() {
  const now = Date.now();

  if (cachedToken && tokenExpiresAt && now < tokenExpiresAt) {
    logger.info("token_cache_hit");
    return cachedToken;
  }

  logger.info("token_fetch_start");

  const res = await fetch(`${env.nomba.baseUrl}/auth/token/issue`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "accountId": env.nomba.accountId,
    },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env.nomba.clientId,
      client_secret: env.nomba.clientSecret,
    }),
  });

  if (!res.ok) {
    const error = await res.json();
    logger.error("token_fetch_failed", { status: res.status, error });
    throw new Error("Failed to fetch Nomba access token");
  }

  const { data } = await res.json();

  cachedToken = data.access_token;
  tokenExpiresAt = now + 55 * 60 * 1000;

  logger.info("token_fetch_success", {
    expiresAt: new Date(tokenExpiresAt).toISOString(),
  });

  return cachedToken;
}

export function clearTokenCache() {
  cachedToken = null;
  tokenExpiresAt = null;
}