import express from "express";
import mongoose from "mongoose";
import Session from "../models/Session.js";
import Patient from "../models/Patient.js";
import ChatMessage from "../models/ChatMessage.js";
import { generateAISummary } from "../utils/aiSummarizer.js";

const router = express.Router();

// POST /api/session - Create new session
router.post("/", async (req, res) => {
  console.log("🔔 POST /api/session hit. Body:", req.body);
  try {
    const { patientId, patient, vitals = {}, notes = '', chatLog = [], autoGenerateSummary = false } = req.body;

    let pid = patientId;
    
    // Create or find patient
    if (!pid) {
      if (patient && patient.email && patient.name) {
        let existingPatient = await Patient.findOne({ email: patient.email });
        if (existingPatient) {
          pid = existingPatient._id;
        } else {
          const newP = new Patient({ 
            name: patient.name, 
            email: patient.email,
            gender: patient.gender,
            age: patient.age
          });
          await newP.save();
          pid = newP._id;
        }
      } else {
        return res.status(400).json({ error: "patientId or patient {name, email} is required" });
      }
    }

    const patientObjectId = new mongoose.Types.ObjectId(pid);

    // Create session
    const newSession = new Session({ 
      patientId: patientObjectId, 
      vitals: {
        height_cm: vitals.height_cm,
        weight_kg: vitals.weight_kg,
        systolic_bp: vitals.systolic_bp,
        diastolic_bp: vitals.diastolic_bp,
        heart_rate: vitals.heart_rate || vitals.heartRate,
        spo2: vitals.spo2
      },
      notes,
      summaryStatus: autoGenerateSummary ? 'pending' : 'pending'
    });
    await newSession.save();

    // Save chat messages if provided
    if (chatLog && chatLog.length > 0) {
      const messages = chatLog.map(msg => ({
        sessionId: newSession._id,
        sender: msg.role === 'user' ? 'user' : 'bot',
        message: msg.message,
        timestamp: new Date()
      }));
      await ChatMessage.insertMany(messages);
    }

    // If autoGenerateSummary flag is true, fetch messages & call AI
    if (autoGenerateSummary) {
      try {
        const chatMessages = await ChatMessage.find({ sessionId: newSession._id }).lean();
        const aiSummary = await generateAISummary({ 
          vitals: newSession.vitals,
          chatMessages
        });
        newSession.aiSummary = aiSummary;
        newSession.summaryStatus = 'completed';
        await newSession.save();
      } catch (err) {
        console.error("⚠️ AI summary generation failed:", err.message);
        newSession.summaryStatus = 'failed';
        await newSession.save();
      }
    }

    console.log("✅ Saved session:", newSession._id);
    res.status(201).json({ 
      message: "Session saved successfully", 
      id: newSession._id,
      sessionId: newSession._id,
      summaryStatus: newSession.summaryStatus,
      aiSummary: newSession.aiSummary || null
    });
  } catch (error) {
    console.error("❌ Error saving session:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/session - Get all sessions
router.get("/", async (req, res) => {
  try {
    const sessions = await Session.find()
      .populate("patientId")
      .sort({ createdAt: -1 })
      .lean();
    res.json(sessions);
  } catch (error) {
    console.error("❌ Error fetching sessions:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/session/:sessionId - Get session by ID
router.get("/:sessionId", async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = await Session.findById(sessionId).populate("patientId").lean();
    if (!session) return res.status(404).json({ error: "Session not found" });

    // Get chat messages
    const chatLog = await ChatMessage.find({ sessionId: session._id })
      .sort({ timestamp: 1 })
      .lean();

    res.json({
      ...session,
      sessionId: session._id,
      chatLog: chatLog.map(msg => ({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        message: msg.message,
        timestamp: msg.timestamp
      }))
    });
  } catch (error) {
    console.error("❌ Error fetching session:", error);
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/session/:sessionId/summary - Update AI summary
// PATCH /api/session/:sessionId/summary - Update or generate AI summary
router.patch("/:sessionId/summary", async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { regenerate = false, aiSummary, summaryStatus } = req.body;

    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ error: "Session not found" });

    // Regenerate via AI if requested
    if (regenerate) {
      session.summaryStatus = 'pending';
      await session.save();
      try {
        const chatMessages = await ChatMessage.find({ sessionId: session._id }).lean();
        const newSummary = await generateAISummary({ vitals: session.vitals, chatMessages });
        session.aiSummary = newSummary;
        session.summaryStatus = 'completed';
        await session.save();
      } catch (err) {
        session.summaryStatus = 'failed';
        await session.save();
        return res.status(500).json({ error: "AI generation failed", details: err.message });
      }
    } else {
      // Manual update
      if (typeof aiSummary === 'string') session.aiSummary = aiSummary;
      if (summaryStatus) session.summaryStatus = summaryStatus;
      await session.save();
    }

    res.json({ message: "Summary updated", session });
  } catch (error) {
    console.error("❌ Error updating summary:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
