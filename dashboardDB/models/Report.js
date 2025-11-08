import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    pdfUrl: { type: String },
    sent: { type: Boolean, default: false }
  },
  { 
    timestamps: true, 
    collection: "reports"
  }
);

export default mongoose.model("Report", reportSchema);
