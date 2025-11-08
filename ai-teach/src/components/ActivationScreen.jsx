"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Dancing_Script } from "next/font/google";
import { useAITeacher } from "@/hooks/useAITeacher";

const cursive = Dancing_Script({
  subsets: ["latin"],
  weight: ["700"],
});

export const ActivationScreen = ({ onLanguageSelect }) => {
  const [phase, setPhase] = useState("welcome");
  const [phraseIndex, setPhraseIndex] = useState(0);
  const phrases = useMemo(() => ["Selamat Datang", "Welcome"], []);
  const primeMicrophone = useAITeacher((state) => state.primeMicrophone);
  const micPermission = useAITeacher((state) => state.micPermission);

  useEffect(() => {
    if (phase !== "welcome") return;
    const t = setTimeout(() => setPhase("press-key"), 1400);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase === "language-select") return;
    const id = setInterval(() => {
      setPhraseIndex((i) => (i + 1) % phrases.length);
    }, 4000);
    return () => clearInterval(id);
  }, [phase, phrases.length]);

  const writingVariants = {
    initial: { clipPath: "inset(0 100% 0 0)" },
    animate: {
      clipPath: "inset(0 0% 0 0)",
      transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1] },
    },
    exit: {
      opacity: 0,
      y: -8,
      transition: { duration: 0.25, ease: "easeOut" },
    },
  };

  const handleContinue = useCallback(() => {
    setPhase((current) => {
      if (current === "language-select") {
        return current;
      }
      primeMicrophone();
      return "language-select";
    });
  }, [primeMicrophone]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        handleContinue();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleContinue]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-2xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      onPointerDown={handleContinue}
    >
      <div className="flex flex-col items-center">
        {/* Title that loops and writes in cursive */}
        <div className="mb-6 md:mb-8">
          <AnimatePresence mode="wait">
            <motion.h1
              key={phraseIndex}
              className={`${cursive.className} text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)] text-5xl md:text-8xl font-bold tracking-tight`}
              variants={writingVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={{
                // Make sure we reveal horizontally like handwriting
                display: "inline-block",
                whiteSpace: "nowrap",
              }}
            >
              {phrases[phraseIndex]}
            </motion.h1>
          </AnimatePresence>
        </div>

        {phase === "press-key" && (
          <motion.p
            className="text-lg md:text-xl text-white/90"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          >
            Tap anywhere to continue
          </motion.p>
        )}

        {micPermission === "pending" && phase !== "language-select" && (
          <motion.p
            className="mt-4 text-sm text-white/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            Requesting microphone access…
          </motion.p>
        )}

        {micPermission === "denied" && (
          <motion.p
            className="mt-4 max-w-md text-center text-sm text-red-200"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            Microphone access was blocked. Please enable audio permissions in your browser settings to use hands-free mode.
          </motion.p>
        )}

        {/* Language selection */}
        <AnimatePresence>
          {phase === "language-select" && (
            <motion.div
              key="language"
              className="flex flex-col items-center mt-6 md:mt-10"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              <motion.h2
                className="text-2xl md:text-4xl font-bold text-white mb-8 md:mb-12"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
              >
                Choose your language
              </motion.h2>

              <div className="flex flex-col md:flex-row gap-6 md:gap-8">
                <motion.button
                  type="button"
                  className="bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-xl p-8 cursor-pointer w-72 border border-white/20 flex flex-col items-center shadow-lg"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, delay: 0.05 }}
                  onClick={() => onLanguageSelect("ms")}
                >
                  <span className="text-6xl mb-4">🇲🇾</span>
                  <h3 className="text-2xl font-medium text-white">
                    Bahasa Melayu
                  </h3>
                </motion.button>

                <motion.button
                  type="button"
                  className="bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-xl p-8 cursor-pointer w-72 border border-white/20 flex flex-col items-center shadow-lg"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, delay: 0.12 }}
                  onClick={() => onLanguageSelect("en")}
                >
                  <span className="text-6xl mb-4">🇬🇧</span>
                  <h3 className="text-2xl font-medium text-white">
                    English
                  </h3>
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};