"use client";

import { useEffect, useState } from 'react';
import { Experience } from '@/components/Experience';
import { ActivationScreen } from '@/components/ActivationScreen';
import { TutorialModal } from '@/components/TutorialModal';
import { useAITeacher } from '@/hooks/useAITeacher';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';

// Persist only for the current SPA lifetime (resets on full reload)
let activatedOnce = false;

export default function Home() {
  const [showActivation, setShowActivation] = useState(() => !activatedOnce);

  const initSession = useAITeacher((state) => state.initSession);
  const loadSession = useAITeacher((state) => state.loadSession);
  const setOverlayActive = useAITeacher((state) => state.setOverlayActive);
  const selectLanguage = useAITeacher((state) => state.selectLanguage);
  const setTeacher = useAITeacher((state) => state.setTeacher);
  const startOnboarding = useAITeacher((state) => state.startOnboarding);
  const onboardingStatus = useAITeacher((state) => state.onboarding.status);
  const sessionId = useAITeacher((state) => state.sessionId);
  const tutorialVisible = useAITeacher((state) => state.tutorialVisible);
  const searchParams = useSearchParams();

  useEffect(() => {
    // Keep Experience visible but hide UI behind overlays (activation screen or tutorial)
    setOverlayActive(showActivation || tutorialVisible);
  }, [showActivation, tutorialVisible, setOverlayActive]);

  useEffect(() => {
    if (!showActivation) {
      return;
    }

    if (typeof window === "undefined") {
      return;
    }

    try {
      const storedLanguage = window.localStorage?.getItem('selectedLanguage');
      if (storedLanguage === 'ms') {
        setTeacher('Naoki');
      } else if (storedLanguage === 'en') {
        setTeacher('Nanami');
      }
    } catch (error) {
      console.warn('Unable to read stored language preference', error);
    }
  }, [showActivation, setTeacher]);

  const handleLanguageSelect = (language) => {
    selectLanguage(language);

    activatedOnce = true;
    setShowActivation(false);
    setOverlayActive(false);

    const sessionId = searchParams.get('session');
    if (sessionId) {
      loadSession(sessionId);
    } else {
      initSession();
    }
  };

  useEffect(() => {
    if (
      !showActivation &&
      !tutorialVisible &&
      sessionId &&
      onboardingStatus === "idle"
    ) {
      startOnboarding();
    }
  }, [showActivation, tutorialVisible, sessionId, onboardingStatus, startOnboarding]);

  return (
    <main className="h-screen min-h-screen relative">
      {/* Always render the scene so it can be blurred behind */}
      <Experience />

      <AnimatePresence>
        {showActivation && (
          <ActivationScreen onLanguageSelect={handleLanguageSelect} />
        )}
      </AnimatePresence>

      {tutorialVisible && <TutorialModal />}
    </main>
  );
}
