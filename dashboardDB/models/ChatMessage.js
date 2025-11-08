import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true },
    sender: { type: String, enum: ['bot', 'user'], required: true },
    message: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
  },
  { collection: "chat_messages" }
);

export default mongoose.model("ChatMessage", chatMessageSchema);
