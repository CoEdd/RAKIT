import express from "express";
import Patient from "../models/Patient.js";
import Session from "../models/Session.js";
import ChatMessage from "../models/ChatMessage.js";

const router = express.Router();

// POST /api/patient - Create patient
router.post("/", async (req, res) => {
  try {
    const { name, email, gender, age } = req.body;
    if (!name || !email) {
      return res.status(400).json({ message: "name and email are required" });
    }

    let existing = await Patient.findOne({ email });
    if (existing) {
      return res.status(200).json({ message: "Patient already exists", patient: existing });
    }

    const p = new Patient({ name, email, gender, age });
    await p.save();
    res.status(201).json({ message: "Patient created", patient: p });
  } catch (error) {
    console.error("❌ Error creating patient:", error);
    res.status(500).json({ message: "Failed to create patient", error: error.message });
  }
});

// GET /api/patient - List patients
router.get("/", async (req, res) => {
  try {
    const patients = await Patient.find().sort({ createdAt: -1 });
    res.json(patients);
  } catch (error) {
    console.error("❌ Error fetching patients:", error);
    res.status(500).json({ message: "Failed to fetch patients", error: error.message });
  }
});

// GET /api/patient/:id - Get single patient
router.get("/:id", async (req, res) => {
  try {
    const p = await Patient.findById(req.params.id);
    if (!p) return res.status(404).json({ message: "Patient not found" });
    res.json(p);
  } catch (error) {
    console.error("❌ Error fetching patient:", error);
    res.status(500).json({ message: "Failed to fetch patient", error: error.message });
  }
});

// GET /api/patient/:id/history - Get patient history
router.get("/:id/history", async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) {
      return res.status(404).json({ message: "Patient not found" });
    }

    const sessions = await Session.find({ patientId: patient._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      name: patient.name,
      email: patient.email,
      gender: patient.gender,
      age: patient.age,
      sessions: sessions.map(session => ({
        sessionId: session._id,
        createdAt: session.createdAt,
        vitals: session.vitals,
        aiSummary: session.aiSummary,
        summaryStatus: session.summaryStatus
      }))
    });

  } catch (error) {
    console.error("❌ Error fetching patient history:", error);
    res.status(500).json({ 
      message: "Failed to fetch patient history", 
      error: error.message 
    });
  }
});

export default router;
