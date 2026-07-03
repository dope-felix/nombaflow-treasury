import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    merchantTxRef: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    status: { type: String, required: true },
    type: { type: String, required: true },
    reconciledAt: { type: Date, default: null },
    drift: { type: Boolean, default: false },
    driftReason: { type: String, default: null },
  },
  { timestamps: true }
);

export const Transaction = mongoose.model("Transaction", transactionSchema);