import express from "express";
import ChatMessage from "../models/ChatMessage.js";

const router = express.Router();

// Get all chat messages
router.get("/", async (req, res) => {
  try {
    const messages = await ChatMessage.find().populate("sessionId");
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get chat messages by session ID
router.get("/session/:sessionId", async (req, res) => {
  try {
    const messages = await ChatMessage.find({ sessionId: req.params.sessionId }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new chat message
router.post("/", async (req, res) => {
  try {
    const message = new ChatMessage(req.body);
    await message.save();
    res.status(201).json(message);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Delete a chat message
router.delete("/:id", async (req, res) => {
  try {
    await ChatMessage.findByIdAndDelete(req.params.id);
    res.json({ message: "Chat message deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
