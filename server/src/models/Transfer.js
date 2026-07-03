import mongoose from "mongoose";

const transferSchema = new mongoose.Schema(
  {
    merchantTxRef: { type: String, required: true, unique: true },
    batchRef: { type: String, required: true },
    accountNumber: { type: String, required: true },
    bankCode: { type: String, required: true },
    accountName: { type: String, required: true },
    amount: { type: Number, required: true },
    narration: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "success", "failed"],
      default: "pending",
    },
    failureReason: { type: String, default: null },
    nombaRef: { type: String, default: null },
  },
  { timestamps: true }
);

export const Transfer = mongoose.model("Transfer", transferSchema);
