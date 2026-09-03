import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Search, Swords } from "lucide-react";
import { api } from "../api/client";
import ParallaxBackground from "../components/ParallaxBackground";

const MODE_LABELS = { duel: "Duel", assembly: "Assembly" };
const POLL_INTERVAL_MS = 2000;

export default function MatchmakingPage({ token, mode, onMatchFound, onCancel }) {
  const [decks, setDecks] = useState(null); // null = loading
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const onMatchFoundRef = useRef(onMatchFound);
  useEffect(() => {
    onMatchFoundRef.current = onMatchFound;
  }, [onMatchFound]);

  useEffect(() => {
    api
      .listDecks(token)
      .then((data) => {
        const matching = (data || []).filter((d) => d.type === mode);
        setDecks(matching);
        if (matching.length > 0) setSelectedDeckId(matching[0].id);
      })
      .catch((err) => setError(err.message));
  }, [token, mode]);

  useEffect(() => {
    if (!searching) return undefined;
    const interval = setInterval(async () => {
      try {
        const status = await api.getMatchmakingStatus(token);
        if (status.game_id) {
          clearInterval(interval);
          onMatchFoundRef.current(status.game_id);
        }
      } catch (err) {
        setError(err.message);
        setSearching(false);
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [searching, token]);

  async function handleSearch() {
    setError("");
    try {
      await api.joinMatchmaking(token, mode, selectedDeckId);
      setSearching(true);
    } catch (err) {
      setError(err.message);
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
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center backdrop-blur-sm">
        <h1 className="bg-gradient-to-r from-indigo-300 via-white to-indigo-300 bg-clip-text text-xl font-bold tracking-tight text-transparent">
          Matchmaking — {modeLabel}
        </h1>

        {error && (
          <p className="w-full rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        {decks === null && <p className="text-sm text-white/60">Chargement de vos decks…</p>}

        {decks !== null && decks.length === 0 && (
          <p className="text-sm text-white/60">
            Vous n'avez aucun deck de type {modeLabel}. Créez-en un dans le deck builder avant de
            chercher une partie.
          </p>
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
          </>
        )}

        {searching && (
          <div className="flex flex-col items-center gap-3 py-2">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-300" />
            <p className="flex items-center gap-1.5 text-sm text-white/70">
              <Swords className="h-4 w-4" />
              Recherche d'un adversaire de niveau similaire…
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleCancel}
          className="mt-1 flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {searching ? "Annuler la recherche" : "Retour"}
        </button>
      </div>
    </div>
  );
}
