import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const DEFAULT_OPTIONS = Object.freeze({
  volumeThreshold: 0.03,
  minSpeechDuration: 150,
  silenceDuration: 1000,
  analyserSmoothing: 0.9,
  fftSize: 2048,
  sampleInterval: 60,
  autoStart: true,
  mimeType: "audio/webm",
});

// Track if VAD is already running globally to prevent double initialization
let globalVadActive = false;
let globalVadUsers = 0;

function computeRms(analyser, dataArray) {
  analyser.getByteTimeDomainData(dataArray);

  let sum = 0;
  for (let i = 0; i < dataArray.length; i += 1) {
    const value = (dataArray[i] - 128) / 128;
    sum += value * value;
  }

  return Math.sqrt(sum / dataArray.length);
}

function isBrowserSupported() {
  if (typeof window === "undefined") {
    return false;
  }
  return Boolean(window.MediaRecorder) && Boolean(window.AudioContext || window.webkitAudioContext);
}

export function useVoiceActivityDetection(stream, options = {}) {
  const {
    volumeThreshold,
    minSpeechDuration,
    silenceDuration,
    analyserSmoothing,
    fftSize,
    sampleInterval,
    autoStart,
    mimeType,
    onSpeechStart,
    onSpeechEnd,
    onSilence,
    onSpeechComplete,
  } = useMemo(() => ({ ...DEFAULT_OPTIONS, ...options }), [options]);

  const [isActive, setIsActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [level, setLevel] = useState(0);
  const supported = useMemo(() => isBrowserSupported(), []);

  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const dataArrayRef = useRef(null);
  const sourceRef = useRef(null);
  const rafRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const speechStartCandidateRef = useRef(null);
  const speakingRef = useRef(false);
  const samplingIntervalRef = useRef(null);
  const chunksRef = useRef([]);
  const utteranceStartRef = useRef(null);

  const cleanup = useCallback(() => {
    // Decrement user count
    globalVadUsers = Math.max(0, globalVadUsers - 1);
    
    // Only cleanup if no more users
    if (globalVadUsers > 0) {
      console.log(`⏭️ [VAD] Skipping cleanup, still have ${globalVadUsers} users`);
      return;
    }
    
    console.log("🧹 [VAD] Performing full cleanup (no more users)");
    
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (samplingIntervalRef.current) {
      clearInterval(samplingIntervalRef.current);
      samplingIntervalRef.current = null;
    }

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch (error) {
        console.warn("Failed to stop media recorder during cleanup", error);
      }
      mediaRecorderRef.current = null;
    }

    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }

    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    dataArrayRef.current = null;
    speechStartCandidateRef.current = null;
    speakingRef.current = false;
    chunksRef.current = [];
    utteranceStartRef.current = null;
    globalVadActive = false;
    setIsActive(false);
    setIsSpeaking(false);
    setLevel(0);
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const scheduleSilence = useCallback(() => {
    if (silenceTimerRef.current) {
      return;
    }

    console.log(`⏱️ [VAD] Silence timer started (${silenceDuration}ms)`);
    
    silenceTimerRef.current = setTimeout(() => {
      console.log("🔇 [VAD] Silence timeout reached");
      silenceTimerRef.current = null;
      if (speakingRef.current) {
        console.log("⏹️ [VAD] Stopping speech recording due to silence");
        speakingRef.current = false;
        setIsSpeaking(false);
        onSpeechEnd?.();

        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state === "recording") {
          try {
            recorder.stop();
          } catch (error) {
            console.warn("❌ [VAD] Failed to stop recorder on silence", error);
          }
        } else {
          utteranceStartRef.current = null;
        }
      }
      onSilence?.();
    }, silenceDuration);
  }, [onSilence, onSpeechEnd, silenceDuration]);

  const analyseFrame = useCallback(() => {
    if (!analyserRef.current || !dataArrayRef.current) {
      return;
    }

    const analyser = analyserRef.current;
    const dataArray = dataArrayRef.current;
    const rms = computeRms(analyser, dataArray);
    setLevel(rms);

    const now = performance.now();

    if (rms >= volumeThreshold) {
      // Log only when speech is first detected to reduce noise
      if (!speechStartCandidateRef.current) {
        console.log("🔊 [VAD] Voice detected! RMS:", rms.toFixed(4), "Threshold:", volumeThreshold);
      }
      
      clearSilenceTimer();

      if (!speechStartCandidateRef.current) {
        speechStartCandidateRef.current = now;
      }

      const speakingFor = now - speechStartCandidateRef.current;
      if (!speakingRef.current && speakingFor >= minSpeechDuration) {
        console.log("🗣️ [VAD] Speech started! Duration:", speakingFor.toFixed(0), "ms");
        speakingRef.current = true;
        setIsSpeaking(true);
        onSpeechStart?.();

        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state === "inactive") {
          chunksRef.current = [];
          try {
            console.log("⏺️ [VAD] Starting MediaRecorder...");
            recorder.start();
            utteranceStartRef.current = now;
          } catch (error) {
            console.warn("❌ [VAD] Failed to start recorder", error);
          }
        }
      }
    } else {
      speechStartCandidateRef.current = null;
      scheduleSilence();
    }
  }, [clearSilenceTimer, minSpeechDuration, onSpeechStart, scheduleSilence, volumeThreshold]);

  const startDetection = useCallback(async () => {
    // Check if already active globally
    if (globalVadActive) {
      console.log("✅ [VAD] Already active globally, incrementing user count");
      globalVadUsers++;
      setIsActive(true);
      return;
    }
    
    if (!supported || !stream) {
      console.log("⚠️ [VAD] Cannot start detection:", { globalVadActive, supported, hasStream: !!stream });
      return;
    }

    console.log("🎬 [VAD] Starting voice activity detection...");

    const AudioContextClass = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AudioContextClass) {
      console.error("❌ [VAD] AudioContext not supported in this browser");
      return;
    }

    const audioContext = new AudioContextClass();
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = fftSize;
    analyser.smoothingTimeConstant = analyserSmoothing;

    const bufferLength = analyser.fftSize;
    const dataArray = new Uint8Array(bufferLength);

    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);

    audioContextRef.current = audioContext;
    analyserRef.current = analyser;
    dataArrayRef.current = dataArray;
    sourceRef.current = source;

    console.log("✅ [VAD] AudioContext and Analyser created. Volume threshold:", volumeThreshold);

    try {
      const recorder = new MediaRecorder(stream, { mimeType });
      console.log("✅ [VAD] MediaRecorder created with mimeType:", mimeType);
      
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
          console.log("📊 [VAD] Audio chunk received:", event.data.size, "bytes");
        }
      };
      recorder.onstop = () => {
        console.log("⏹️ [VAD] MediaRecorder stopped. Chunks:", chunksRef.current.length);
        
        if (!chunksRef.current.length) {
          console.log("⚠️ [VAD] No audio chunks recorded");
          return;
        }

        const blob = new Blob(chunksRef.current, { type: mimeType });
        const durationMs = utteranceStartRef.current ? performance.now() - utteranceStartRef.current : 0;
        console.log("🎵 [VAD] Audio blob created:", { size: blob.size, durationMs: durationMs.toFixed(0) });
        
        chunksRef.current = [];
        utteranceStartRef.current = null;
        onSpeechComplete?.({ blob, durationMs });
      };
      mediaRecorderRef.current = recorder;
    } catch (error) {
      console.error("❌ [VAD] MediaRecorder setup failed:", error);
    }

    const tick = () => {
      analyseFrame();
      rafRef.current = requestAnimationFrame(tick);
    };

    // Use a timer to smooth out CPU usage in background tabs
    samplingIntervalRef.current = setInterval(() => {
      analyseFrame();
    }, sampleInterval);

    rafRef.current = requestAnimationFrame(tick);
    globalVadActive = true;
    globalVadUsers = 1;
    setIsActive(true);
    console.log("✅ [VAD] Voice activity detection is now active");
  }, [
    analyseFrame,
    analyserSmoothing,
    fftSize,
    mimeType,
    onSpeechComplete,
    sampleInterval,
    stream,
    supported,
    volumeThreshold,
  ]);

  const stopDetection = useCallback(() => {
    cleanup();
  }, [cleanup]);

  // Auto-start VAD when stream becomes available
  useEffect(() => {
    if (!autoStart || !stream || !supported) {
      console.log("⏸️ [VAD] Auto-start conditions not met:", { autoStart, hasStream: !!stream, supported });
      return;
    }

    // Check if globally active
    if (globalVadActive) {
      console.log("✅ [VAD] Already active globally, incrementing user count");
      globalVadUsers++;
      setIsActive(true);
      return;
    }

    console.log("🎬 [VAD] Auto-starting detection...");
    startDetection();
    
    // Cleanup on unmount or when stream changes
    return () => {
      console.log("🧹 [VAD] Cleanup: stopping detection");
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, stream, supported]); // Don't include startDetection/cleanup to avoid loops

  // Handle stream loss
  useEffect(() => {
    if (!stream && isActive) {
      console.log("⚠️ [VAD] Stream lost while active, stopping detection");
      cleanup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, isActive]); // Don't include cleanup to avoid loops

  return {
    isActive,
    isSpeaking,
    level,
    start: startDetection,
    stop: stopDetection,
    supported,
  };
}

export default useVoiceActivityDetection;
