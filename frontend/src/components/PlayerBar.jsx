import { Gem, Heart } from "lucide-react";

// Player info bar at the top of the board. Shows name, life and mana, and highlights if it's the player's turn.
export default function PlayerBar({ name, life, mana, isTurnPlayer }) {
  return (
    <div
      className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-2.5 backdrop-blur-sm transition ${
        isTurnPlayer
          ? "border-indigo-400/60 bg-indigo-500/10 shadow-[0_0_0_1px_rgba(99,102,241,0.4)]"
          : "border-white/10 bg-white/5"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-xs font-bold text-white">
          {name?.[0]?.toUpperCase() ?? "?"}
        </div>
        <span className="truncate text-sm font-semibold text-white">{name ?? "Joueur"}</span>
      </div>
      <div className="flex flex-shrink-0 items-center gap-3 text-sm font-bold">
        <span className="flex items-center gap-1 text-red-400">
          <Heart className="h-4 w-4 fill-current" />
          {life}
        </span>
        <span className="flex items-center gap-1 text-sky-400">
          <Gem className="h-4 w-4" />
          {mana}
        </span>
      </div>
    </div>
  );
}
