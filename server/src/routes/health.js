import express from "express";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { getAccessToken } from "../nomba/auth.js";
import logger from "../utils/logger.js";

export const healthRouter = express.Router();

healthRouter.get("/", async (req, res) => {
  const health = {
    app: "NombaFlow-Treasury",
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: env.isDev ? "development" : "production",
    services: {
      mongodb: "unknown",
      nomba: "unknown",
    },
  };

  // check mongodb
  try {
    const dbState = mongoose.connection.readyState;
    health.services.mongodb = dbState === 1 ? "connected" : "disconnected";
  } catch (err) {
    health.services.mongodb = "error";
  }

  // check nomba token
  try {
    await getAccessToken();
    health.services.nomba = "connected";
  } catch (err) {
    health.services.nomba = "error";
    health.status = "degraded";
  }

  const statusCode = health.status === "ok" ? 200 : 503;

  logger.info("health_check", { status: health.status });

  return res.status(statusCode).json(health);
});