import { create } from "zustand";
import { v4 as uuidv4 } from 'uuid';

const initialVitals = Object.freeze({
  bloodPressure: null,
  weight: null,
  oxygen: null,
  temperature: null,
});

const VITAL_LABELS = {
  bloodPressure: "Blood Pressure",
  weight: "Weight",
  oxygen: "Oxygen Saturation",
  temperature: "Temperature",
};

const buildVitalsBoard = (vitals) =>
  Object.entries(vitals)
    .filter(([, value]) => Boolean(value))
    .map(([key, value]) => `${VITAL_LABELS[key]}: ${value}`);

const DEFAULT_LANGUAGE = "en";
const LANGUAGE_TO_TEACHER = {
  en: "Nanami",
  ms: "Naoki",
};

const TEACHER_TO_LANGUAGE = {
  Nanami: "en",
  Naoki: "ms",
};

const VAD_STATES = Object.freeze([
  "idle",
  "ready",
  "listening",
  "processing",
]);

export const teachers = ["Nanami", "Naoki"];

export const useAITeacher = create((set, get) => ({
  messages: [],
  currentMessage: null,
  teacher: teachers[0],
  language: DEFAULT_LANGUAGE,
  sessionId: null,
  parameters: null,
  parametersLoading: false,
  parametersFetchedAt: null,
  isListening: false,
  transcript: "",
  overlayActive: false,
  recognition: null,
  knowledgeSummary: [],
  vadEnabled: true, // Toggle for VAD feature
  vadState: "idle",
  voiceReady: false,
  tutorialVisible: false,
  hardwareStatus: "idle", // idle | waiting | ready | complete | error | timeout
  hardwareMessage: null,
  micPermission: "unknown", // unknown | pending | granted | denied
  hardwareHandshakeAttempts: 0,
  
  initSession: async () => {
    if (!get().sessionId) {
      const sessionId = uuidv4();
      
      try {
        await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            sessionId, 
            teacher: get().teacher 
          })
        });
        
  set({ sessionId, parameters: null, parametersFetchedAt: null, parametersLoading: false });

        await get().fetchParameters({ sessionId, force: true });
      } catch (error) {
        console.error("Failed to initialize session:", error);
      }
    }
  },
  
  loadSession: async (sessionId) => {
    try {
      const response = await fetch(`/api/sessions?sessionId=${sessionId}`);
      
      if (response.ok) {
        const { session } = await response.json();
        set({ 
          sessionId,
          messages: session.messages,
          teacher: session.teacher,
          vitals: session.vitals || initialVitals,
          boardNotes: buildVitalsBoard(session.vitals || initialVitals),
          knowledgeSummary: session.knowledgeSummary || [],
          parameters: null,
          parametersFetchedAt: null,
          parametersLoading: false,
        });

        await get().fetchParameters({ sessionId, force: true });
      }
    } catch (error) {
      console.error("Failed to load session:", error);
    }
  },

  fetchParameters: async ({ sessionId: overrideSessionId, silent = false, force = false } = {}) => {
    const sessionId = overrideSessionId ?? get().sessionId;
    if (!sessionId) {
      return null;
    }

    const lastFetchedAt = get().parametersFetchedAt;
    if (!force && lastFetchedAt && Date.now() - lastFetchedAt < 1000) {
      return get().parameters;
    }

    if (!silent) {
      set({ parametersLoading: true });
    }

    try {
      const response = await fetch(`/api/parameters?sessionId=${sessionId}`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch parameters: ${response.status}`);
      }

      const data = await response.json();
      const parameter = data?.parameter ?? null;

      set(() => ({
        parameters: parameter,
        parametersFetchedAt: Date.now(),
        ...(silent ? {} : { parametersLoading: false }),
      }));

      return parameter;
    } catch (error) {
      console.error("Failed to fetch parameters:", error);
      if (!silent) {
        set({ parametersLoading: false });
      }
      throw error;
    }
  },
  
  setTeacher: (teacher) => {
    const language = TEACHER_TO_LANGUAGE[teacher] || DEFAULT_LANGUAGE;
    set(() => ({
      teacher,
      language,
      malay: teacher === "Naoki", // Sync malay state with teacher selection
      english: teacher === "Nanami", // Sync english state with teacher selection
      messages: get().messages.map((message) => {
        message.audioPlayer = null;
        return message;
      }),
    }));
    
    const sessionId = get().sessionId;
    if (sessionId) {
      fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, teacher })
      }).catch(err => console.error("Failed to update teacher:", err));
    }
  },
  selectLanguage: (language) => {
    const teacher = LANGUAGE_TO_TEACHER[language] || teachers[0];
    set(() => ({
      language,
      teacher,
      malay: teacher === "Naoki",
      english: teacher === "Nanami",
      voiceReady: false,
      vadState: "idle",
      hardwareStatus: "waiting",
      hardwareMessage: null,
      tutorialVisible: true,
      messages: get().messages.map((message) => {
        message.audioPlayer = null;
        return message;
      }),
    }));

    // Persist language selection for next visits
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('selectedLanguage', language);
      }
    } catch (error) {
      console.warn('Unable to persist selected language', error);
    }

    const sessionId = get().sessionId;
    if (sessionId) {
      fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, teacher })
      }).catch(err => console.error("Failed to update teacher:", err));
    }
  },
  classroom: "default",
  setClassroom: (classroom) => set(() => ({ classroom })),
  loading: false,
  malay: true,
  setMalay: (malay) => set(() => ({ malay })),
  english: true,
  setEnglish: (english) => set(() => ({ english })),
  speech: "formal",
  setSpeech: (speech) => set(() => ({ speech })),
  vitals: initialVitals,
  boardNotes: [],
  lastAssessment: null,
  handleVitalsCommand: (input) => {
    const trimmed = input.trim();
    if (!trimmed.startsWith("/")) {
      return { handled: false, question: trimmed };
    }

    let remaining = trimmed;
    let handled = false;
    const updates = {};

    const patterns = [
      {
        key: "bloodPressure",
        regex: /\/bp\s+(\d{2,3})\/(\d{2,3})/i,
        formatter: (match) => `${match[1]}/${match[2]} mmHg`,
      },
      {
        key: "weight",
        regex: /\/weight\s+(\d{1,3}(?:\.\d{1,2})?)/i,
        formatter: (match) => `${match[1]} kg`,
      },
      {
        key: "oxygen",
        regex: /\/oxygen\s+(\d{1,3})/i,
        formatter: (match) => `${match[1]}% SpO₂`,
      },
      {
        key: "temperature",
        regex: /\/temp(?:erature)?\s+(\d{1,3}(?:\.\d{1,2})?)/i,
        formatter: (match) => `${match[1]} °C`,
      },
    ];

    patterns.forEach(({ key, regex, formatter }) => {
      const match = regex.exec(remaining);
      if (match) {
        handled = true;
        updates[key] = formatter(match);
        remaining =
          remaining.slice(0, match.index).trim() +
          " " +
          remaining.slice(match.index + match[0].length).trim();
      }
      regex.lastIndex = 0;
    });

    if (handled) {
      set((state) => {
        const nextVitals = { ...state.vitals, ...updates };
        return {
          vitals: nextVitals,
          boardNotes: buildVitalsBoard(nextVitals),
        };
      });
    }

    return { handled, question: remaining.trim() };
  },
  askAI: async (rawInput) => {
    // Stop any currently playing message first
    if (get().currentMessage?.audioPlayer) {
      get().stopMessage(get().currentMessage);
    }
    
    // Initialize session if needed
    if (!get().sessionId) {
      await get().initSession();
    }
    
    const initial = (rawInput || "").trim();
    if (!initial) {
      return;
    }

    const { handled, question } = get().handleVitalsCommand(initial);
    if (!question) {
      return;
    }

    set(() => ({ loading: true }));
    const speech = get().speech;

    try {
      const params = new URLSearchParams();
      params.set("question", question);
      params.set("speech", speech);
      params.set("metrics", JSON.stringify(get().vitals));
      params.set("sessionId", get().sessionId);
      // Add language parameter based on selected teacher
      params.set("language", get().teacher === "Naoki" ? "malay" : "english");

      const res = await fetch(`/api/ai?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`AI request failed: ${res.status}`);
      }
      const data = await res.json();

      const message = {
        question,
        id: get().messages.length,
        answer: data,
        speech,
        doctorSpeech: data.doctorSpeech,
        boardPoints: data.boardPoints || [],
        vitalAssessment: data.vitalAssessment || null,
        recommendedActions: data.recommendedActions || [],
        timestamp: new Date()
      };

      const knowledgeSummary = Array.isArray(data.knowledgeSummary)
        ? data.knowledgeSummary
            .slice(0, 3)
            .map((point) => (typeof point === "string" ? point.trim() : ""))
            .filter(Boolean)
        : [];

      set(() => ({
        currentMessage: message,
        boardNotes: [...buildVitalsBoard(get().vitals), ...(message.boardPoints || [])],
        lastAssessment: message.vitalAssessment,
        knowledgeSummary,
      }));

      set((state) => ({
        messages: [...state.messages, message],
        loading: false,
      }));

      get().playMessage(message);
    } catch (error) {
      console.error(error);
      set(() => ({ loading: false }));
    }
  },
  playMessage: async (message) => {
    // Stop any currently playing audio first
    if (get().currentMessage?.audioPlayer) {
      get().stopMessage(get().currentMessage);
    }
    
    set(() => ({ currentMessage: message }));

    if (!message.audioPlayer) {
      set(() => ({ loading: true }));
      const speechText =
        message.doctorSpeech ||
        message.answer?.doctorSpeech ||
        message.answer?.english ||
        "";
      const audioRes = await fetch(
        `/api/tts?teacher=${get().teacher}&text=${encodeURIComponent(speechText)}`
      );
      const audio = await audioRes.blob();
      const visemeHeader = audioRes.headers.get("visemes");
      const audioUrl = URL.createObjectURL(audio);
      const audioPlayer = new Audio(audioUrl);

      message.visemes = visemeHeader ? JSON.parse(visemeHeader) : [];
      message.audioPlayer = audioPlayer;
      message.audioPlayer.onended = () => {
        set(() => ({ currentMessage: null }));
      };

      set(() => ({
        loading: false,
        messages: get().messages.map((m) => (m.id === message.id ? message : m)),
      }));
    }

    // Ensure we're starting from the beginning
    message.audioPlayer.currentTime = 0;
    message.audioPlayer.play();
  },
  stopMessage: (message) => {
    message?.audioPlayer?.pause();
    set(() => ({ currentMessage: null }));
  },
  startListening: () => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      console.error("Speech recognition not supported");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.lang = get().teacher === "Nanami" ? "en-US" : "ms-MY";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      set({ isListening: true, transcript: "" });
    };

    recognition.onresult = (event) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + " ";
        } else {
          interimTranscript += transcript;
        }
      }

      set({ transcript: finalTranscript || interimTranscript });
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      set({ isListening: false });
    };

    recognition.onend = () => {
      set({ isListening: false, recognition: null });
      const transcript = get().transcript.trim();
      if (transcript) {
        get().askAI(transcript);
      }
    };

    recognition.start();
    set({ recognition });
  },

  stopListening: () => {
    const recognition = get().recognition;
    if (recognition) {
      recognition.stop();
    }
    set({ isListening: false, recognition: null });
  },
  clearTranscript: () => {
    set({ transcript: "" });
  },
  setOverlayActive: (active) => set({ overlayActive: active }),
  setVadEnabled: (enabled) => set({ vadEnabled: enabled }),
  setVoiceReady: (ready) => set({ voiceReady: ready }),
  setVadState: (state) => {
    if (!VAD_STATES.includes(state)) {
      return;
    }
    set({ vadState: state });
  },
  showTutorial: () => set({ tutorialVisible: true, hardwareStatus: "waiting", hardwareMessage: null }),
  hideTutorial: () => set({ tutorialVisible: false }),
  markHardwareReady: () => set({ hardwareStatus: "ready", hardwareMessage: null }),
  markHardwareComplete: () => {
    set((state) => ({
      tutorialVisible: false,
      hardwareStatus: "complete",
      hardwareMessage: null,
      voiceReady: state.vadEnabled,
      vadState: state.vadEnabled ? "ready" : "idle",
    }));
  },
  markHardwareError: (message) => {
    set(() => ({
      hardwareStatus: "error",
      hardwareMessage: message || "An unknown hardware error occurred.",
    }));
  },
  markHardwareTimeout: () => {
    set(() => ({
      hardwareStatus: "timeout",
      hardwareMessage: "Connection timed out. Please retry or skip.",
    }));
  },
  skipHardwareFlow: () => {
    set((state) => ({
      tutorialVisible: false,
      hardwareStatus: "skipped",
      hardwareMessage: null,
      voiceReady: state.vadEnabled,
      vadState: state.vadEnabled ? "ready" : "idle",
    }));
  },
  incrementHardwareHandshake: () => set((state) => ({
    hardwareHandshakeAttempts: state.hardwareHandshakeAttempts + 1,
  })),
  resetHardwareFlow: () => {
    set((state) => ({
      hardwareStatus: "waiting",
      hardwareMessage: null,
      tutorialVisible: true,
      voiceReady: false,
      vadState: "idle",
      hardwareHandshakeAttempts: state.hardwareHandshakeAttempts + 1,
    }));
  },
  setMicPermission: (status) => set({ micPermission: status }),
  primeMicrophone: async () => {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
      return;
    }

    const currentPermission = get().micPermission;
    if (currentPermission === "granted" || currentPermission === "denied" || currentPermission === "pending") {
      return;
    }

    set({ micPermission: "pending" });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      set({ micPermission: "granted" });
    } catch (error) {
      console.error("Microphone permission request failed", error);
      set({ micPermission: "denied" });
    }
  },
}));
