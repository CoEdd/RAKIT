"use client";

import { useEffect, useRef, useState } from 'react';
import { Experience } from '@/components/Experience';
import { ActivationScreen } from '@/components/ActivationScreen';
import { TutorialModal } from '@/components/TutorialModal';
import { EndSessionModal } from '@/components/EndSessionModal';
import { useAITeacher } from '@/hooks/useAITeacher';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';

// Persist only for the current SPA lifetime (resets on full reload)
let activatedOnce = false;

export default function Home() {
  const [showActivation, setShowActivation] = useState(() => !activatedOnce);
  const [showEndSession, setShowEndSession] = useState(false);
  const [endSessionData, setEndSessionData] = useState(null);

  const initSession = useAITeacher((state) => state.initSession);
  const loadSession = useAITeacher((state) => state.loadSession);
  const setOverlayActive = useAITeacher((state) => state.setOverlayActive);
  const selectLanguage = useAITeacher((state) => state.selectLanguage);
  const setTeacher = useAITeacher((state) => state.setTeacher);
  const startOnboarding = useAITeacher((state) => state.startOnboarding);
  const completeSession = useAITeacher((state) => state.completeSession);
  const continueConsultation = useAITeacher((state) => state.continueConsultation);
  const onboardingStatus = useAITeacher((state) => state.onboarding.status);
  const sessionId = useAITeacher((state) => state.sessionId);
  const tutorialVisible = useAITeacher((state) => state.tutorialVisible);
  const shouldShowEndSessionPrompt = useAITeacher((state) => state.shouldShowEndSessionPrompt);
  const currentMessage = useAITeacher((state) => state.currentMessage);
  const loading = useAITeacher((state) => state.loading);
  const searchParams = useSearchParams();

  const delayTimerRef = useRef(null);
  const [waitingForSpeechToFinish, setWaitingForSpeechToFinish] = useState(false);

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

  const clearDelayTimer = () => {
    if (delayTimerRef.current) {
      clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
  };

  // Watch for AI suggesting end session
  useEffect(() => {
    if (!shouldShowEndSessionPrompt) {
      clearDelayTimer();
      setWaitingForSpeechToFinish(false);
      return;
    }

    if (showEndSession) {
      return;
    }

    // Wait for AI to finish thinking AND speaking
    if (loading || currentMessage) {
      setWaitingForSpeechToFinish(true);
      return;
    }

    clearDelayTimer();
    delayTimerRef.current = setTimeout(() => {
      setShowEndSession(true);
    }, 1000);
  }, [shouldShowEndSessionPrompt, currentMessage, loading, showEndSession]);

  // When we were waiting and speech finishes, start the delay
  useEffect(() => {
    if (!waitingForSpeechToFinish) {
      return;
    }

    // Still loading or still speaking
    if (loading || currentMessage) {
      return;
    }

    // Speech and thinking both finished
    clearDelayTimer();
    delayTimerRef.current = setTimeout(() => {
      setShowEndSession(true);
      setWaitingForSpeechToFinish(false);
    }, 1000);
  }, [waitingForSpeechToFinish, currentMessage, loading]);

  // Cleanup on unmount
  useEffect(() => () => {
      clearDelayTimer();
    }, []);

  // Handle end session confirmation
  const handleEndSessionConfirm = async () => {
    const data = await completeSession();
    if (data) {
      setEndSessionData(data);
    }
  };

  const handleEndSessionClose = () => {
    clearDelayTimer();
    setWaitingForSpeechToFinish(false);
    setShowEndSession(false);
    setEndSessionData(null);
    // Reset the prompt flag
    useAITeacher.setState({ shouldShowEndSessionPrompt: false });
  };

  const handleContinueSession = async () => {
    // Close the modal first
    handleEndSessionClose();
    // Then trigger the continuation flow
    await continueConsultation();
  };

  const sceneWrapperClasses = `h-full transition-all duration-300 ease-out ${
    showEndSession
      ? "pointer-events-none filter blur-md scale-[0.98]"
      : "pointer-events-auto"
  }`;

  return (
    <main className="h-screen min-h-screen relative overflow-hidden">
      <div className={sceneWrapperClasses} aria-hidden={showEndSession}>
        {/* Always render the scene so it can be blurred behind */}
        <Experience />

        <AnimatePresence>
          {showActivation && (
            <ActivationScreen onLanguageSelect={handleLanguageSelect} />
          )}
        </AnimatePresence>

        {tutorialVisible && <TutorialModal />}
      </div>

      {/* End Session Modal */}
      <EndSessionModal
        isOpen={showEndSession}
        onClose={handleEndSessionClose}
        onConfirm={handleEndSessionConfirm}
        onContinue={handleContinueSession}
        sessionData={endSessionData?.sessionData}
        qrCodeUrl={endSessionData?.qrCodeUrl}
        appointmentUrl={endSessionData?.appointmentUrl}
      />
    </main>
  );
}
