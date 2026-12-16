"use client";

import React from "react";
import { cn } from "@/lib/utils";

export type MascotMood = "idle" | "thinking" | "happy";

interface HomeMatchMascotProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
}

/**
 * Animated SVG mascot for the HomeMatch Price Assistant ("Trợ lý HomeMatch"),
 * with distinct idle, thinking (analyzing), and happy (ready) expressions.
 */
export function HomeMatchMascot({
  mood = "idle",
  size = 44,
  className,
}: HomeMatchMascotProps) {
  const isThinking = mood === "thinking";
  const isHappy = mood === "happy";

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center select-none shrink-0",
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Soft pulsing aura behind mascot */}
      <span
        className={cn(
          "absolute inset-0 rounded-full transition-all duration-500",
          isThinking
            ? "bg-indigo-400/35 animate-ping"
            : isHappy
            ? "bg-emerald-300/30 animate-pulse"
            : "bg-indigo-200/30"
        )}
      />

      <svg
        viewBox="0 0 80 80"
        width={size}
        height={size}
        className={cn(
          "relative z-10 overflow-visible",
          isThinking ? "hm-mascot-think" : "hm-mascot-float"
        )}
      >
        <defs>
          <linearGradient id="hmBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient id="hmRoofGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>

        {/* Antenna / Signal Orb */}
        <line
          x1="40"
          y1="14"
          x2="40"
          y2="6"
          stroke="#4f46e5"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle
          cx="40"
          cy="5"
          r={isThinking ? "4.5" : "3.5"}
          fill={isThinking ? "#f59e0b" : isHappy ? "#10b981" : "#60a5fa"}
          className={isThinking ? "hm-orb-pulse" : ""}
        />

        {/* Cute Side Earphones / Ears */}
        <circle cx="14" cy="44" r="6" fill="#4f46e5" />
        <circle cx="66" cy="44" r="6" fill="#4f46e5" />

        {/* Main Rounded Body */}
        <rect
          x="16"
          y="22"
          width="48"
          height="46"
          rx="22"
          fill="url(#hmBodyGrad)"
          stroke="#ffffff"
          strokeWidth="2.5"
        />

        {/* HomeMatch Roof Cap */}
        <path
          d="M14 27 L40 12 L66 27 Z"
          fill="url(#hmRoofGrad)"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Face Visor Screen */}
        <rect
          x="23"
          y="33"
          width="34"
          height="24"
          rx="11"
          fill="#ffffff"
        />

        {/* Rosy Cheeks */}
        <ellipse cx="28.5" cy="48.5" rx="3" ry="1.8" fill="#fda4af" opacity="0.85" />
        <ellipse cx="51.5" cy="48.5" rx="3" ry="1.8" fill="#fda4af" opacity="0.85" />

        {/* Eyes */}
        {isHappy ? (
          /* Happy ^ ^ eyes */
          <g
            stroke="#1e1b4b"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          >
            <path d="M29 44 Q32 40 35 44" />
            <path d="M45 44 Q48 40 51 44" />
          </g>
        ) : isThinking ? (
          /* Thinking / Scanning eyes */
          <g className="hm-eyes-scan">
            <circle cx="32" cy="43" r="3" fill="#1e1b4b" />
            <circle cx="48" cy="43" r="3" fill="#1e1b4b" />
            <circle cx="33" cy="41.8" r="1" fill="#ffffff" />
            <circle cx="49" cy="41.8" r="1" fill="#ffffff" />
          </g>
        ) : (
          /* Idle blinking eyes */
          <g className="hm-eyes-blink">
            <circle cx="32" cy="43.5" r="2.8" fill="#1e1b4b" />
            <circle cx="48" cy="43.5" r="2.8" fill="#1e1b4b" />
            <circle cx="33" cy="42.4" r="0.9" fill="#ffffff" />
            <circle cx="49" cy="42.4" r="0.9" fill="#ffffff" />
          </g>
        )}

        {/* Mouth */}
        {isThinking ? (
          <circle cx="40" cy="50.5" r="2.2" fill="#4f46e5" />
        ) : (
          <path
            d={isHappy ? "M35 49 Q40 54.5 45 49" : "M36.5 49.5 Q40 52.5 43.5 49.5"}
            stroke="#1e1b4b"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Cute Waving Hand */}
        <g className={isHappy || isIdleOrWave(mood) ? "hm-hand-wave" : ""}>
          <circle
            cx="68"
            cy="56"
            r="5"
            fill="#818cf8"
            stroke="#ffffff"
            strokeWidth="2"
          />
        </g>

        {/* Sparkle Stars when Happy or Thinking */}
        {(isHappy || isThinking) && (
          <g fill={isHappy ? "#10b981" : "#f59e0b"} className="hm-sparkle">
            <path d="M9 20 L10.5 23.5 L14 25 L10.5 26.5 L9 30 L7.5 26.5 L4 25 L7.5 23.5 Z" />
            <path d="M71 15 L72 17.5 L74.5 18.5 L72 19.5 L71 22 L70 19.5 L67.5 18.5 L70 17.5 Z" />
          </g>
        )}
      </svg>

      <style jsx>{`
        @keyframes hmFloat {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-3px);
          }
        }
        @keyframes hmThink {
          0%, 100% {
            transform: translateY(0px) rotate(-3deg);
          }
          50% {
            transform: translateY(-4px) rotate(3deg);
          }
        }
        @keyframes hmBlink {
          0%, 44%, 48%, 100% {
            transform: scaleY(1);
          }
          46% {
            transform: scaleY(0.12);
          }
        }
        @keyframes hmScan {
          0%, 100% {
            transform: translateX(-1.5px);
          }
          50% {
            transform: translateX(1.5px);
          }
        }
        @keyframes hmWave {
          0%, 100% {
            transform: rotate(0deg);
          }
          25% {
            transform: rotate(-14deg);
          }
          75% {
            transform: rotate(10deg);
          }
        }
        @keyframes hmSparkle {
          0%, 100% {
            opacity: 0.4;
            transform: scale(0.85);
          }
          50% {
            opacity: 1;
            transform: scale(1.1);
          }
        }
        .hm-mascot-float {
          animation: hmFloat 2.8s ease-in-out infinite;
        }
        .hm-mascot-think {
          animation: hmThink 0.9s ease-in-out infinite;
        }
        .hm-eyes-blink {
          transform-origin: 40px 43.5px;
          animation: hmBlink 4s ease-in-out infinite;
        }
        .hm-eyes-scan {
          animation: hmScan 0.8s ease-in-out infinite;
        }
        .hm-hand-wave {
          transform-origin: 62px 56px;
          animation: hmWave 1.8s ease-in-out infinite;
        }
        .hm-sparkle {
          transform-origin: center;
          animation: hmSparkle 1.2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}

function isIdleOrWave(mood: MascotMood): boolean {
  return mood === "idle";
}
