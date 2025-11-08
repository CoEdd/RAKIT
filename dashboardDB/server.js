import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";

import sessionRoutes from "./routes/sessionRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import chatMessageRoutes from "./routes/chatMessageRoutes.js";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(express.json());

// Database connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/rakit';
mongoose.connect(MONGO_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");
    console.log("📂 Current database:", mongoose.connection.name);
  })
  .catch(err => console.error("❌ MongoDB connection error:", err));

// Routes
app.use("/api/session", sessionRoutes);
app.use("/api/report", reportRoutes);
app.use("/api/patient", patientRoutes);
app.use("/api/chat_message", chatMessageRoutes);

app.get("/", (req, res) => {
  res.send("🩺 RAKIT Backend is Alive!");
});

// Error handling for undefined routes
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("❌ Server error:", err);
  res.status(500).json({ 
    error: "Internal server error",
    message: err.message 
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log("📍 API endpoints:");
  console.log("   GET    /api/session");
  console.log("   POST   /api/session");
  console.log("   GET    /api/patient");
  console.log("   POST   /api/patient");
  console.log("   GET    /api/report");
  console.log("   POST   /api/report");
  console.log("   GET    /api/chat_message");
  console.log("   POST   /api/chat_message");
});
