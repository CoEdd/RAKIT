![Video Thumbnail](https://img.youtube.com/vi/_bi4Ol0QEL4/maxresdefault.jpg)

[Video tutorial](https://youtu.be/_bi4Ol0QEL4)

## ✨ Latest Updates

### Post-SOCrates Wrap-Up & End Session Flow (2025-11-09)
**Hybrid approach for natural session closure with appointment booking:**

- 🩺 **AI Wrap-Up**: After symptom exploration, AI naturally summarizes findings and provides safety recommendations
- 🤝 **User Control**: AI asks "Would you like to end the session?" - user confirms before closure
- 📱 **QR Code Booking**: Generates scannable QR code linking to appointment booking system
- 💾 **Session Preservation**: All medical history, symptoms, and summaries saved securely
- 🔗 **Direct Link**: Option to click link directly or scan QR with phone

**Quick Overview:**
1. AI completes SOCrates symptom exploration
2. AI provides clinical summary and safety suggestion
3. AI asks user to confirm session ending
4. User sees confirmation dialog
5. Upon confirmation, QR code generated for appointment booking
6. User scans QR or clicks link to schedule follow-up

For complete details, see:
- [END_SESSION_FLOW.md](./END_SESSION_FLOW.md) - Complete technical documentation
- [END_SESSION_COMPLETE.md](./END_SESSION_COMPLETE.md) - Implementation summary

### DeepSeek LLM Integration (2025-11-09)
The project now uses **DeepSeek** as the primary LLM provider with automatic OpenAI fallback:

- 🚀 **Primary LLM**: DeepSeek (20-40% cost reduction)
- 🔄 **Automatic Fallback**: OpenAI (zero-downtime guarantee)
- 🔒 **Unchanged**: STT (Whisper) and TTS (Azure) remain the same
- 📚 **Documentation**: See `DEEPSEEK_QUICK_START.md` for 5-minute setup

**Quick Setup:**
1. Get API key from [platform.deepseek.com](https://platform.deepseek.com)
2. Add to `.env.local`: `DEEPSEEK_API_KEY=your-key-here`
3. Restart server: `npm run dev`

For complete migration details, see:
- [DEEPSEEK_QUICK_START.md](./DEEPSEEK_QUICK_START.md) - Quick setup guide
- [DEEPSEEK_MIGRATION.md](./DEEPSEEK_MIGRATION.md) - Complete technical documentation
- [DEEPSEEK_CODE_CHANGES.md](./DEEPSEEK_CODE_CHANGES.md) - Detailed code diff
- [DEEPSEEK_MIGRATION_COMPLETE.md](./DEEPSEEK_MIGRATION_COMPLETE.md) - Migration summary

## Deploy on Elestio

The easiest way to deploy your Next.js app is to use the [Elestio Platform](https://ellest.io).

