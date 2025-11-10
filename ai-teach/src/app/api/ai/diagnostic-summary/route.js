import { createChatCompletion } from "@/lib/deepseek";
import connectToDatabase from "@/lib/mongodb";
import Session from "@/models/Session";
import Parameter from "@/models/Parameter";

/**
 * Generate end-of-session diagnostic summary and recommendations
 * POST /api/ai/diagnostic-summary
 * 
 * This endpoint:
 * 1. Retrieves session conversation history and medical/symptom summaries
 * 2. Fetches all health parameters (vitals, demographics)
 * 3. Generates a health risk assessment identifying abnormal trends
 * 4. Provides empathetic, practical health advice
 * 5. Saves the diagnostic summary to the session
 */
export async function POST(req) {
  try {
    const { sessionId } = await req.json();

    if (!sessionId) {
      return Response.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    // Connect to database
    await connectToDatabase();

    // Fetch session data
    const session = await Session.findOne({ sessionId });
    if (!session) {
      return Response.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Fetch all parameters
    const parameters = await Parameter.findOne({ sessionId });

    // Build comprehensive context for diagnostic analysis
    const vitalContext = buildVitalContext(parameters);
    const conversationContext = buildConversationContext(session);
    const medicalBackgroundContext = session.medicalSummary 
      ? `\n\nPatient Medical Background:\n${session.medicalSummary}`
      : "";
    const symptomContext = session.symptomSummary
      ? `\n\nCurrent Symptoms:\n${session.symptomSummary}`
      : "";

    // Create the diagnostic prompt
    const diagnosticPrompt = `You are a compassionate medical AI conducting an end-of-session health assessment.

${vitalContext}${medicalBackgroundContext}${symptomContext}

${conversationContext}

TASK:
Based on the patient's vitals, medical history, symptoms, and conversation, generate a thoughtful closing consultation that includes:

1. **Health Risk Summary** (2-3 sentences)
   - Identify any concerning trends or abnormal readings
   - Use cautious medical language: "may suggest", "possible indication", "might want to monitor"
   - Focus on the most clinically significant findings
   - Avoid alarming language; be medically cautious but clear

2. **Practical Recommendations** (2-3 actionable suggestions)
   - Lifestyle adjustments (hydration, rest, diet, exercise)
   - Symptom monitoring guidance
   - When to seek medical attention (if needed)
   - Natural, empathetic tone

CRITICAL GUIDELINES:
- Do NOT restate the entire conversation or read parameters aloud
- Do NOT use robotic or repetitive phrasing
- DO maintain a natural, warm, consultative tone
- DO focus on what matters most clinically
- DO keep it concise (3-5 sentences total)
- DO make it feel like a thoughtful doctor's closing remarks

Example good response:
"Based on your readings today, your blood pressure is slightly elevated at 145/92, which may suggest mild hypertension. Combined with your reported stress and headaches, I'd recommend monitoring your blood pressure daily, staying well-hydrated, and getting adequate rest. If the elevated readings persist beyond a week, or if your headaches worsen, it would be wise to schedule a check-up with your doctor."

Now generate the diagnostic summary for this patient:`;

    // Call AI to generate diagnostic summary
    const messages = [
      {
        role: "system",
        content: "You are an empathetic medical doctor providing a closing consultation. Your goal is to summarize key health insights and provide practical, caring advice without causing alarm. Be concise, natural, and focus on actionable next steps."
      },
      {
        role: "user",
        content: diagnosticPrompt
      }
    ];

    const completion = await createChatCompletion({
      messages,
      temperature: 0.7,
      max_tokens: 600,
    });

    console.log(`🤖 Diagnostic Summary - Provider: ${completion.provider} ${completion.fallbackUsed ? '(fallback)' : ''}`);

    const diagnosticSummary = completion?.choices?.[0]?.message?.content?.trim();

    if (!diagnosticSummary) {
      throw new Error("Failed to generate diagnostic summary");
    }

    // Save diagnostic summary to session
    session.diagnosticSummary = diagnosticSummary;
    
    // Add diagnostic summary as a system message in conversation history
    session.messages.push({
      role: "assistant",
      content: `**End-of-Session Health Assessment**\n\n${diagnosticSummary}`
    });
    
    session.updatedAt = new Date();
    await session.save();

    console.log(`✅ Diagnostic summary generated and saved for session ${sessionId}`);

    return Response.json({
      success: true,
      diagnosticSummary,
      sessionId
    });

  } catch (error) {
    console.error("Diagnostic summary generation error:", error);
    return Response.json(
      { 
        error: "Failed to generate diagnostic summary",
        details: error.message 
      },
      { status: 500 }
    );
  }
}

/**
 * Build vital signs context with clinical interpretations
 */
function buildVitalContext(parameters) {
  if (!parameters) {
    return "No vital signs or health parameters recorded.";
  }

  const vitals = [];

  // Blood Pressure
  if (parameters.bloodPressure?.systolic && parameters.bloodPressure?.diastolic) {
    const systolic = parameters.bloodPressure.systolic;
    const diastolic = parameters.bloodPressure.diastolic;
    vitals.push(`- Blood Pressure: ${systolic}/${diastolic} mmHg`);
    
    // Clinical context
    if (systolic >= 140 || diastolic >= 90) {
      vitals.push(`  ⚠️ Elevated (Stage 1-2 Hypertension range)`);
    } else if (systolic >= 130 || diastolic >= 80) {
      vitals.push(`  ⚠️ Slightly elevated (Pre-hypertension range)`);
    } else if (systolic >= 120 && diastolic < 80) {
      vitals.push(`  ⚠️ Slightly elevated systolic`);
    } else if (systolic < 90 || diastolic < 60) {
      vitals.push(`  ⚠️ Low (Hypotension range)`);
    } else {
      vitals.push(`  ✓ Within normal range`);
    }
  }

  // Heart Rate
  if (parameters.heartRate) {
    vitals.push(`- Heart Rate: ${parameters.heartRate} BPM`);
    if (parameters.heartRate > 100) {
      vitals.push(`  ⚠️ Elevated (Tachycardia)`);
    } else if (parameters.heartRate < 60) {
      vitals.push(`  ⚠️ Low (Bradycardia)`);
    } else {
      vitals.push(`  ✓ Within normal range`);
    }
  }

  // Oxygen Level
  if (parameters.oxygenLevel) {
    vitals.push(`- Oxygen Saturation: ${parameters.oxygenLevel}%`);
    if (parameters.oxygenLevel < 90) {
      vitals.push(`  ⚠️ Critical - Low oxygen saturation`);
    } else if (parameters.oxygenLevel < 95) {
      vitals.push(`  ⚠️ Below optimal range`);
    } else {
      vitals.push(`  ✓ Normal`);
    }
  }

  // Glucose Level
  if (parameters.glucoseLevel) {
    vitals.push(`- Blood Glucose: ${parameters.glucoseLevel} mg/dL`);
    if (parameters.glucoseLevel > 200) {
      vitals.push(`  ⚠️ Very high (Hyperglycemia)`);
    } else if (parameters.glucoseLevel > 140) {
      vitals.push(`  ⚠️ Elevated`);
    } else if (parameters.glucoseLevel < 70) {
      vitals.push(`  ⚠️ Low (Hypoglycemia)`);
    } else {
      vitals.push(`  ✓ Within normal range`);
    }
  }

  // Demographics
  const demographics = [];
  if (parameters.age) demographics.push(`Age: ${parameters.age}`);
  if (parameters.gender) demographics.push(`Gender: ${parameters.gender}`);
  if (parameters.height) demographics.push(`Height: ${parameters.height} cm`);
  if (parameters.weight) {
    demographics.push(`Weight: ${parameters.weight} kg`);
    
    // Calculate BMI if height is available
    if (parameters.height) {
      const heightInMeters = parameters.height / 100;
      const bmi = (parameters.weight / (heightInMeters * heightInMeters)).toFixed(1);
      demographics.push(`BMI: ${bmi}`);
      
      if (bmi < 18.5) {
        demographics.push(`  ⚠️ Underweight`);
      } else if (bmi >= 25 && bmi < 30) {
        demographics.push(`  ⚠️ Overweight`);
      } else if (bmi >= 30) {
        demographics.push(`  ⚠️ Obese`);
      } else {
        demographics.push(`  ✓ Normal weight`);
      }
    }
  }

  const demographicsText = demographics.length > 0
    ? `\n\nPatient Demographics:\n${demographics.join(", ")}`
    : "";

  return vitals.length > 0
    ? `Vital Signs:\n${vitals.join("\n")}${demographicsText}`
    : `No vital signs recorded.${demographicsText}`;
}

/**
 * Build conversation context summary (last few exchanges)
 */
function buildConversationContext(session) {
  if (!session.messages || session.messages.length === 0) {
    return "No conversation history available.";
  }

  // Get last 6 messages (3 exchanges)
  const recentMessages = session.messages.slice(-6);
  
  const conversationText = recentMessages
    .map(msg => {
      const role = msg.role === 'user' ? 'Patient' : 'Doctor';
      return `${role}: ${msg.content}`;
    })
    .join("\n\n");

  return `Recent Conversation:\n${conversationText}`;
}
