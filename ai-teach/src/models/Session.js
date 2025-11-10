import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant', 'system'],
    required: true
  },
  content: {
    type: String,
    required: true
  }
}, { _id: false, timestamps: true });

const SessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  teacher: {
    type: String,
    required: false
  },
  messages: [MessageSchema],
  knowledgeSummary: {
    type: [String],
    default: []
  },
  medicalSummary: {
    type: String,
    default: null
  },
  symptomSummary: {
    type: String,
    default: null
  },
  diagnosticSummary: {
    type: String,
    default: null
  },
  postSocratesExchanges: {
    type: Number,
    default: 0
  },
  completed: {
    type: Boolean,
    default: false
  },
  completedAt: {
    type: Date,
    default: null
  },
  appointmentQRCode: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.models.Session || mongoose.model('Session', SessionSchema);