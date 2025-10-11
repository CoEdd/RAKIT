import { useAITeacher } from "@/hooks/useAITeacher";
import { useState, useEffect, useRef } from "react";

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

// very simple Malay keyword detector
const MALAY_PATTERNS = [
  /\b(saya|anda|mereka|ini|itu|dan|atau|tidak|boleh)\b/i,
  /\b(selamat|terima|kasih|apa|siapa|kenapa)\b/i,
];
function detectMalayLanguage(text) {
  return MALAY_PATTERNS.some((re) => re.test(text));
}

export const TypingBox = () => {
  const askAI = useAITeacher((state) => state.askAI);
  const loading = useAITeacher((state) => state.loading);
  const [question, setQuestion] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recognitionLang, setRecognitionLang] = useState("en-US");
  const recognitionRef = useRef(null);
  const questionRef = useRef("");

  // keep a ref to the latest question text
  useEffect(() => {
    questionRef.current = question;
  }, [question]);

  // initialize speech‐recognition once
  useEffect(() => {
    if (!SpeechRecognition) return;

    const recog = new SpeechRecognition();
    recog.lang = recognitionLang;
    recog.interimResults = true;
    recog.maxAlternatives = 1;

    let stopTimeout;
    recog.onstart = () => {
      clearTimeout(stopTimeout);
      setIsRecording(true);
    };
    recog.onerror = (e) => {
      clearTimeout(stopTimeout);
      console.error("Speech recognition error", e.error);
      setIsRecording(false);
    };
    recog.onresult = (e) => {
      clearTimeout(stopTimeout);
      const transcript = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join("");
      setQuestion(transcript);
      // 2s silence buffer
      stopTimeout = setTimeout(() => recog.stop(), 2000);
    };
    // when speech ends, auto‐submit
    recog.onend = () => {
      clearTimeout(stopTimeout);
      setIsRecording(false);
      const finalText = questionRef.current.trim();
      if (finalText) {
        // detect language & flip for next time
        const isMalay = detectMalayLanguage(finalText);
        setRecognitionLang(isMalay ? "ms-MY" : "en-US");
        askAI(finalText);
        setQuestion("");
      }
    };

    recognitionRef.current = recog;
    return () => {
      clearTimeout(stopTimeout);
      recog.abort();
    };
  }, [askAI, recognitionLang]);

  const startRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = recognitionLang;
      recognitionRef.current.start();
    }
  };
  const stopRecording = () => recognitionRef.current?.stop();

  // manual ask still works on Enter or button
  const ask = () => {
    if (question.trim()) {
      askAI(question);
      setQuestion("");
    }
  };

  return (
    <div className="z-10 max-w-[600px] flex space-y-6 flex-col bg-gradient-to-tr  from-slate-300/30 via-gray-400/30 to-slate-600-400/30 p-4  backdrop-blur-md rounded-xl border-slate-100/30 border">
      <div>
        <h2 className="text-white font-bold text-xl">
          What can Dr. Nana help you with today?
        </h2>
        <p className="text-white/65">
          Type your question and symptoms below, and Dr. Nana will provide
          advice.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center">
          <span className="relative flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-white"></span>
          </span>
        </div>
      ) : (
        <div className="gap-3 flex items-center">
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className="p-2 text-xl"
          >
            {isRecording ? "🛑" : "🎤"}
          </button>

          <input
            className="focus:outline focus:outline-white/80 flex-grow bg-slate-800/60 p-2 px-4 rounded-full text-white placeholder:text-white/50 shadow-inner shadow-slate-900/60"
            placeholder="Speak or type your question…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask()}
          />

          <button
            className="bg-slate-100/20 p-2 px-6 rounded-full text-white"
            onClick={ask}
          >
            Ask
          </button>
        </div>
      )}
    </div>
  );
};
