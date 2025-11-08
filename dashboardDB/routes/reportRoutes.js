import express from "express";
import mongoose from "mongoose";
import Report from "../models/Report.js";
import Session from "../models/Session.js";
import Patient from "../models/Patient.js";
import { generateReportPDF } from "../utils/pdfGenerator.js";
import { sendReportEmail } from "../utils/emailService.js";

const router = express.Router();

// POST /api/report - Create report
router.post("/", async (req, res) => {
  try {
    console.log("📝 POST /api/report received");
    console.log("Body:", req.body);

    const { sessionId, name, email } = req.body;
    
    if (!sessionId || !name || !email) {
      return res.status(400).json({ 
        error: "Missing required fields",
        required: { sessionId: !!sessionId, name: !!name, email: !!email }
      });
    }

    const sessionObj = await Session.findById(sessionId).populate('patientId');
    
    if (!sessionObj) {
      return res.status(404).json({ 
        error: "Session not found",
        details: `Could not find session with ID: ${sessionId}`
      });
    }
    
    console.log("✅ Found session:", sessionObj._id);

    // Create report
    const newReport = new Report({ 
      sessionId: sessionObj._id, 
      name, 
      email,
      sent: false
    });
    await newReport.save();
    
    const reportData = await Report.findById(newReport._id)
      .populate({
        path: 'sessionId',
        populate: { path: 'patientId' }
      });
      
    // Prepare report data for PDF
    const reportForPDF = {
      id: reportData._id,
      name: reportData.name,
      email: reportData.email,
      patient: {
        name: reportData.sessionId.patientId.name,
        email: reportData.sessionId.patientId.email,
        gender: reportData.sessionId.patientId.gender,
        age: reportData.sessionId.patientId.age
      },
      session: {
        id: reportData.sessionId._id,
        date: reportData.sessionId.createdAt,
        vitals: reportData.sessionId.vitals,
        summary: reportData.sessionId.aiSummary,
        notes: reportData.sessionId.notes
      }
    };

    try {
      console.log('Generating PDF for report...');
      const pdfBuffer = await generateReportPDF(reportForPDF);
      console.log('PDF generated successfully, size:', pdfBuffer.length);
      
      console.log('Attempting to send email...');
      await sendReportEmail(
        reportData.email,
        reportData.name,
        pdfBuffer,
        reportData._id
      );

      await Report.findByIdAndUpdate(reportData._id, { sent: true });

      res.status(201).json({ 
        message: "Report saved and sent successfully", 
        report: {
          id: reportData._id,
          name: reportData.name,
          email: reportData.email,
          session: {
            id: reportData.sessionId._id,
            date: reportData.sessionId.createdAt,
            vitals: reportData.sessionId.vitals,
            summary: reportData.sessionId.aiSummary
          }
        }
      });
    } catch (error) {
      console.error("Error generating/sending PDF:", error);
      
      res.status(201).json({ 
        message: "Report saved but could not send email", 
        report: reportForPDF,
        emailError: {
          message: error.message,
          type: error.name
        }
      });
    }
  } catch (err) {
    console.error("❌ Error creating report:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/report - Get all reports
router.get("/", async (req, res) => {
  try {
    const reports = await Report.find()
      .populate({ 
        path: 'sessionId',
        populate: { path: 'patientId' }
      })
      .sort({ createdAt: -1 });
    res.json(reports);
  } catch (err) {
    console.error("❌ Error fetching reports:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
