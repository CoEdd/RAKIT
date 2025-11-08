import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const SYSTEM_PROMPT = `You are an AI medical assistant summarizing a patient's health kiosk session.
Your goal is to analyze the provided vitals and conversation to determine the patient's general health risk level, then write a concise professional summary suitable for a medical report.`;

const TEMPLATE = ({ height_cm, weight_kg, systolic_bp, diastolic_bp, heart_rate, spo2, concatenated_chat_messages }) => `Below is the data collected during a patient’s session.

--- PATIENT VITALS ---
Height: ${height_cm ?? "N/A"} cm  
Weight: ${weight_kg ?? "N/A"} kg  
Blood Pressure: ${systolic_bp ?? "N/A"} / ${diastolic_bp ?? "N/A"} mmHg  
Heart Rate: ${heart_rate ?? "N/A"} bpm  
SpO₂: ${spo2 ?? "N/A"} %  

--- CHAT LOG ---
${concatenated_chat_messages || "(no messages)"}

--- TASK ---
1. Analyze the vitals and chat to determine an overall **risk level**:
   - **Low** = All readings normal, no concerning symptoms.
   - **Intermediate** = Mildly abnormal readings or minor complaints.
   - **High** = Significantly abnormal readings or serious symptoms.

2. At the top of the output, write:
   **Risk Level:** <Low/Intermediate/High>  
   **Doctor Consultation:** <Not needed / Recommended / Urgent>

3. Then, below that, write a short **summary paragraph (70–120 words)** that:
   - Combines the vitals and chat context.  
   - Highlights any abnormalities, complaints, or advice.  
   - Avoids repeating the chat messages verbatim.  
   - Uses clear, clinical, and professional language.  
   - Ends with a brief recommendation for monitoring or next steps if relevant.

Output format must be **exactly** like this:

---
Risk Level: <Low/Intermediate/High>  
Doctor Consultation: <Not needed / Recommended / Urgent>

Summary:
<Your summary paragraph here>
---

Do not include any extra commentary or reasoning beyond the required output.`;

function buildChatLog(messages) {
  return messages
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .map(m => `${m.sender === 'user' ? 'Patient' : 'AI'}: ${m.message}`)
    .join("\n");
}

export async function generateAISummary({ vitals, chatMessages }) {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const concatenated_chat_messages = buildChatLog(chatMessages || []);

  const userPrompt = TEMPLATE({
    height_cm: vitals?.height_cm,
    weight_kg: vitals?.weight_kg,
    systolic_bp: vitals?.systolic_bp,
    diastolic_bp: vitals?.diastolic_bp,
    heart_rate: vitals?.heart_rate,
    spo2: vitals?.spo2,
    concatenated_chat_messages
  });

  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.3,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt }
    ]
  });

  const text = response.choices?.[0]?.message?.content?.trim() || "";
  return text;
}
