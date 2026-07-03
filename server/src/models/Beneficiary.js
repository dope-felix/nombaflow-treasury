import mongoose from "mongoose";

const beneficiarySchema = new mongoose.Schema(
  {
    accountNumber: { type: String, required: true },
    bankCode: { type: String, required: true },
    bankName: { type: String, required: true },
    accountName: { type: String, required: true },
    accountRef: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

export const Beneficiary = mongoose.model("Beneficiary", beneficiarySchema);