import mongoose from "mongoose";

const payoutBatchSchema = new mongoose.Schema(
  {
    batchRef: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    totalAmount: { type: Number, required: true },
    totalRecipients: { type: Number, required: true },
    successCount: { type: Number, default: 0 },
    failureCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "partial", "failed"],
      default: "pending",
    },
  },
  { timestamps: true }
);

export const PayoutBatch = mongoose.model("PayoutBatch", payoutBatchSchema);