import { createChatCompletion } from "@/lib/deepseek";
import connectToDatabase from "@/lib/mongodb";
import Session from "@/models/Session";

/**
 * Generates and persists a symptom summary based on the SOCrates framework
 * This endpoint should be called after the AI has gathered sufficient symptom information
 */
export async function POST(req) {
  try {
    const { sessionId, conversationContext } = await req.json();

    if (!sessionId) {
      return Response.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    // Fetch the session to get conversation history
    await connectToDatabase();
    const session = await Session.findOne({ sessionId });

    if (!session) {
      return Response.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Build context from conversation messages
    const recentMessages = session.messages
      .slice(-20) // Last 20 messages should contain symptom discussion
      .map((msg) => `${msg.role === "user" ? "Patient" : "Doctor"}: ${msg.content}`)
      .join("\n");

    // Create prompt for symptom summarization
    const summaryPrompt = `Based on the following conversation between a doctor and patient, extract and summarize the patient's current symptoms using the SOCrates clinical framework (Site, Onset, Character, Radiation, Associated symptoms, Time course, Exacerbating/Relieving factors, Severity).

Conversation:
${recentMessages}

Additional context: ${conversationContext || "None provided"}

Generate a concise, clinical-style symptom summary that captures all relevant information. Format it as a single paragraph in plain language, suitable for medical record-keeping.

Example format:
"Patient reports dull, left-sided chest pain for 3 days, radiating to the shoulder, worsened by exertion, rated 6/10 in severity. Associated symptoms include mild shortness of breath. Pain is intermittent, occurring 3-4 times daily."

Summary:`;

    const summaryMessages = [
      {
        role: "system",
        content:
          "You are a clinical documentation assistant. Produce succinct, accurate symptom summaries using the SOCrates framework as a guide. Be factual and concise.",
      },
      {
        role: "user",
        content: summaryPrompt,
      },
    ];

    const completion = await createChatCompletion({
      messages: summaryMessages,
      temperature: 0.7,
      max_tokens: 500,
    });

    // Log which provider was used
    console.log(`🤖 Symptom Summary - Provider: ${completion.provider} ${completion.fallbackUsed ? '(fallback)' : ''}`);

    const aiSummary = completion?.choices?.[0]?.message?.content?.trim();

    // Fallback summary if AI fails
    const summaryText =
      aiSummary && aiSummary.length > 0
        ? aiSummary
        : "Patient symptoms discussed. Detailed summary pending further information.";

    // Persist the symptom summary to the session
    let persisted = false;
    try {
      const result = await Session.updateOne(
        { sessionId },
        {
          $set: {
            symptomSummary: summaryText,
            updatedAt: new Date(),
          },
        }
      );
      persisted = result?.modifiedCount > 0 || result?.matchedCount > 0;
    } catch (dbError) {
      console.error("Failed to persist symptom summary:", dbError);
    }

    return Response.json({
      summary: summaryText,
      persisted,
      message: persisted
        ? "Symptom summary saved successfully"
        : "Summary generated but not saved to database",
    });
  } catch (error) {
    console.error("Symptom summary generation error:", error);
    return Response.json(
      { error: "Unable to generate symptom summary" },
      { status: 500 }
    );
  }
}
