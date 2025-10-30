import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useVoiceActivityDetection from "./useVoiceActivityDetection";

const DEFAULT_LANGUAGE = "en-US";
const MIN_UTTERANCE_MS = 250;

// Shared stream across all instances (singleton pattern)
let sharedStream = null;
let sharedStreamUsers = 0;

export function useSpeechPipeline({
  autoEnable = true,
  language,
  onTranscript,
  onError,
  vadOptions = {},
} = {}) {
  const [stream, setStream] = useState(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isManualRecording, setIsManualRecording] = useState(false);

  const abortControllerRef = useRef(null);
  const hasInitializedRef = useRef(false); // Track if we've already initialized
  const manualRecorderRef = useRef(null);
  const manualChunksRef = useRef([]);
  const manualRecordingStartRef = useRef(null);

  const preferredLanguage = useMemo(() => language || DEFAULT_LANGUAGE, [language]);

  const destroyStream = useCallback(() => {
    setStream((current) => {
      if (current && current === sharedStream) {
        // Decrement user count only if this instance was using the shared stream
        sharedStreamUsers = Math.max(0, sharedStreamUsers - 1);
        console.log(`📉 [useSpeechPipeline] Decremented stream users: ${sharedStreamUsers}`);
        
        // Only destroy if no more users
        if (sharedStreamUsers === 0) {
          console.log("🗑️ [useSpeechPipeline] Destroying shared stream (no more users)");
          current.getTracks().forEach((track) => track.stop());
          sharedStream = null;
        }
      }
      return null;
    });
  }, []);

  const requestStream = useCallback(async () => {
    // If we already have a shared stream, reuse it
    if (sharedStream && sharedStream.active) {
      console.log("♻️ [useSpeechPipeline] Reusing existing shared stream");
      sharedStreamUsers++;
      setStream(sharedStream);
      return sharedStream;
    }

    // Use functional update to get latest stream value
    let currentStream = null;
    setStream(s => {
      currentStream = s;
      return s;
    });
    
    if (currentStream && currentStream.active) {
      console.log("🎤 [useSpeechPipeline] Stream already exists in state, skipping request");
      return currentStream;
    }
    
    // Check if already requesting
    let requesting = false;
    setIsRequestingMic(r => {
      requesting = r;
      return r;
    });
    
    if (requesting) {
      console.log("🎤 [useSpeechPipeline] Already requesting mic, skipping");
      return null;
    }
    
    if (permissionDenied) {
      console.log("🎤 [useSpeechPipeline] Permission denied, skipping request");
      return null;
    }
    
    console.log("🎤 [useSpeechPipeline] Requesting microphone access...");
    setIsRequestingMic(true);
    
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log("✅ [useSpeechPipeline] Microphone access granted", nextStream);
      
      // Store as shared stream
      sharedStream = nextStream;
      sharedStreamUsers = 1;
      
      setStream(nextStream);
      setPermissionDenied(false);
      return nextStream;
    } catch (error) {
      console.error("❌ [useSpeechPipeline] Microphone request failed", error);
      setPermissionDenied(true);
      onError?.(error);
      return null;
    } finally {
      setIsRequestingMic(false);
    }
  }, [permissionDenied, onError]);

  const cancelPendingTranscription = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const handleSpeechComplete = useCallback(async ({ blob, durationMs }) => {
    console.log("🎙️ [useSpeechPipeline] Speech complete:", { blobSize: blob?.size, durationMs });
    
    if (!blob || blob.size === 0 || durationMs < MIN_UTTERANCE_MS) {
      console.log("⚠️ [useSpeechPipeline] Ignoring speech (too short or empty):", { 
        blobSize: blob?.size, 
        durationMs, 
        minRequired: MIN_UTTERANCE_MS 
      });
      return;
    }

    cancelPendingTranscription();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsProcessing(true);
    console.log("📤 [useSpeechPipeline] Sending audio to /api/speech...");
    
    try {
      const formData = new FormData();
      formData.set("audio", blob, `utterance-${Date.now()}.webm`);
      formData.set("language", preferredLanguage);

      const response = await fetch("/api/speech", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      const payload = await response.json();
      console.log("📥 [useSpeechPipeline] API response:", { ok: response.ok, payload });
      
      if (!response.ok) {
        throw new Error(payload?.error || "Speech transcription failed");
      }

      const text = payload?.transcription?.trim();
      if (text) {
        console.log("✅ [useSpeechPipeline] Transcription received:", text);
        onTranscript?.(text);
      } else {
        console.log("⚠️ [useSpeechPipeline] Empty transcription received");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("❌ [useSpeechPipeline] Transcription error", error);
        onError?.(error);
      }
    } finally {
      setIsProcessing(false);
      abortControllerRef.current = null;
    }
  }, [cancelPendingTranscription, onError, onTranscript, preferredLanguage]);

  const startManualRecording = useCallback(async () => {
    if (isManualRecording) {
      console.log("⏺️ [useSpeechPipeline] Manual recording already in progress");
      return false;
    }

    if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") {
      const error = new Error("Manual recording not supported in this environment");
      console.error("❌ [useSpeechPipeline]", error.message);
      onError?.(error);
      return false;
    }

    try {
      const micStream = await requestStream();
      if (!micStream) {
        throw new Error("Microphone unavailable");
      }

      const mimeType =
        vadOptions?.mimeType && MediaRecorder.isTypeSupported?.(vadOptions.mimeType)
          ? vadOptions.mimeType
          : MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm";

      const recorder = new MediaRecorder(micStream, mimeType ? { mimeType } : undefined);

      manualRecorderRef.current = recorder;
      manualChunksRef.current = [];
      manualRecordingStartRef.current = performance.now();

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          manualChunksRef.current.push(event.data);
          console.log("📊 [useSpeechPipeline] Manual chunk received:", event.data.size, "bytes");
        }
      };

      recorder.onerror = (event) => {
        console.error("❌ [useSpeechPipeline] Manual recorder error", event.error || event);
        setIsManualRecording(false);
        manualRecorderRef.current = null;
        manualChunksRef.current = [];
        manualRecordingStartRef.current = null;
        onError?.(event.error || event);
      };

      recorder.onstop = () => {
        console.log("⏹️ [useSpeechPipeline] Manual recording stopped");
        const chunks = manualChunksRef.current;
        manualRecorderRef.current = null;
        manualChunksRef.current = [];

        const durationMs = manualRecordingStartRef.current
          ? performance.now() - manualRecordingStartRef.current
          : 0;
        manualRecordingStartRef.current = null;
        setIsManualRecording(false);

        if (!chunks.length) {
          console.log("⚠️ [useSpeechPipeline] No audio captured during manual recording");
        } else {
          const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
          handleSpeechComplete({ blob, durationMs });
        }

        destroyStream();
      };

      recorder.start();
      setIsManualRecording(true);
      console.log("🎤 [useSpeechPipeline] Manual recording started with mimeType:", recorder.mimeType);
      return true;
    } catch (error) {
      console.error("❌ [useSpeechPipeline] Failed to start manual recording", error);
      manualRecorderRef.current = null;
      manualChunksRef.current = [];
      manualRecordingStartRef.current = null;
      setIsManualRecording(false);
      onError?.(error);
      return false;
    }
  }, [destroyStream, handleSpeechComplete, isManualRecording, onError, requestStream, vadOptions?.mimeType]);

  const stopManualRecording = useCallback(() => {
    const recorder = manualRecorderRef.current;
    if (!recorder) {
      console.log("ℹ️ [useSpeechPipeline] No manual recorder to stop");
      return;
    }

    if (recorder.state === "inactive") {
      console.log("ℹ️ [useSpeechPipeline] Manual recorder already inactive");
      return;
    }

    console.log("🛑 [useSpeechPipeline] Stopping manual recorder");
    recorder.stop();
  }, []);

  const {
    isActive,
    isSpeaking,
    level,
    start: startDetection,
    stop: stopDetection,
    supported,
  } = useVoiceActivityDetection(stream, {
    ...vadOptions,
    autoStart: autoEnable,
    onSpeechStart: () => {
      console.log("🗣️ [useSpeechPipeline] User started speaking");
      setIsListening(true);
      setIsReady(false);
      vadOptions?.onSpeechStart?.();
    },
    onSpeechEnd: () => {
      console.log("🤫 [useSpeechPipeline] User stopped speaking");
      setIsListening(false);
      vadOptions?.onSpeechEnd?.();
    },
    onSilence: () => {
      console.log("⏸️ [useSpeechPipeline] Silence detected, triggering transcription");
      vadOptions?.onSilence?.();
    },
    onSpeechComplete: handleSpeechComplete,
  });

  // Set ready state when VAD is active and not listening
  useEffect(() => {
    if (isActive && !isListening && !isSpeaking && !isProcessing) {
      setIsReady(true);
    } else {
      setIsReady(false);
    }
  }, [isActive, isListening, isSpeaking, isProcessing]);

  const resetMic = useCallback(() => {
    console.log("🔄 [useSpeechPipeline] Resetting microphone...");
    stopDetection();
    cancelPendingTranscription();
    destroyStream();
    setIsListening(false);
    setIsReady(false);

    const recorder = manualRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    manualRecorderRef.current = null;
    manualChunksRef.current = [];
    manualRecordingStartRef.current = null;
    setIsManualRecording(false);
  }, [cancelPendingTranscription, destroyStream, stopDetection]);

  // Initialize stream once on mount if autoEnable is true
  useEffect(() => {
    if (!autoEnable) {
      console.log("⏸️ [useSpeechPipeline] Auto-enable is off, cleaning up...");
      // Clean up if VAD was previously enabled
      stopDetection();
      cancelPendingTranscription();
      destroyStream();
      return;
    }

    console.log("🎬 [useSpeechPipeline] Initializing speech pipeline...");
    
    // Request stream (will reuse if already exists)
    requestStream();

    // Cleanup on unmount
    return () => {
      console.log("🧹 [useSpeechPipeline] Cleanup on unmount");
      stopDetection();
      cancelPendingTranscription();
      destroyStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEnable]);

  // Simplified restart - just ensure VAD is running (rarely needed)
  const restart = useCallback(() => {
    console.log("🔁 [useSpeechPipeline] Restart requested");
    
    // Check current stream state
    let currentStream = null;
    setStream(s => {
      currentStream = s;
      return s;
    });
    
    // If already active and have stream, no need to restart
    if (isActive && currentStream) {
      console.log("✅ [useSpeechPipeline] Already active, no restart needed");
      return;
    }
    
    // If no stream, try to get one
    if (!currentStream && !isRequestingMic) {
      console.log("📡 [useSpeechPipeline] No stream, requesting...");
      requestStream();
    }
  }, [isActive, isRequestingMic, requestStream]);

  return {
    supported,
    stream,
    requestStream,
    resetMic,
    restart,
    isRequestingMic,
    permissionDenied,
    isListening,
    isSpeaking,
    level,
    isActive,
    isProcessing,
    isReady, // New: indicates system is ready and waiting for speech
    startDetection,
    stopDetection,
    cancelPendingTranscription,
    startManualRecording,
    stopManualRecording,
    isManualRecording,
  };
}

export default useSpeechPipeline;
