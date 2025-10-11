import {
  SpeechConfig,
  AudioConfig,
  SpeechSynthesizer
} from "microsoft-cognitiveservices-speech-sdk";
import { PassThrough } from "stream";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const text = searchParams.get("text") || "";
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;

  console.log("Azure Key:", key ? "✓" : "✗", "Region:", region ? "✓" : "✗");

  if (!key || !region) {
    return new Response(
      "Missing AZURE_SPEECH_KEY or AZURE_SPEECH_REGION in .env.local",
      { status: 500 }
    );
  }

  const speechConfig = SpeechConfig.fromSubscription(key, region);

  // https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts
  const teacher = request.nextUrl.searchParams.get("teacher") || "Nanami";
  const voiceMap = {
    Nanami: "en-US-JennyNeural",
    Naoki: "ms-MY-OsmanNeural",
  };
  speechConfig.speechSynthesisVoiceName =
    voiceMap[teacher] || "en-US-JennyNeural";

  const speechSynthesizer = new SpeechSynthesizer(speechConfig);
  const visemes = [];
  speechSynthesizer.visemeReceived = function (s, e) {
    // console.log(
    //   "(Viseme), Audio offset: " +
    //     e.audioOffset / 10000 +
    //     "ms. Viseme ID: " +
    //     e.visemeId
    // );
    visemes.push([e.audioOffset / 10000, e.visemeId]);
  };
  const audioStream = await new Promise((resolve, reject) => {
    speechSynthesizer.speakTextAsync(
      request.nextUrl.searchParams.get("text") ||
        "I'm excited to try text to speech",
      (result) => {
        const { audioData } = result;

        speechSynthesizer.close();

        // convert arrayBuffer to stream
        const bufferStream = new PassThrough();
        bufferStream.end(Buffer.from(audioData));
        resolve(bufferStream);
      },
      (error) => {
        console.log(error);
        speechSynthesizer.close();
        reject(error);
      }
    );
  });
  const response = new Response(audioStream, {
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Disposition": `inline; filename=tts.mp3`,
      Visemes: JSON.stringify(visemes),
    },
  });
  // audioStream.pipe(response);
  return response;
}
