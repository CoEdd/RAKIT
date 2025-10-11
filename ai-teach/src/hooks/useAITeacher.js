const { create } = require("zustand");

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

export const teachers = ["Nanami", "Naoki"];

export const useAITeacher = create((set, get) => ({
  messages: [],
  currentMessage: null,
  teacher: teachers[0],
  setTeacher: (teacher) => {
    set(() => ({
      teacher,
      messages: get().messages.map((message) => {
        message.audioPlayer = null;
        return message;
      }),
    }));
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

      const res = await fetch(`/api/ai?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`AI request failed: ${res.status}`);
      }
      const data = await res.json();
      const isMalay = data.detectedLanguage === 'malay';
      const appropriateTeacher = isMalay ? "Naoki" : "Nanami";

      // Only update teacher if it's different from current
      if (get().teacher !== appropriateTeacher) {
        get().setTeacher(appropriateTeacher);
      }

      const message = {
        question,
        id: get().messages.length,
        answer: data,
        speech,
        doctorSpeech: data.doctorSpeech,
        boardPoints: data.boardPoints || [],
        vitalAssessment: data.vitalAssessment || null,
        recommendedActions: data.recommendedActions || [],
      };

      set(() => ({
        currentMessage: message,
        boardNotes: [...buildVitalsBoard(get().vitals), ...(message.boardPoints || [])],
        lastAssessment: message.vitalAssessment,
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

    message.audioPlayer.currentTime = 0;
    message.audioPlayer.play();
  },
  stopMessage: (message) => {
    message?.audioPlayer?.pause();
    set(() => ({ currentMessage: null }));
  },
}));
