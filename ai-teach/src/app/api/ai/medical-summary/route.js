import { createChatCompletion } from "@/lib/deepseek";
import connectToDatabase from "@/lib/mongodb";
import Session from "@/models/Session";

const normalizeValue = (value) => {
  if (value == null) {
    return "none";
  }

  const trimmed = String(value).trim();
  if (!trimmed) {
    return "none";
  }

  const sanitized = trimmed.replace(/[.!?]+$/u, "").trim();
  if (/^(?:no|none|nothing|nil|n\/?a|nope|negative)$/i.test(sanitized)) {
    return "none";
  }

  return trimmed;
};

const buildPromptFromResponses = (responses = {}) => {
  const normalized = {
    conditions: normalizeValue(responses.conditions),
    medications: normalizeValue(responses.medications),
    familyHistory: normalizeValue(responses.familyHistory),
    allergies: normalizeValue(responses.allergies),
  };

  return {
    normalized,
    prompt: `Patient provided the following background information:\n- Chronic conditions: ${normalized.conditions}\n- Medications or supplements: ${normalized.medications}\n- Family history: ${normalized.familyHistory}\n- Allergies: ${normalized.allergies}\n\nWrite a short clinical-style summary (2-3 concise sentences max). Keep it factual, first-person or third-person neutral, and avoid repeating the questions. Mention "none reported" when appropriate.`,
  };
};

export async function POST(req) {
  try {
    const { sessionId, responses } = await req.json();

    const { normalized, prompt } = buildPromptFromResponses(responses);

    const summaryMessages = [
      {
        role: "system",
        content:
          "You are a clinical documentation assistant. Produce succinct, natural medical summaries using neutral clinical language.",
      },
      {
        role: "user",
        content: prompt,
      },
    ];

    const completion = await createChatCompletion({
      messages: summaryMessages,
      temperature: 0.7,
      max_tokens: 500,
    });

    // Log which provider was used
    console.log(`🤖 Medical Summary - Provider: ${completion.provider} ${completion.fallbackUsed ? '(fallback)' : ''}`);

    const aiSummary = completion?.choices?.[0]?.message?.content?.trim();
    const summaryText = aiSummary && aiSummary.length > 0
      ? aiSummary
      : `User reports chronic conditions: ${normalized.conditions}. Medications: ${normalized.medications}. Family history: ${normalized.familyHistory}. Allergies: ${normalized.allergies}.`;

    let persisted = false;
    if (sessionId) {
      try {
        await connectToDatabase();
        const result = await Session.updateOne(
          { sessionId },
          {
            $set: {
              medicalSummary: summaryText,
              updatedAt: new Date(),
            },
          }
        );
        persisted = result?.modifiedCount > 0 || result?.matchedCount > 0;
      } catch (dbError) {
        console.error("Failed to persist medical summary:", dbError);
      }
    }

    return Response.json({ summary: summaryText, persisted });
  } catch (error) {
    console.error("Medical summary generation error:", error);
    return Response.json(
      { error: "Unable to generate medical summary" },
      { status: 500 }
    );
  }
}
