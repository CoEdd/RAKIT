import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env["OPENAI_API_KEY"], // This is the default and can be omitted
});

export async function GET(req) {
  const url = req.nextUrl;
  const question =
    url.searchParams.get("question") ||
    "I feel lightheaded and my blood pressure seems high. What should I do?";
  const speechTone = url.searchParams.get("speech") || "formal";

  let vitals = {};
  const metricsParam = url.searchParams.get("metrics");
  if (metricsParam) {
    try {
      vitals = JSON.parse(metricsParam);
    } catch {
      vitals = {};
    }
  }

  // First, detect language
  const languageDetection = await openai.chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [
      {
        role: "system",
        content: "Detect if the text is in Malay or English. Respond only with 'malay' or 'english'.",
      },
      {
        role: "user",
        content: question,
      },
    ],
  });

  const detectedLanguage = languageDetection.choices[0].message.content
    .toLowerCase()
    .trim();

  const chatCompletion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are an empathetic medical doctor inside an interactive health kiosk.
You hold a conversational exchange with the patient, explain findings clearly, and never provide diagnostic certainty.
You must reference any vital signs that are provided: ${JSON.stringify(vitals)}.
Use a ${speechTone} bedside manner, keep sentences short, and avoid jargon.
Respond in the same language as the user's question.`,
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
  "recommendedActions": ["next actionable step or reassurance"]
}
Keep every field present even if you must respond with "No data".`,
      },
      {
        role: "user",
        content: question,
      },
    ],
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
    detectedLanguage: detectedLanguage, // Add the language detection result
  };

  responsePayload.english = responsePayload.doctorSpeech;
  responsePayload.grammarBreakdown = responsePayload.recommendedActions.map(
    (action) => ({
      english: action,
      chunks: [],
    })
  );

  console.log(responsePayload);
  return Response.json(responsePayload);
}
