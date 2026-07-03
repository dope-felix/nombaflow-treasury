import express from "express";

export function rawBodyMiddleware(req, res, next) {
  express.raw({ type: "application/json" })(req, res, (err) => {
    if (err) return next(err);
    next();
  });
}