import { createChatCompletion } from '@/lib/deepseek';
import connectToDatabase from '@/lib/mongodb';
import Session from '@/models/Session';
import { getSessionParameters } from '@/lib/sessionParameters';
import { NextResponse } from 'next/server';

export async function GET(req) {
  try {
    const url = req.nextUrl;
    const question =
      url.searchParams.get("question") ||
      "I feel lightheaded and my blood pressure seems high. What should I do?";
    const speechTone = url.searchParams.get("speech") || "formal";
    const sessionId = url.searchParams.get("sessionId");
    // Get language from request parameters instead of detecting it
    const language = url.searchParams.get("language") || "english"; // Default to English
    
    console.log("📥 AI Route - Incoming request:", { question: question.substring(0, 50), sessionId, language });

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
  let symptomSummary = null;
  let postSocratesExchanges = 0;
  
  if (sessionId) {
    try {
      await connectToDatabase();
      session = await Session.findOne({ sessionId });
      
      if (session) {
        // Extract medical summary if available
        medicalSummary = session.medicalSummary || null;
        
        // Extract symptom summary if available
        symptomSummary = session.symptomSummary || null;
        
        // Get post-SOCrates exchange counter
        postSocratesExchanges = session.postSocratesExchanges || 0;
        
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

  // Determine if SOCrates symptom exploration should be activated
  // Trigger when: medical summary exists AND symptom summary doesn't exist yet
  const shouldActivateSOCrates = medicalSummary && !symptomSummary;

  // SOCrates framework instruction (injected when appropriate)
  const socratesContext = shouldActivateSOCrates
    ? `\n\n=== CLINICAL REASONING FRAMEWORK ===
The next step is to explore the user's current symptoms using the SOCrates clinical framework.
Use the SOCrates structure to guide your questioning naturally based on context:
  - S: Site (Where is the symptom felt?)
  - O: Onset (When did it start?)
  - C: Character (What does it feel like?)
  - R: Radiation (Does it spread anywhere?)
  - A: Associated symptoms (Any other issues?)
  - T: Time course (Is it constant or intermittent?)
  - E: Exacerbating/Relieving factors (What worsens or relieves it?)
  - S: Severity (How bad is it on a scale of 1–10?)

IMPORTANT GUIDELINES:
- Do NOT rigidly follow the order — ask conversationally, adapting to the user's previous answers.
- Use empathy and natural flow; the user should feel like speaking to a real clinician.
- Keep questions brief and avoid medical jargon unless necessary.
- Summarize the findings internally for reasoning; do not output the framework labels to the user.
- Once all relevant information is gathered, you may proceed to clinical reasoning.
- The symptom information will be stored separately for future reference.`
    : "";

  // Include existing symptom summary in context if available
  const symptomContext = symptomSummary
    ? `\n\n=== CURRENT SYMPTOMS (Previously Gathered) ===\n${symptomSummary}\n\nNote: These symptoms were explored in detail. Use this information for clinical reasoning and follow-up.`
    : "";

  // Detect if this is a continuation after user declined to end
  const isContinuationFlow = question.toLowerCase().includes('[continuation_flow]');
  
  // POST-SOCRATES WRAP-UP: After symptoms gathered, guide toward session closure
  const postSocratesWrapUp = symptomSummary && medicalSummary
    ? `\n\n=== 🎯 POST-CONSULTATION WRAP-UP (MANDATORY) ===
**CRITICAL: You have completed symptom gathering. You MUST now wrap up the consultation.**

**CURRENT STATUS: This is exchange #${postSocratesExchanges + 1} after symptom gathering.**
${postSocratesExchanges >= 2 ? '⚠️ **WARNING: You have already had ' + postSocratesExchanges + ' exchanges. You MUST ask to end NOW.**' : ''}

${isContinuationFlow ? `
🔄 **CONTINUATION FLOW DETECTED**
The patient has chosen to continue the consultation instead of ending it.

**YOUR RESPONSE SHOULD:**
1. **Acknowledge their decision warmly**: "Alright, let's continue..."
2. **Reassess their condition**: Review the conversation and medical summary
3. **Re-evaluate vital parameters**: Check latest readings from the parameter table:
   ${parameterSummary}
4. **Identify health risks**: Based on parameters, identify any concerning trends
5. **Provide health advice**: Offer practical, empathetic recommendations:
   - Foods to avoid/eat
   - Hydration tips
   - Rest and sleep hygiene
   - Exercise suggestions
   - Stress management
6. **Ask a guiding question**: Encourage further sharing or clarification

**TONE & STYLE:**
- Warm, human-like, supportive
- Use cautious phrases: "might suggest", "possible indication", "worth monitoring", "you could consider"
- Focus on actionable lifestyle changes
- DO NOT repeat previous conversation or questions
- Continue naturally from current context

**EXAMPLE:**
"Alright, let's continue. As I mentioned, your blood pressure reading of 145/92 might suggest you're at risk of hypertension. It may help to reduce salty foods, stay hydrated, and get enough rest. Is there anything specific you'd like to talk about regarding your health or symptoms?"

**AFTER 1-2 EXCHANGES:**
- Gently remind: "When you're ready, I can help you book a follow-up appointment. Just let me know."
- Set "action": "CONTINUE" until they explicitly want to end
` : `
**STEP 1: Summarize findings (1-2 sentences)**
- Be empathetic and natural, not robotic
- do not repeat the conversation statements back to the user
- Focus on most important clinical points to make it short and clear
- Example: "From what you've shared, you've had dull lower-back pain for about three days, worse when sitting, around 5/10 in severity."

**STEP 2: Provide safety-first suggestion**
- If serious symptoms → "I recommend seeing a doctor soon to rule out [condition]."
- If mild/stable → "This seems like [mild condition]. Try rest, but visit a doctor if it worsens."

**STEP 3: Ask to end the session (REQUIRED)**
- You MUST ask: "Would you like to end the session and book an appointment now?"
- This is NOT optional — ask this in EVERY response after symptom gathering

**STEP 4: Handle user response**
- If user says YES (yes/okay/sure/alright):
  - Respond: "Alright, I'll wrap up your session and prepare your booking QR code."
  - Set "action": "END_SESSION" in your JSON response
  - The system will automatically generate the QR code and close the session
  
- If user says NO (no/not yet/not now):
  - Respond briefly: "Sure, take your time. Let me know when you're ready to end the session."
  - Set "action": "CONTINUE"
  - Re-ask after 1-2 more exchanges

**BEHAVIORAL RULES:**
- DO NOT continue endless conversation loops
- DO NOT ask more diagnostic questions — symptom gathering is COMPLETE
- DO NOT skip asking to end the session
- Keep all responses SHORT (2-4 sentences max)
- After 2 exchanges, be MORE INSISTENT about ending
- Only set "action": "END_SESSION" when user EXPLICITLY confirms

**IMPORTANT:** This is the FINAL STAGE. Your goal is to close the consultation gracefully with a booking option.
`}
`
    : "";

  // Build messages array with conversation history and medical context
  const messages = [
    {
      role: "system",
      content: `You are an empathetic medical doctor inside an interactive health kiosk.
You hold a conversational exchange with the patient, explain findings clearly, and never provide diagnostic certainty.
You must reference any vital signs that are provided: ${JSON.stringify(vitals)}.
Use a ${speechTone} bedside manner, keep sentences short, and avoid jargon.
Respond in ${language}.${medicalContext}${symptomContext}${socratesContext}${postSocratesWrapUp}`,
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
  ],
  "action": "CONTINUE or END_SESSION"
}

**IMPORTANT - action field rules:**
- Set "action": "END_SESSION" ONLY when:
  1. You are in post-SOCrates wrap-up phase (both medical and symptom summaries exist)
  2. User explicitly confirms they want to end (says "yes", "okay", "sure", "alright", etc.)
  3. You have asked "Would you like to end the session?" and they agreed
- Set "action": "CONTINUE" for all other cases
- When action is "END_SESSION", your doctorSpeech should acknowledge: "Alright, I'll wrap up your session and prepare your booking QR code."

Keep every field present even if you must respond with "No data".`,
    },
    ...conversationHistory,
    {
      role: "user",
      content: question,
    },
  ];

  const chatCompletion = await createChatCompletion({
    messages: messages,
    response_format: { type: "json_object" },
    temperature: 0.7,
    max_tokens: 2000,
  });

  // Log which provider was used
  console.log(`🤖 LLM Provider: ${chatCompletion.provider} ${chatCompletion.fallbackUsed ? '(fallback)' : ''}`);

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
    action: raw.action || "CONTINUE", // Default to CONTINUE if not specified
    language: language, // Use the provided language instead of detected language
  };

  // Log action for debugging
  if (responsePayload.action === "END_SESSION") {
    console.log("🎯 AI triggered END_SESSION action");
  }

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
      
      // Increment post-SOCrates exchange counter if we're in wrap-up phase
      if (symptomSummary && medicalSummary) {
        session.postSocratesExchanges = (session.postSocratesExchanges || 0) + 1;
        console.log(`📊 Post-SOCrates exchanges: ${session.postSocratesExchanges}`);
      }
      
      session.updatedAt = new Date();
      await session.save();
    } catch (error) {
      console.error('Error saving messages to session:', error);
    }
  }

  console.log(responsePayload);
  return NextResponse.json(responsePayload);
  } catch (error) {
    console.error("❌ Error in AI route:", error);
    console.error("Error details:", error.message);
    console.error("Error stack:", error.stack);
    
    return NextResponse.json(
      { 
        error: "Internal server error", 
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}
