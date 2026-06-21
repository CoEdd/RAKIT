import { create } from "zustand";
import { v4 as uuidv4 } from 'uuid';
import { getLanguagePack } from "../lib/avatarTranslations";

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

const buildEmptyAssessment = () => ({
  bloodPressure: "No data",
  oxygen: "No data",
  weight: "No data",
  temperature: "No data",
});

const findNumber = (input) => {
  if (!input) {
    return null;
  }
  const match = input.match(/(-?\d+(?:\.\d+)?)/);
  if (!match) {
    return null;
  }
  return parseFloat(match[1]);
};

const interpretConfirmation = (input) => {
  if (!input) {
    return null;
  }

  const normalized = input.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  const positivePatterns = [
    /^y(es)?\b/,
    /\b(correct|right|sure|affirmative|absolutely|yep|yeah)\b/,
  ];
  const negativePatterns = [
    /^n(o)?\b/,
    /\bnot really\b/,
    /\bnope\b/,
    /\bwrong\b/,
    /\bnegative\b/,
  ];

  if (positivePatterns.some((pattern) => pattern.test(normalized))) {
    return "yes";
  }

  if (negativePatterns.some((pattern) => pattern.test(normalized))) {
    return "no";
  }

  return null;
};

const parseAgeValue = (input, pack = getLanguagePack()) => {
  const prompts = pack.onboarding?.demographics?.age?.parsePrompts ?? {};
  const invalidPrompt =
    prompts.invalid || "Sorry, I didn't catch that — please share your age in years.";
  const rangePrompt =
    prompts.range || "Could you tell me your age as a number between 1 and 120 years?";

  const numeric = findNumber(input);
  if (numeric == null) {
    return {
      success: false,
      prompt: invalidPrompt,
    };
  }

  const rounded = Math.round(numeric);
  if (Number.isNaN(rounded) || rounded < 1 || rounded > 120) {
    return {
      success: false,
      prompt: rangePrompt,
    };
  }

  return {
    success: true,
    value: rounded,
    display: `${rounded}`,
  };
};

const parseGenderValue = (input, pack = getLanguagePack()) => {
  const prompts = pack.onboarding?.demographics?.gender?.parsePrompts ?? {};
  const invalidPrompt =
    prompts.invalid ||
    "Could you let me know how you identify? For example, male, female, non-binary, or prefer not to say.";

  if (!input) {
    return {
      success: false,
      prompt: invalidPrompt,
    };
  }

  const normalized = input.trim().toLowerCase();
  if (!normalized) {
    return {
      success: false,
      prompt: invalidPrompt,
    };
  }

  const replacePunctuation = normalized.replace(/[.,;:!?]/g, " ");

  if (/(^|\b)(male|man|men|boy|lelaki|laki|jantan|mail)($|\b)/.test(replacePunctuation)) {
    return {
      success: true,
      value: "Male",
      display: "Male",
    };
  }

  if (/(^|\b)(female|woman|women|girl|perempuan|wanita|gadis|betina)($|\b)/.test(replacePunctuation)) {
    return {
      success: true,
      value: "Female",
      display: "Female",
    };
  }

  if (/(^|\b)(non[-\s]?binary|nonbinary)($|\b)/.test(replacePunctuation)) {
    return {
      success: true,
      value: "Non-binary",
      display: "Non-binary",
    };
  }

  if (/(^|\b)(prefer\s+not\s+to\s+say|prefer\s+not)($|\b)/.test(replacePunctuation)) {
    return {
      success: true,
      value: "Prefer not to say",
      display: "Prefer not to say",
    };
  }

  if (/(^|\b)(transgender|trans)($|\b)/.test(replacePunctuation)) {
    return {
      success: true,
      value: "Transgender",
      display: "Transgender",
    };
  }

  return {
    success: false,
    prompt: invalidPrompt,
  };
};

const parseHeightValue = (input, pack = getLanguagePack()) => {
  const prompts = pack.onboarding?.demographics?.height?.parsePrompts ?? {};
  const invalidPrompt =
    prompts.invalid || "Sorry, I didn’t quite catch that — could you share your height in centimeters?";
  const rangePrompt =
    prompts.range || "Please share your height in centimeters between 50 and 250 cm.";

  const normalized = input ? input.toLowerCase() : "";
  const baseNumber = findNumber(input);

  if (baseNumber == null) {
    return {
      success: false,
      prompt: invalidPrompt,
    };
  }

  let centimeters = baseNumber;
  const hasCentimeterUnit = /cm|centimet(er|re)s?/.test(normalized);
  const hasMeterUnit = /\b(m|meter|metre)s?\b/.test(normalized);
  const hasFootUnit = /\b(ft|feet|foot)\b/.test(normalized);
  const hasInchUnit = /\b(in|inch|inches)\b/.test(normalized);

  if (hasCentimeterUnit) {
    centimeters = baseNumber;
  } else if (hasFootUnit || hasInchUnit) {
    let total = 0;
    const footMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:ft|feet|foot)/);
    const inchMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:in|inch|inches)/);

    if (footMatch) {
      total += parseFloat(footMatch[1]) * 30.48;
    }
    if (inchMatch) {
      total += parseFloat(inchMatch[1]) * 2.54;
    }

    if (!footMatch && !inchMatch) {
      total = baseNumber * 30.48;
    }

    centimeters = total;
  } else if (hasMeterUnit || centimeters <= 3) {
    centimeters = baseNumber * 100;
  }

  const rounded = Math.round(centimeters);
  if (Number.isNaN(rounded) || rounded < 50 || rounded > 250) {
    return {
      success: false,
      prompt: rangePrompt,
    };
  }

  return {
    success: true,
    value: rounded,
    display: `${rounded} cm`,
  };
};

const parseWeightValue = (input, pack = getLanguagePack()) => {
  const prompts = pack.onboarding?.demographics?.weight?.parsePrompts ?? {};
  const invalidPrompt =
    prompts.invalid || "Sorry, I didn’t catch that — could you share your weight in kilograms?";
  const rangePrompt =
    prompts.range || "Please share your weight in kilograms between 20 and 350 kg.";

  const numeric = findNumber(input);
  if (numeric == null) {
    return {
      success: false,
      prompt: invalidPrompt,
    };
  }

  const normalized = input ? input.toLowerCase() : "";
  let kilograms = numeric;

  if (/\b(lb|lbs|pound|pounds)\b/.test(normalized)) {
    kilograms = numeric * 0.45359237;
  } else if (/\bst(one)?s?\b/.test(normalized)) {
    kilograms = numeric * 6.35029318;
  }

  if (kilograms < 20 || kilograms > 350) {
    return {
      success: false,
      prompt: rangePrompt,
    };
  }

  const rounded = Math.round(kilograms * 10) / 10;

  return {
    success: true,
    value: rounded,
    display: `${rounded} kg`,
  };
};

const buildDemographicFields = (language = DEFAULT_LANGUAGE) => {
  const pack = getLanguagePack(language);
  const englishPack = getLanguagePack("en");
  const demographics = pack.onboarding?.demographics ?? englishPack.onboarding.demographics;

  const getField = (key) => demographics[key] || englishPack.onboarding.demographics[key];

  return ["age", "gender", "height", "weight"].map((key) => {
    const field = getField(key);
    const fallbackField = englishPack.onboarding.demographics[key];

    return {
      key,
      label: field.label || fallbackField.label,
      askPrompt: field.ask || fallbackField.ask,
      ackPrompt: (display) => (field.ack || fallbackField.ack)(display),
      retryPrompt: field.retry || fallbackField.retry,
      parse: (input) => {
        switch (key) {
          case "age":
            return parseAgeValue(input, pack);
          case "gender":
            return parseGenderValue(input, pack);
          case "height":
            return parseHeightValue(input, pack);
          case "weight":
          default:
            return parseWeightValue(input, pack);
        }
      },
      summary: (value) => (field.summary || fallbackField.summary)(value),
    };
  });
};

const buildHealthQuestions = (language = DEFAULT_LANGUAGE) => {
  const pack = getLanguagePack(language);
  const englishQuestions = getLanguagePack("en").healthSurvey.questions;
  const questions = pack.healthSurvey?.questions ?? englishQuestions;
  return questions.map((question) => ({ ...question }));
};

const getHealthSurveyLabels = (language = DEFAULT_LANGUAGE) => {
  const pack = getLanguagePack(language);
  const englishLabels = getLanguagePack("en").healthSurvey.summaryLabels;
  return pack.healthSurvey?.summaryLabels ?? englishLabels;
};

const HEALTH_SURVEY_KEYS = ["conditions", "medications", "familyHistory", "allergies"];

const normalizeHealthSurveyValue = (raw) => {
  if (!raw) {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const sanitized = trimmed.replace(/[.!?]+$/u, "").trim();

  if (/^(?:no|none|nothing|nil|n\/?a|nope|negative)$/i.test(sanitized)) {
    return "none";
  }

  if (/^(?:tiada|tidak\s+ada|tak\s+ada)(?:\s+.*)?$/i.test(sanitized)) {
    return "none";
  }

  return trimmed;
};

const buildHealthSurveySummary = (collected, language = DEFAULT_LANGUAGE) => {
  const pack = getLanguagePack(language);
  const labels = getHealthSurveyLabels(language);
  const entries = Object.entries(labels);
  const noneValue = pack.healthSurvey?.noneValue || "none";
  const lines = entries.map(([key, label]) => {
    const value = normalizeHealthSurveyValue(collected?.[key]);
    if (!value) {
      return `• ${label}: ${noneValue}`;
    }

    return `• ${label}: ${value === "none" ? noneValue : value}`;
  });

  return lines.join("\n");
};

const createInitialHealthSurveyState = () => ({
  status: "idle",
  currentIndex: 0,
  collected: HEALTH_SURVEY_KEYS.reduce((acc, key) => {
    acc[key] = null;
    return acc;
  }, {}),
});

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
  onboarding: {
    status: "idle",
    fields: [],
    currentIndex: 0,
    awaitingConfirmation: false,
    pendingValue: null,
    pendingDisplay: "",
    collected: {},
  },
  healthSurvey: createInitialHealthSurveyState(),
  vadEnabled: false, // Toggle for VAD feature - OFF by default
  vadState: "idle",
  voiceReady: false,
  tutorialVisible: false,
  hardwareStatus: "idle", // idle | waiting | ready | complete | error | timeout
  hardwareMessage: null,
  micPermission: "unknown", // unknown | pending | granted | denied
  hardwareHandshakeAttempts: 0,
  shouldShowEndSessionPrompt: false, // Flag to show end session modal
  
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

    const onboardingHandled = await get().handleOnboardingInput(initial);
    if (onboardingHandled) {
      return;
    }

    const healthSurveyHandled = await get().handleHealthSurveyInput(initial);
    if (healthSurveyHandled) {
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

      // Check if AI triggered END_SESSION action
      const shouldEndSession = data.action === "END_SESSION";
      
      // Also check phrase detection as fallback
      const suggestsEndSession = shouldEndSession || get().detectEndSessionSuggestion(data.doctorSpeech);

      if (shouldEndSession) {
        console.log("🎯 END_SESSION action detected - triggering session completion");
      }

      set(() => ({
        currentMessage: message,
        boardNotes: [...buildVitalsBoard(get().vitals), ...(message.boardPoints || [])],
        lastAssessment: message.vitalAssessment,
        knowledgeSummary,
        shouldShowEndSessionPrompt: suggestsEndSession,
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
  deliverAssistantLine: async (text, { metadata } = {}) => {
    if (!text || !text.trim()) {
      return null;
    }

    const teacher = get().teacher;
    const message = {
      id: Date.now(),
      speech: "formal",
      question: null,
      answer: {
        doctorSpeech: text,
        english: text,
        boardPoints: [],
        vitalAssessment: buildEmptyAssessment(),
        recommendedActions: [],
        language: teacher === "Naoki" ? "malay" : "english",
      },
      timestamp: new Date(),
      ...(metadata ? { metadata } : {}),
    };

    set((state) => ({
      messages: [...state.messages, message],
    }));

    try {
      await get().playMessage(message);
    } catch (error) {
      console.error("Failed to play assistant line:", error);
      set(() => ({ loading: false }));
    }

    return message;
  },
  updateParameterField: async (field, value) => {
    const sessionId = get().sessionId;
    if (!sessionId) {
      throw new Error("Session ID is required before updating parameters.");
    }

    try {
      const response = await fetch("/api/parameters", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, [field]: value }),
      });

      if (!response.ok) {
        throw new Error(`Parameter update failed with status ${response.status}`);
      }

      const data = await response.json();
      const parameter = data?.parameter ?? null;

      set(() => ({
        parameters: parameter,
        parametersFetchedAt: Date.now(),
      }));

      return parameter;
    } catch (error) {
      console.error("Parameter update error:", error);
      throw error;
    }
  },
  resetHealthSurvey: () => {
    set({ healthSurvey: createInitialHealthSurveyState() });
  },
  beginHealthSurvey: async () => {
    const survey = get().healthSurvey;
    if (survey.status === "collecting" || survey.status === "complete") {
      return;
    }

    const language = get().language || DEFAULT_LANGUAGE;
    const pack = getLanguagePack(language);
    const questions = buildHealthQuestions(language);

    const initialSurvey = createInitialHealthSurveyState();
    set(() => ({
      healthSurvey: {
        ...initialSurvey,
        status: "collecting",
      },
    }));

    await get().deliverAssistantLine(pack.healthSurvey.intro, {
      metadata: { phase: "health-survey", stage: "transition" },
    });

    const firstQuestion = questions[0];
    if (firstQuestion) {
      await get().deliverAssistantLine(firstQuestion.prompt, {
        metadata: {
          phase: "health-survey",
          step: firstQuestion.key,
          stage: "ask",
        },
      });
    }
  },
  generateMedicalSummary: async (responses) => {
    const sessionId = get().sessionId;
    const language = get().language || DEFAULT_LANGUAGE;
    const pack = getLanguagePack(language);
    const fallbackLines = buildHealthSurveySummary(responses, language);
    const fallbackBody = fallbackLines || pack.healthSurvey.fallbackNoDetails;

    try {
      const res = await fetch("/api/ai/medical-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, responses }),
      });

      if (!res.ok) {
        throw new Error(`Summary request failed with status ${res.status}`);
      }

      const data = await res.json();
      const summary = (data?.summary || "").trim() || fallbackBody;

      await get().deliverAssistantLine(pack.healthSurvey.summaryMessage(summary), {
        metadata: {
          phase: "health-survey",
          stage: "summary",
          persisted: Boolean(data?.persisted),
        },
      });
    } catch (error) {
      console.error("Failed to generate medical summary:", error);

      await get().deliverAssistantLine(pack.healthSurvey.summaryMessage(fallbackBody), {
        metadata: {
          phase: "health-survey",
          stage: "summary",
          fallback: true,
        },
      });
    }
  },
  handleHealthSurveyInput: async (rawInput) => {
    const survey = get().healthSurvey;
    if (survey.status !== "collecting") {
      return false;
    }

    const language = get().language || DEFAULT_LANGUAGE;
    const pack = getLanguagePack(language);
    const questions = buildHealthQuestions(language);
    const question = questions[survey.currentIndex];
    if (!question) {
      return false;
    }

    const input = (rawInput || "").trim();
    if (!input) {
      await get().deliverAssistantLine(pack.healthSurvey.emptyPrompt, {
        metadata: {
          phase: "health-survey",
          step: question.key,
          stage: "retry",
        },
      });
      return true;
    }

    const nextCollected = {
      ...survey.collected,
      [question.key]: input,
    };

    const nextIndex = survey.currentIndex + 1;
    const isLast = nextIndex >= questions.length;
    const updatedIndex = isLast
      ? Math.max(survey.currentIndex, questions.length - 1)
      : nextIndex;

    set(() => ({
      healthSurvey: {
        status: isLast ? "complete" : "collecting",
        currentIndex: updatedIndex,
        collected: nextCollected,
      },
    }));

    if (!isLast) {
      const nextQuestion = questions[nextIndex];
      const acknowledgment = question.ack || (pack.healthSurvey?.defaultAck || "Got it.");
      const leadIn = question.nextLead || (pack.healthSurvey?.defaultLead || "Next,");
      const followUp = `${acknowledgment} ${leadIn} ${nextQuestion.prompt}`;
      await get().deliverAssistantLine(followUp, {
        metadata: {
          phase: "health-survey",
          step: nextQuestion.key,
          previous: question.key,
          stage: "ask",
        },
      });
    } else {
      const finalAcknowledgment =
        question.ack || pack.healthSurvey?.finalAck || "Thanks, that covers it.";
      await get().deliverAssistantLine(finalAcknowledgment, {
        metadata: {
          phase: "health-survey",
          step: question.key,
          stage: "final-ack",
        },
      });

      await get().generateMedicalSummary(nextCollected);
    }

    return true;
  },
  generateSymptomSummary: async (conversationContext = "") => {
    const sessionId = get().sessionId;
    if (!sessionId) {
      console.error("Cannot generate symptom summary without sessionId");
      return null;
    }

    try {
      const res = await fetch("/api/ai/symptom-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, conversationContext }),
      });

      if (!res.ok) {
        throw new Error(`Symptom summary request failed with status ${res.status}`);
      }

      const data = await res.json();
      const summary = (data?.summary || "").trim();

      console.log("✅ Symptom summary generated:", {
        summary,
        persisted: data?.persisted,
      });

      return summary;
    } catch (error) {
      console.error("Failed to generate symptom summary:", error);
      return null;
    }
  },

  /**
   * Check if AI response suggests ending the session
   * Looks for phrases like "Would you like to end the session?"
   */
  detectEndSessionSuggestion: (aiResponse) => {
    if (!aiResponse) return false;

    const response = aiResponse.toLowerCase();
    const endSessionPhrases = [
      "would you like to end the session",
      "would you like to book an appointment",
      "shall we end the session",
      "end the session and book",
      "complete the consultation",
      "finish the session",
      "book an appointment",
      "schedule an appointment",
    ];

    return endSessionPhrases.some((phrase) => response.includes(phrase));
  },

  /**
   * Complete the session and generate QR code
   */
  completeSession: async () => {
    const sessionId = get().sessionId;
    if (!sessionId) {
      console.error("Cannot complete session without sessionId");
      return null;
    }

    try {
      const res = await fetch("/api/sessions/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });

      if (!res.ok) {
        throw new Error(`Session completion failed with status ${res.status}`);
      }

      const data = await res.json();

      console.log("✅ Session completed:", {
        sessionId,
        completed: data.completed,
        completedAt: data.completedAt,
      });

      return {
        qrCodeUrl: data.qrCodeUrl,
        appointmentUrl: data.appointmentUrl,
        sessionData: data.sessionData,
        diagnosticSummary: data.diagnosticSummary,
      };
    } catch (error) {
      console.error("Failed to complete session:", error);
      return null;
    }
  },

  /**
   * Continue consultation after user declines to end
   * This triggers a natural continuation with health assessment
   */
  continueConsultation: async () => {
    console.log("🔄 User chose to continue consultation");
    
    // Hide the end session prompt
    set({ shouldShowEndSessionPrompt: false });
    
    // Send a continuation message with special marker
    // The AI will detect [continuation_flow] and provide health assessment
    const continuationMessage = "[continuation_flow] I'd like to continue the consultation.";
    
    try {
      await get().askAI(continuationMessage);
    } catch (error) {
      console.error("Failed to continue consultation:", error);
    }
  },

  startOnboarding: async () => {
    const { onboarding, sessionId, language: selectedLanguage } = get();

    if (onboarding.status !== "idle" || !sessionId) {
      return;
    }

    const language = selectedLanguage || DEFAULT_LANGUAGE;
    const demographicFields = buildDemographicFields(language);
    const pack = getLanguagePack(language);

    get().resetHealthSurvey();

    let parameters = get().parameters;
    if (!parameters) {
      try {
        parameters = await get().fetchParameters({ sessionId, silent: true });
      } catch (error) {
        console.error("Failed to load parameters before onboarding:", error);
      }
    }

    const missingFields = demographicFields.filter(({ key }) => {
      const value = parameters?.[key];
      if (value == null) {
        return true;
      }
      if (typeof value === "number" && Number.isNaN(value)) {
        return true;
      }
      if (typeof value === "string" && value.trim() === "") {
        return true;
      }
      return false;
    });

    if (missingFields.length === 0) {
      set(() => ({
        onboarding: {
          status: "complete",
          fields: [],
          currentIndex: 0,
          awaitingConfirmation: false,
          pendingValue: null,
          pendingDisplay: "",
          collected: {
            age: parameters?.age ?? null,
            gender: parameters?.gender ?? null,
            height: parameters?.height ?? null,
            weight: parameters?.weight ?? null,
          },
        },
      }));
      await get().beginHealthSurvey();
      return;
    }

    set(() => ({
      onboarding: {
        status: "collecting",
        fields: missingFields,
        currentIndex: 0,
        awaitingConfirmation: false,
        pendingValue: null,
        pendingDisplay: "",
        collected: {},
      },
    }));

    const firstField = missingFields[0];
    const greeting = pack.onboarding.greeting(firstField.askPrompt);
    await get().deliverAssistantLine(greeting, {
      metadata: { phase: "onboarding", step: firstField.key },
    });
  },
  handleOnboardingInput: async (rawInput) => {
    let onboarding = get().onboarding;
    if (onboarding.status !== "collecting") {
      return false;
    }

    const input = (rawInput || "").trim();
    if (!input) {
      return true;
    }

    const field = onboarding.fields[onboarding.currentIndex];
    if (!field) {
      return false;
    }

    const language = get().language || DEFAULT_LANGUAGE;
    const pack = getLanguagePack(language);

    const parsed = field.parse(input);
    if (!parsed?.success) {
      await get().deliverAssistantLine(parsed?.prompt || field.retryPrompt, {
        metadata: { phase: "onboarding", step: field.key, stage: "retry" },
      });
      return true;
    }

    const pendingValue = parsed.value;
    const pendingDisplay = parsed.display;
    const nextCollected = {
      ...onboarding.collected,
      [field.key]: pendingValue,
    };

    try {
      const updatedParameters = await get().updateParameterField(field.key, pendingValue);
      const isLastStep = onboarding.currentIndex + 1 >= onboarding.fields.length;

      set((state) => ({
        onboarding: {
          ...state.onboarding,
          collected: nextCollected,
          awaitingConfirmation: false,
          pendingValue: null,
          pendingDisplay: "",
          currentIndex: state.onboarding.currentIndex + 1,
          status: isLastStep ? "complete" : "collecting",
        },
      }));

      if (!isLastStep) {
        const nextField = onboarding.fields[onboarding.currentIndex + 1];
        const followUp = `${field.ackPrompt(pendingDisplay)} ${nextField.askPrompt}`;
        await get().deliverAssistantLine(followUp, {
          metadata: { phase: "onboarding", step: nextField.key, stage: "ask" },
        });
      } else {
        const params = updatedParameters || get().parameters;
        const summaryFields = buildDemographicFields(language);
        const summaryParts = summaryFields.map(({ key, label, summary }) => {
          const raw = params?.[key] ?? nextCollected?.[key] ?? null;
          const formatted = summary ? summary(raw) : raw ?? "—";
          return `${label}: ${formatted}`;
        });
        const summary = summaryParts.join(", ");
        const closing = pack.onboarding.summary(summary);
        await get().deliverAssistantLine(closing, {
          metadata: { phase: "onboarding-summary" },
        });
        await get().beginHealthSurvey();
      }
    } catch (error) {
      console.error("Failed to update demographic detail:", error);
      set((state) => ({
        onboarding: {
          ...state.onboarding,
          awaitingConfirmation: false,
          pendingValue: null,
          pendingDisplay: "",
        },
      }));

        await get().deliverAssistantLine(pack.onboarding.saveError, {
          metadata: { phase: "onboarding", step: field.key, stage: "retry" },
        });
    }

    return true;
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
