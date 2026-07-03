import crypto from "crypto";

export function generateTxRef(prefix = "tx") {
  const timestamp = Date.now();
  const random = crypto.randomBytes(6).toString("hex");
  return `${prefix}_${timestamp}_${random}`;
}