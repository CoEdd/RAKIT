"use client";

import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAITeacher } from "@/hooks/useAITeacher";

const DEFAULT_TUTORIAL_URL = "http://127.0.0.1:5500/tutorial.html";
const HANDSHAKE_TIMEOUT_MS = 10_000;

const statusCopy = {
  idle: "Preparing tutorial...",
  waiting: "Waiting for hardware connection...",
  ready: "Device detected. Follow the tutorial instructions.",
  complete: "Hardware setup complete.",
  error: "Hardware reported an error.",
  timeout: "Hardware connection timed out.",
  skipped: "Tutorial skipped.",
};

export const TutorialModal = () => {
  const tutorialVisible = useAITeacher((state) => state.tutorialVisible);
  const hardwareStatus = useAITeacher((state) => state.hardwareStatus);
  const hardwareMessage = useAITeacher((state) => state.hardwareMessage);
  const markHardwareReady = useAITeacher((state) => state.markHardwareReady);
  const markHardwareComplete = useAITeacher((state) => state.markHardwareComplete);
  const markHardwareError = useAITeacher((state) => state.markHardwareError);
  const markHardwareTimeout = useAITeacher((state) => state.markHardwareTimeout);
  const skipHardwareFlow = useAITeacher((state) => state.skipHardwareFlow);
  const resetHardwareFlow = useAITeacher((state) => state.resetHardwareFlow);
  const hardwareHandshakeAttempts = useAITeacher((state) => state.hardwareHandshakeAttempts);

  const iframeRef = useRef(null);
  const timeoutRef = useRef(null);

  const tutorialUrl = useMemo(() => {
    if (typeof window !== "undefined") {
      return (
        process.env.NEXT_PUBLIC_TUTORIAL_URL ||
        new URL(DEFAULT_TUTORIAL_URL, window.location.origin).href
      );
    }
    return process.env.NEXT_PUBLIC_TUTORIAL_URL || DEFAULT_TUTORIAL_URL;
  }, []);

  const expectedOrigin = useMemo(() => {
    if (typeof window === "undefined") {
      return "*";
    }

    try {
      const resolved = new URL(tutorialUrl, window.location.origin);
      return resolved.origin;
    } catch (error) {
      console.warn("Unable to determine tutorial origin", error);
      return window.location.origin;
    }
  }, [tutorialUrl]);

  useEffect(() => {
    if (!tutorialVisible) {
      return () => {};
    }

    const iframeEl = iframeRef.current;
    if (!iframeEl) {
      return () => {};
    }

    const targetOrigin = expectedOrigin === "*" ? "*" : expectedOrigin;

    const sendReadySignal = () => {
      if (!iframeEl?.contentWindow) {
        return;
      }
      iframeEl.contentWindow.postMessage({ type: "parent:ready" }, targetOrigin);
    };

    const handleIframeLoad = () => {
      sendReadySignal();
    };

    iframeEl.addEventListener("load", handleIframeLoad);

    const handleMessage = (event) => {
      if (event.source !== iframeEl.contentWindow) {
        return;
      }

      if (expectedOrigin !== "*" && event.origin !== expectedOrigin) {
        return;
      }

      const { type, message } = event.data || {};

      switch (type) {
        case "hardware:ready": {
          markHardwareReady();
          event.source?.postMessage({ type: "parent:ack" }, event.origin);
          break;
        }
        case "hardware:complete": {
          markHardwareComplete();
          break;
        }
        case "hardware:error": {
          markHardwareError(message);
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener("message", handleMessage);

    if (hardwareStatus === "waiting" || hardwareStatus === "idle") {
      sendReadySignal();
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = window.setTimeout(() => {
        markHardwareTimeout();
      }, HANDSHAKE_TIMEOUT_MS);
    }

    return () => {
      iframeEl.removeEventListener("load", handleIframeLoad);
      window.removeEventListener("message", handleMessage);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [
    tutorialVisible,
    hardwareStatus,
    expectedOrigin,
    markHardwareReady,
    markHardwareComplete,
    markHardwareError,
    markHardwareTimeout,
  ]);

  useEffect(() => {
    if (["complete", "skipped", "error", "timeout"].includes(hardwareStatus)) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    }
  }, [hardwareStatus]);

  const showControls = hardwareStatus === "timeout" || hardwareStatus === "error";

  return (
    <AnimatePresence>
      {tutorialVisible && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-md" />
          <motion.div
            className="relative z-10 w-full max-w-5xl mx-auto rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-800/80 to-slate-900/90 shadow-2xl overflow-hidden"
            initial={{ y: 24, opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0.9 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            <div className="flex flex-col lg:flex-row">
              <div className="lg:w-2/3 bg-black/50">
                <iframe
                  key={hardwareHandshakeAttempts}
                  ref={iframeRef}
                  src={tutorialUrl}
                  title="Self-diagnosis tutorial"
                  className="w-full h-[420px] lg:h-[540px]"
                  sandbox="allow-scripts allow-same-origin"
                  allow=""
                />
              </div>
              <div className="lg:w-1/3 p-6 lg:p-8 text-white flex flex-col gap-6">
                <div className="space-y-2">
                  <p className="uppercase tracking-wide text-xs text-white/60">
                    Tutorial assistant
                  </p>
                  <h2 className="text-2xl font-semibold">Let’s get your vitals ready</h2>
                  <p className="text-sm text-white/70">
                    Follow the steps on the left to collect your self-diagnosis data. Once finished, this window will close automatically and your AI doctor will be ready to chat.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-3 w-3 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-sm font-medium uppercase tracking-wide">
                      {statusCopy[hardwareStatus] || statusCopy.waiting}
                    </span>
                  </div>
                  {hardwareMessage && (
                    <p className="mt-3 text-sm text-red-200/90">
                      {hardwareMessage}
                    </p>
                  )}
                </div>

                <ul className="space-y-3 text-sm text-white/65">
                  <li>• Keep this window open while the hardware collects your data.</li>
                  <li>• The microphone stays controlled by this site—your audio never leaves the main app.</li>
                  <li>• If the kiosk doesn’t respond within 90 seconds, retry or skip to continue.</li>
                </ul>

                {showControls && (
                  <div className="flex flex-col gap-3">
                    <button
                      className="rounded-full bg-white/10 hover:bg-white/20 border border-white/20 px-4 py-2 text-sm font-semibold"
                      onClick={() => resetHardwareFlow()}
                    >
                      Retry connection
                    </button>
                    <button
                      className="rounded-full bg-transparent hover:bg-white/10 border border-white/40 px-4 py-2 text-sm"
                      onClick={() => skipHardwareFlow()}
                    >
                      Skip tutorial
                    </button>
                  </div>
                )}

                {!showControls && (
                  <p className="text-xs text-white/50">
                    This tutorial is displayed from {expectedOrigin === "*" ? tutorialUrl : expectedOrigin}. We only accept messages from this trusted origin.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default TutorialModal;
