"use client";

import { useEffect, useState } from "react";

export const ListeningIndicator = ({ isListening, isSpeaking, level = 0 }) => {
  const [fadeOut, setFadeOut] = useState(false);

  // Trigger fade out when transitioning from active to inactive
  useEffect(() => {
    if (!isListening && !isSpeaking) {
      console.log("🌅 [ListeningIndicator] Fading out waveform...");
      setFadeOut(true);
      const timer = setTimeout(() => {
        setFadeOut(false);
      }, 600); // Slightly longer fade for smoother transition
      return () => clearTimeout(timer);
    }
    setFadeOut(false);
  }, [isListening, isSpeaking]);

  // Don't render if not active and fade out is complete
  if (!isListening && !isSpeaking && !fadeOut) {
    return null;
  }

  const barCount = 5;
  const normalizedLevel = Math.min(level * 50, 1);
  const baseHeight = 20;
  const maxHeight = 60;

  return (
    <div
      className={`flex items-center gap-3 transition-all duration-500 ${
        fadeOut ? "opacity-0 scale-95" : "opacity-100 scale-100"
      }`}
    >
      {/* Waveform bars */}
      <div className="flex items-center gap-1 h-16">
        {Array.from({ length: barCount }).map((_, i) => {
          const delay = i * 0.1;
          const heightMultiplier = isSpeaking
            ? 0.5 + normalizedLevel * 0.5
            : 0.3;
          const height =
            baseHeight + (maxHeight - baseHeight) * heightMultiplier;

          return (
            <div
              key={i}
              className="bg-gradient-to-t from-blue-400 to-blue-200 rounded-full w-2 transition-all duration-150"
              style={{
                height: fadeOut ? `${baseHeight}px` : `${height}px`,
                animation: isListening && !fadeOut
                  ? `pulse 1.2s ease-in-out ${delay}s infinite`
                  : "none",
              }}
            />
          );
        })}
      </div>

      {/* Label */}
      <span className="text-white/90 text-lg font-medium">
        {isSpeaking ? "Speaking..." : "Listening..."}
      </span>

      <style jsx>{`
        @keyframes pulse {
          0%,
          100% {
            transform: scaleY(1);
            opacity: 0.7;
          }
          50% {
            transform: scaleY(1.5);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
};
