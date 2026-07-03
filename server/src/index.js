import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.js";
import { webhooksRouter } from "./routes/webhooks.js";
import { transfersRouter } from "./routes/transfers.js";
import { payoutsRouter } from "./routes/payouts.js";
import { transactionsRouter } from "./routes/transactions.js";
import { virtualAccountsRouter } from "./routes/virtualAccounts.js";
import { beneficiariesRouter } from "./routes/beneficiaries.js";
import { startReconciliationJob } from "./jobs/reconciliation.js";
import logger from "./utils/logger.js";

const app = express();

// connect to mongodb
await connectDB();

// middleware
app.use(cors());

// raw body for webhooks — must come before express.json()
app.use("/webhooks", express.raw({ type: "application/json" }));

// json parser for everything else
app.use(express.json());

// routes
app.use("/health", healthRouter);
app.use("/webhooks", webhooksRouter);
app.use("/transfers", transfersRouter);
app.use("/payouts", payoutsRouter);
app.use("/transactions", transactionsRouter);
app.use("/virtual-accounts", virtualAccountsRouter);
app.use("/beneficiaries", beneficiariesRouter);

// global error handler — must be last
app.use(errorHandler);

// start reconciliation cron job
startReconciliationJob();

// start server
app.listen(env.port, () => {
  logger.info("server_started", {
    app: "NombaFlow-Treasury",
    port: env.port,
    environment: env.isDev ? "development" : "production",
  });
});
