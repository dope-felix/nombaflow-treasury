import logger from "../utils/logger.js";

export function errorHandler(err, req, res, next) {
  logger.error("unhandled_error", {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  res.status(err.status || 500).json({
    success: false,
    error: err.message || "Internal server error",
  });
}