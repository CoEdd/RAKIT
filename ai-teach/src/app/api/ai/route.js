import OpenAI from "openai";
import connectToDatabase from '@/lib/mongodb';
import Session from '@/models/Session';
import { getSessionParameters } from '@/lib/sessionParameters';

const openai = new OpenAI({
  apiKey: process.env["OPENAI_API_KEY"],
});

export async function GET(req) {
  const url = req.nextUrl;
  const question =
    url.searchParams.get("question") ||
    "I feel lightheaded and my blood pressure seems high. What should I do?";
  const speechTone = url.searchParams.get("speech") || "formal";
  const sessionId = url.searchParams.get("sessionId");
  // Get language from request parameters instead of detecting it
  const language = url.searchParams.get("language") || "english"; // Default to English

  let vitals = {};
  const metricsParam = url.searchParams.get("metrics");
  if (metricsParam) {
    try {
      vitals = JSON.parse(metricsParam);
    } catch {
      vitals = {};
    }
  }

  // Fetch previous conversation history and medical summary from MongoDB
  let conversationHistory = [];
  let session = null;
  let sessionParameters = null;
  let medicalSummary = null;
  if (sessionId) {
    try {
      await connectToDatabase();
      session = await Session.findOne({ sessionId });
      
      if (session) {
        // Extract medical summary if available
        medicalSummary = session.medicalSummary || null;
        
        // Convert stored messages to OpenAI format
        if (session.messages) {
          conversationHistory = session.messages.map(msg => ({
            role: msg.role,
            content: msg.content
          }));
        }
      }

      sessionParameters = await getSessionParameters(sessionId);
    } catch (error) {
      console.error('Error fetching session history:', error);
    }
  }

  const parameterSummary = sessionParameters
    ? JSON.stringify(sessionParameters, null, 2)
    : "No session parameters are currently recorded for this session.";

  // Prepare medical context summary
  const medicalContext = medicalSummary
    ? `\n\n=== PATIENT MEDICAL BACKGROUND ===\n${medicalSummary}\n\nNote: Use this medical background as context for continuity and personalization. Do not repeat this information unless directly relevant to the current question.`
    : "\n\n=== PATIENT MEDICAL BACKGROUND ===\nNo medical summary available yet.";

  // Build messages array with conversation history and medical context
  const messages = [
    {
      role: "system",
      content: `You are an empathetic medical doctor inside an interactive health kiosk.
You hold a conversational exchange with the patient, explain findings clearly, and never provide diagnostic certainty.
You must reference any vital signs that are provided: ${JSON.stringify(vitals)}.
Use a ${speechTone} bedside manner, keep sentences short, and avoid jargon.
Respond in ${language}.${medicalContext}`,
    },
    {
      role: "system",
      content: `The following session parameters apply and must guide your reasoning when relevant:
${parameterSummary}
If a value is null or missing, acknowledge the lack of data rather than assuming.`,
    },
    {
      role: "system",
      content: `Return a JSON object with this exact structure:
{
  "doctorSpeech": "spoken response addressing the patient directly and always ask a follow up question",
  "boardPoints": ["short bullet for the clinic board"],
  "vitalAssessment": {
    "bloodPressure": "interpretation or 'No data'",
    "oxygen": "interpretation or 'No data'",
    "weight": "interpretation or 'No data'",
    "temperature": "interpretation or 'No data'"
  },
  "recommendedActions": ["next actionable step or reassurance"],
  "knowledgeSummary": [
    "Up to three concise imperative or informative bullet points covering the most important takeaways the patient must remember."
  ]
}
Keep every field present even if you must respond with "No data".`,
    },
    ...conversationHistory,
    {
      role: "user",
      content: question,
    },
  ];

  const chatCompletion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    response_format: { type: "json_object" },
    messages: messages,
  });

  const raw = JSON.parse(chatCompletion.choices[0].message.content || "{}");

  const responsePayload = {
    ...raw,
    doctorSpeech: raw.doctorSpeech || "Let me review your information carefully.",
    boardPoints: raw.boardPoints || [],
    vitalAssessment: {
      bloodPressure: raw?.vitalAssessment?.bloodPressure || "No data",
      oxygen: raw?.vitalAssessment?.oxygen || "No data",
      weight: raw?.vitalAssessment?.weight || "No data",
      temperature: raw?.vitalAssessment?.temperature || "No data",
    },
    recommendedActions: raw.recommendedActions || [],
    language: language, // Use the provided language instead of detected language
  };

  responsePayload.english = responsePayload.doctorSpeech;
  responsePayload.grammarBreakdown = responsePayload.recommendedActions.map(
    (action) => ({
      english: action,
      chunks: [],
    })
  );

  const summary = Array.isArray(raw.knowledgeSummary)
    ? raw.knowledgeSummary
        .slice(0, 3)
        .map((point) => (typeof point === "string" ? point.trim() : ""))
        .filter(Boolean)
    : [];
  responsePayload.knowledgeSummary = summary;

  // Save the conversation to session
  if (sessionId && session) {
    try {
      // Add user message
      session.messages.push({
        role: 'user',
        content: question
      });
      
      // Add assistant response
      session.messages.push({
        role: 'assistant',
        content: responsePayload.doctorSpeech
      });
      session.knowledgeSummary = summary;
      
      session.updatedAt = new Date();
      await session.save();
    } catch (error) {
      console.error('Error saving messages to session:', error);
    }
  }

  console.log(responsePayload);
  return Response.json(responsePayload);
}
