import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(req) {
  try {
    const formData = await req.formData();
    const audioFile = formData.get('audio');
    
    if (!audioFile) {
      return Response.json({ error: "No audio file provided" }, { status: 400 });
    }

    // Get language preference from form data
    const preferredLanguage = formData.get('language') || 'en-US';
    
    // Map language code to OpenAI language format
    // en-US -> en, ms-MY -> ms
    const languageCode = preferredLanguage.split('-')[0];

    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: "whisper-1",
      language: languageCode, // Use the specified language
    });

    return Response.json({ 
      transcription: transcription.text
    });
  } catch (error) {
    console.error('Speech recognition error:', error);
    return Response.json(
      { error: error.message || 'Speech recognition failed' }, 
      { status: 500 }
    );
  }
}