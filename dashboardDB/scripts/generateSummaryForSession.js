import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Session from '../models/Session.js';
import ChatMessage from '../models/ChatMessage.js';
import { generateAISummary } from '../utils/aiSummarizer.js';

dotenv.config();

async function run() {
  try {
    const sessionId = process.argv[2];
    if (!sessionId) {
      console.error('Usage: node scripts/generateSummaryForSession.js <sessionId>');
      process.exit(1);
    }

    const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/rakit';
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');

    const session = await Session.findById(sessionId);
    if (!session) {
      console.error('❌ Session not found');
      process.exit(1);
    }

    const chatMessages = await ChatMessage.find({ sessionId }).lean();
    console.log(`🗨️ Loaded ${chatMessages.length} chat messages.`);

    console.log('🤖 Generating AI summary...');
    const aiSummary = await generateAISummary({ vitals: session.vitals, chatMessages });

    session.aiSummary = aiSummary;
    session.summaryStatus = 'completed';
    await session.save();

    console.log('✅ Summary saved. Output:\n');
    console.log(aiSummary);
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

run();
