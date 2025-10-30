import mongoose from 'mongoose';

const ParameterSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    bloodPressure: {
      systolic: { type: Number, default: null },
      diastolic: { type: Number, default: null },
    },
    oxygenLevel: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    heartRate: {
      type: Number,
      default: null,
      min: 0,
    },
    height: {
      type: Number,
      default: null,
      min: 0,
    },
    weight: {
      type: Number,
      default: null,
      min: 0,
    },
    ecgStatus: {
      type: String,
      default: null,
    },
    glucoseLevel: {
      type: Number,
      default: null,
      min: 0,
    },
    age: {
      type: Number,
      default: null,
      min: 0,
      max: 150,
    },
    gender: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Parameter || mongoose.model('Parameter', ParameterSchema);
