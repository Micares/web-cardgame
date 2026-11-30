import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bot, Layers, Loader2, Search, Swords } from "lucide-react";
import { api } from "../../api/client";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import ProfileModal from "../../components/shared/ProfileModal";
import FloatingHeader from "../../components/lobby/FloatingHeader";

const MODE_LABELS = { duel: "Duel", assembly: "Assembly" };
const MODE_DECK_SIZE = { duel: 40, assembly: 60 };
const POLL_INTERVAL_MS = 2000;

const AVATAR_COLORS = [
  "#e11d48", "#db2777", "#9333ea", "#6366f1", "#2563eb",
  "#0891b2", "#059669", "#16a34a", "#ca8a04", "#ea580c",
];

function avatarColor(name) {
  let hash = 0;
  for (let i = 0; i < (name || "").length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function Avatar({ name, avatarUrl, title, ring, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? name}
      className={`flex h-6 w-6 shrink-0 appearance-none items-center justify-center overflow-hidden rounded-full text-[10px] font-bold text-white transition hover:scale-110 ${
        ring ? "ring-2 ring-white/90" : "ring-2 ring-black/20"
      }`}
      style={avatarUrl ? undefined : { backgroundColor: avatarColor(name) }}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        name?.[0]?.toUpperCase() ?? "?"
      )}
    </button>
  );
}

function MatchHistory({ entries, onSelectPlayer }) {
  return (
    <div className="w-full text-left">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">
        Dernières parties
      </h2>
      <ul className="flex flex-col gap-1.5">
        {entries.map((entry) => (
          <li
            key={entry.game_id}
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 ${
              entry.won
                ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                : "border-red-400/30 bg-red-500/15 text-red-200"
            }`}
            title={entry.won ? "Victoire" : "Défaite"}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-xs font-bold">
              {entry.won ? "V" : "D"}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium" title={entry.deck}>
              {entry.deck}
            </span>
            <span className="flex shrink-0 -space-x-2">
              {entry.players.map((p) => (
                <Avatar
                  key={p.user_id}
                  name={p.username}
                  avatarUrl={p.avatar_url}
                  title={`${p.username}${p.is_self ? " (vous)" : ""}${p.won ? " — vainqueur" : ""}`}
                  ring={p.won}
                  onClick={() => onSelectPlayer(p.user_id)}
                />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MatchmakingPage({
  token,
  user,
  mode,
  onMatchFound,
  onCancel,
  onOpenDeckBuilder,
  onLogout,
  onUpdateUser,
}) {
  const [decks, setDecks] = useState(null); // null = loading
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const [searching, setSearching] = useState(false);
  const [startingBot, setStartingBot] = useState(false);
  const [botInSeconds, setBotInSeconds] = useState(null); // countdown to the bot fallback while queued
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [profileUserId, setProfileUserId] = useState(null);
  const onMatchFoundRef = useRef(onMatchFound);
  useEffect(() => {
    onMatchFoundRef.current = onMatchFound;
  }, [onMatchFound]);

  useEffect(() => {
    api
      .listDecks(token)
      .then((data) => {
        const requiredSize = MODE_DECK_SIZE[mode];
        const matching = (data || []).filter(
          (d) => d.type === mode && d.card_count === requiredSize
        );
        setDecks(matching);
        if (matching.length > 0) setSelectedDeckId(matching[0].id);
      })
      .catch((err) => setError(err.message));
  }, [token, mode]);

  useEffect(() => {
    api
      .getMatchHistory(token)
      .then((data) => setHistory(data || []))
      .catch(() => setHistory([])); // history is a nice-to-have - don't block matchmaking
  }, [token]);

  useEffect(() => {
    if (!searching) return undefined;
    const interval = setInterval(async () => {
      try {
        const status = await api.getMatchmakingStatus(token);
        if (status.game_id) {
          clearInterval(interval);
          onMatchFoundRef.current(status.game_id);
          return;
        }
        setBotInSeconds(status.bot_in_seconds ?? null);
      } catch (err) {
        setError(err.message);
        setSearching(false);
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [searching, token]);

  async function handleSearch() {
    setError("");
    setBotInSeconds(null);
    try {
      await api.joinMatchmaking(token, mode, selectedDeckId);
      setSearching(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePlayBot() {
    setError("");
    setStartingBot(true);
    try {
      const { game_id: gameId } = await api.playBot(token, selectedDeckId);
      onMatchFoundRef.current(gameId);
    } catch (err) {
      setError(err.message);
      setStartingBot(false);
    }
  }

  async function handleCancel() {
    if (searching) {
      try {
        await api.leaveMatchmaking(token);
      } catch {
        // best-effort - we're leaving the screen either way
      }
    }
    onCancel();
  }

  const modeLabel = MODE_LABELS[mode] ?? mode;

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-neutral-950 p-4 text-white">
      <ParallaxBackground opacity={0.5} tint="#7c8fff" parallaxStrength={0.3} />
      <FloatingHeader
        title={`Matchmaking — ${modeLabel}`}
        onBack={handleCancel}
        backLabel={searching ? "Annuler la recherche" : "Retour"}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
      />
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center backdrop-blur-sm">
        {error && (
          <p className="w-full rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        {decks === null && <p className="text-sm text-white/60">Chargement de vos decks…</p>}

        {decks !== null && decks.length === 0 && (
          <div className="flex flex-col items-center gap-3">
            <p className="text-sm text-white/60">
              Vous n'avez aucun deck valide pour le mode {modeLabel} (il doit être de type{" "}
              {modeLabel} et contenir exactement {MODE_DECK_SIZE[mode]} cartes).
            </p>
            <button
              type="button"
              onClick={onOpenDeckBuilder}
              className="flex w-full appearance-none items-center justify-center gap-2 rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
            >
              <Layers className="h-4 w-4" />
              Aller au deck builder
            </button>
          </div>
        )}

        {decks !== null && decks.length > 0 && !searching && (
          <>
            <label className="flex w-full items-center justify-between gap-3 text-sm text-white/70">
              Deck
              <select
                value={selectedDeckId ?? ""}
                onChange={(e) => setSelectedDeckId(Number(e.target.value))}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
              >
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleSearch}
              className="flex w-full appearance-none items-center justify-center gap-2 rounded-lg bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
            >
              <Search className="h-4 w-4" />
              Rechercher une partie
            </button>
            {mode === "duel" && (
              <button
                type="button"
                onClick={handlePlayBot}
                disabled={startingBot}
                className="-mt-2 flex w-full appearance-none items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {startingBot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
                Affronter l'Automate
              </button>
            )}
          </>
        )}

        {searching && (
          <div className="flex flex-col items-center gap-3 py-2">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-300" />
            <p className="flex items-center gap-1.5 text-sm text-white/70">
              <Swords className="h-4 w-4" />
              Recherche d'un adversaire de niveau similaire…
            </p>
            {botInSeconds !== null && (
              <p className="flex items-center gap-1.5 text-xs text-white/50">
                <Bot className="h-3.5 w-3.5" />
                {botInSeconds > 0
                  ? `Sans adversaire d'ici ${botInSeconds} s, l'Automate vous affrontera (partie non classée).`
                  : "L'Automate arrive…"}
              </p>
            )}
            <button
              type="button"
              onClick={handleCancel}
              className="mt-1 flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Annuler la recherche
            </button>
          </div>
        )}

        {!searching && history.length > 0 && (
          <MatchHistory entries={history} onSelectPlayer={setProfileUserId} />
        )}
      </div>

      {profileUserId && (
        <ProfileModal
          token={token}
          userId={profileUserId}
          currentUserId={user?.id}
          onClose={() => setProfileUserId(null)}
        />
      )}
    </div>
  );
}
