import mongoose from "mongoose";

const patientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    gender: { type: String, enum: ["male", "female", "other"] },
    age: { type: Number }
  },
  { timestamps: true, collection: "patients" }
);

export default mongoose.model("Patient", patientSchema);