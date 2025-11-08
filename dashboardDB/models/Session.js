import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    vitals: {
      height_cm: Number,
      weight_kg: Number,
      systolic_bp: Number,
      diastolic_bp: Number,
      heart_rate: Number,
      spo2: Number
    },
    aiSummary: { type: String, default: null },
    summaryStatus: { 
      type: String, 
      enum: ['pending', 'completed', 'failed'], 
      default: 'pending' 
    },
    notes: { type: String, default: '' }
  },
  { timestamps: true, collection: "sessions" }
);

export default mongoose.model("Session", sessionSchema);
