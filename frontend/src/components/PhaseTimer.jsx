import { useEffect, useState } from "react";
import { Timer } from "lucide-react";

const RADIUS = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function PhaseTimer({ endsAt }) {
  const [secondsLeft, setSecondsLeft] = useState(() => secsUntil(endsAt));
  // Ring length = seconds observed when this deadline was first seen.
  const [total, setTotal] = useState(() => ({ endsAt, seconds: Math.max(1, secsUntil(endsAt)) }));
  if (total.endsAt !== endsAt) {
    setTotal({ endsAt, seconds: Math.max(1, secsUntil(endsAt)) });
  }

  useEffect(() => {
    const id = setInterval(() => setSecondsLeft(secsUntil(endsAt)), 250);
    return () => clearInterval(id);
  }, [endsAt]);

  const urgent = secondsLeft <= 10;
  const progress = Math.max(0, Math.min(1, secondsLeft / total.seconds));

  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2">
      <div
        className={`relative flex h-16 w-16 items-center justify-center rounded-full border backdrop-blur-md transition-colors duration-300 ${
          urgent
            ? "border-red-400/50 bg-red-950/60 text-red-100 shadow-[0_0_24px_rgba(248,113,113,0.45)] animate-pulse"
            : "border-white/10 bg-neutral-950/60 text-white shadow-lg shadow-black/40"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 56 56" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx="28" cy="28" r={RADIUS} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
          <circle
            cx="28"
            cy="28"
            r={RADIUS}
            fill="none"
            stroke={urgent ? "#f87171" : "#a5b4fc"}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-300 ease-linear"
            style={{ filter: `drop-shadow(0 0 4px ${urgent ? "#f87171" : "#a5b4fc"})` }}
          />
        </svg>
        <div className="relative flex flex-col items-center leading-none">
          <Timer className="mb-0.5 h-3 w-3 opacity-70" />
          <span className="text-base font-bold tabular-nums">{secondsLeft}</span>
        </div>
      </div>
    </div>
  );
}

function secsUntil(endsAt) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}
