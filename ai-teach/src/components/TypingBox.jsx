"use client";

import { useAITeacher } from "@/hooks/useAITeacher";
import { useSpeechPipeline } from "@/hooks/useSpeechPipeline";
import { ListeningIndicator } from "./ListeningIndicator";
import { useState, useEffect } from "react";

export const TypingBox = () => {
  const askAI = useAITeacher((state) => state.askAI);
  const loading = useAITeacher((state) => state.loading);
  const teacher = useAITeacher((state) => state.teacher);
  const currentMessage = useAITeacher((state) => state.currentMessage);
  const vadEnabled = useAITeacher((state) => state.vadEnabled);
  const setVadEnabled = useAITeacher((state) => state.setVadEnabled);
  const voiceReady = useAITeacher((state) => state.voiceReady);
  const setVadState = useAITeacher((state) => state.setVadState);
  
  const [question, setQuestion] = useState("");
  const [isClient, setIsClient] = useState(false);
  const [isSpacebarPressed, setIsSpacebarPressed] = useState(false);

  // Use teacher to determine language consistently
  const currentLanguage = teacher === "Naoki" ? "ms-MY" : "en-US";
  const isEnglish = teacher === "Nanami";

  // Auto speech detection pipeline - controlled by VAD toggle
  const {
    isListening,
    isSpeaking,
    level,
    isProcessing,
    permissionDenied,
    isReady,
    supported,
    startManualRecording,
    stopManualRecording,
    isManualRecording,
  } = useSpeechPipeline({
    autoEnable: vadEnabled && voiceReady, // Wait for tutorial handshake
    language: currentLanguage,
    onTranscript: (text) => {
      console.log("✅ [TypingBox] Transcription received:", text);
      setQuestion(text);
      // Auto-submit transcribed text
      askAI(text);
      setTimeout(() => setQuestion(""), 1000);
    },
    onError: (error) => {
      console.error("❌ [TypingBox] Speech pipeline error:", error);
    },
    vadOptions: {
      volumeThreshold: 0.04, // Less sensitive to ignore ambient fan noise
      silenceDuration: 1000, // 1 second silence as per requirements
    },
  });

  // No need for manual reset - VAD continues automatically after transcription

  const ask = () => {
    if (question.trim()) {
      askAI(question);
      setQuestion("");
    }
  };

  const handleManualCapture = async () => {
    if (isManualRecording) {
      stopManualRecording();
      return;
    }

    await startManualRecording();
  };

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Push-to-talk with spacebar (only when VAD is disabled)
  useEffect(() => {
    if (!isClient || vadEnabled || !supported) {
      return;
    }

    const handleKeyDown = (e) => {
      // Ignore if user is typing in an input or textarea
      if (e.target.matches("input, textarea")) {
        return;
      }

      // Ignore if spacebar is already pressed (prevent repeat events)
      if (e.code === "Space" && !isManualRecording && !isSpacebarPressed) {
        e.preventDefault(); // Prevent page scrolling
        setIsSpacebarPressed(true);
        console.log("🎤 [Push-to-Talk] Spacebar pressed, starting recording...");
        startManualRecording();
      }
    };

    const handleKeyUp = (e) => {
      // Ignore if user is typing in an input or textarea
      if (e.target.matches("input, textarea")) {
        return;
      }

      if (e.code === "Space" && isManualRecording && isSpacebarPressed) {
        e.preventDefault();
        setIsSpacebarPressed(false);
        console.log("🎤 [Push-to-Talk] Spacebar released, stopping recording...");
        stopManualRecording();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [
    isClient,
    vadEnabled,
    supported,
    isManualRecording,
    isSpacebarPressed,
    startManualRecording,
    stopManualRecording,
  ]);

  useEffect(() => {
    if (!vadEnabled || !voiceReady) {
      setVadState("idle");
      return;
    }

    if (isProcessing) {
      setVadState("processing");
    } else if (isListening || isSpeaking) {
      setVadState("listening");
    } else if (isReady) {
      setVadState("ready");
    } else {
      setVadState("idle");
    }
  }, [
    vadEnabled,
    voiceReady,
    isProcessing,
    isListening,
    isSpeaking,
    isReady,
    setVadState,
  ]);

  return (
    <div className="z-10 max-w-[600px] flex space-y-6 flex-col bg-gradient-to-tr from-slate-300/30 via-gray-400/30 to-slate-600-400/30 p-4 backdrop-blur-md rounded-xl border-slate-100/30 border">
      <div className="flex items-start justify-between">
        <div className="flex-grow">
          <h2 className="text-white font-bold text-xl">
            What can Dr. Nana help you with today?
          </h2>
          <p className="text-white/65">
            {vadEnabled
              ? "Just start speaking, or type your question below."
              : "Type your question below or use the record button."}
          </p>
          {/* Push-to-talk hint when VAD is off */}
          {isClient && supported && !vadEnabled && (
            <p className="text-white/50 text-xs mt-1 flex items-center gap-1">
              <span className="px-1.5 py-0.5 bg-white/10 rounded border border-white/20 font-mono text-[10px]">
                SPACE
              </span>
              Hold spacebar to talk
            </p>
          )}
        </div>
        
        {/* VAD Toggle */}
        {isClient && supported && (
          <button
            onClick={() => setVadEnabled(!vadEnabled)}
            className={`ml-4 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              vadEnabled
                ? "bg-green-500/30 text-green-100 border border-green-400/50 hover:bg-green-500/40"
                : "bg-slate-500/30 text-slate-300 border border-slate-400/50 hover:bg-slate-500/40"
            }`}
            title={vadEnabled ? "Disable voice input" : "Enable voice input"}
          >
            {vadEnabled ? "🎤 Voice ON" : "🎤 Voice OFF"}
          </button>
        )}
      </div>

      {/* Voice activity indicator - shows ready/listening/processing states */}
      {isClient && supported && vadEnabled && (
        <div className="flex items-center gap-3">
          {/* Ready state - show when idle */}
          {!isListening && !isSpeaking && !isProcessing && isReady && (
            <div className="flex items-center gap-2 text-white/70">
              <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
              <span className="text-sm">Ready to listen</span>
            </div>
          )}
          
          {/* Listening/Speaking state - pulsing waveform */}
          {(isListening || isSpeaking) && (
            <ListeningIndicator
              isListening={isListening}
              isSpeaking={isSpeaking}
              level={level}
            />
          )}
          
          {/* Processing state */}
          {isProcessing && (
            <div className="flex items-center gap-2">
              <div className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
              </div>
              <span className="text-white/70 text-sm">Processing...</span>
            </div>
          )}
        </div>
      )}

      {/* Microphone permission error */}
      {permissionDenied && (
        <div className="bg-red-500/20 border border-red-400/50 rounded-lg p-3 text-red-200 text-sm">
          <p className="font-semibold">🎤 Microphone Access Denied</p>
          <p className="text-xs mt-1">
            Please allow microphone access in your browser settings to enable voice input.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center">
          <span className="relative flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-white"></span>
          </span>
        </div>
      ) : (
        <div className="gap-3 flex items-center">
          {/* Text input fallback - always available */}
          <input
            className="focus:outline focus:outline-white/80 flex-grow bg-slate-800/60 p-2 px-4 rounded-full text-white placeholder:text-white/50 shadow-inner shadow-slate-900/60"
            placeholder={`Speak or type in ${isEnglish ? "English" : "Malay"}...`}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask()}
            disabled={loading}
          />

          {isClient && supported && !vadEnabled && (
            <button
              onClick={handleManualCapture}
              className={`px-3 py-2 rounded-full text-sm font-medium transition-all border flex items-center gap-2 ${
                isManualRecording || isSpacebarPressed
                  ? "bg-red-500/80 text-white border-red-400/80 hover:bg-red-500 shadow-lg shadow-red-500/50 animate-pulse"
                  : "bg-blue-500/30 text-blue-100 border-blue-400/60 hover:bg-blue-500/40"
              } ${permissionDenied ? "opacity-50 cursor-not-allowed" : ""}`}
              disabled={permissionDenied || loading || isProcessing}
              title={
                isManualRecording || isSpacebarPressed
                  ? "Recording... (release spacebar to stop)"
                  : "Click to record or hold spacebar"
              }
            >
              {isManualRecording || isSpacebarPressed ? "⏹️ Stop" : "🎙️ Record"}
            </button>
          )}

          <button
            className="bg-slate-100/20 p-2 px-6 rounded-full text-white hover:bg-slate-100/30 transition-colors disabled:opacity-50"
            onClick={ask}
            disabled={loading || !question.trim()}
          >
            Ask
          </button>
        </div>
      )}
    </div>
  );
};
