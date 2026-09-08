import { useEffect, useState } from "react";
import { Timer } from "lucide-react";

export default function PhaseTimer({ endsAt }) {
  const [secondsLeft, setSecondsLeft] = useState(() => secsUntil(endsAt));

  useEffect(() => {
    const id = setInterval(() => setSecondsLeft(secsUntil(endsAt)), 500);
    return () => clearInterval(id);
  }, [endsAt]);

  const urgent = secondsLeft <= 10;

  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2">
      <div
        className={`flex flex-col items-center gap-0.5 rounded-xl border px-3 py-2 backdrop-blur-sm ${
          urgent
            ? "border-red-400/60 bg-red-950/70 text-red-200"
            : "border-white/15 bg-neutral-950/60 text-white/80"
        }`}
      >
        <Timer className="h-4 w-4" />
        <span className="text-lg font-bold tabular-nums">{secondsLeft}</span>
      </div>
    </div>
  );
}

function secsUntil(endsAt) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}
