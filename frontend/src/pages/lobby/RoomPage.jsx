import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Play, Swords } from "lucide-react";
import { api } from "../../api/client";
import { connectToGame } from "../../api/socket";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import FloatingHeader from "../../components/lobby/FloatingHeader";

const POLL_INTERVAL_MS = 2000;

// Named rule presets for matchmaking
const GAME_MODE_PRESETS = {
  Assembly: { numberOfPlayers: 4, startingLife: 40, startingMana: 3, maxMana: 15, manaPerTurn: 1, deckSize: 60 },
  Duel: { numberOfPlayers: 2, startingLife: 30, startingMana: 3, maxMana: 10, manaPerTurn: 1, deckSize: 40 },
};
const GAME_MODES = Object.keys(GAME_MODE_PRESETS);

const inputClass =
  "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30";

function Field({ label, children }) {
  return (
    <label className="flex items-center justify-between gap-3 border-b border-white/5 py-2 text-sm text-white/70 last:border-b-0">
      {label}
      {children}
    </label>
  );
}

export default function RoomPage({
  token,
  user,
  joinCode,
  onStart,
  onExit,
  onLogout,
  onUpdateUser,
}) {
  const [gameId, setGameId] = useState(null);
  const [roomCode, setRoomCode] = useState(joinCode);
  const [codeCopied, setCodeCopied] = useState(false);
  const [game, setGame] = useState(null);
  const [players, setPlayers] = useState([]);
  const [myDecks, setMyDecks] = useState([]);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const initRef = useRef(false);
  // onStartRef is used to avoid a stale closure in the WebSocket event listener below.
  // We want to always call the latest onStart prop, but we don't want to re-register the listener every time onStart changes.
  const onStartRef = useRef(onStart);
  useEffect(() => {
    onStartRef.current = onStart;
  }, [onStart]);

  const [settings, setSettings] = useState({
    mode: "Duel",
    ...GAME_MODE_PRESETS.Duel,
  });
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  const [settingsReady, setSettingsReady] = useState(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    (async () => {
      try {
        if (joinCode) {
          const player = await api.joinGame(token, joinCode);
          setGameId(player.game_id);
        } else {
          const newGame = await api.createGame(token, settingsRef.current);
          setRoomCode(newGame.join_code);
          setGameId(newGame.id);
          setSettingsReady(true);
        }
      } catch (err) {
        setError(err.message);
      }
    })();

    api
      .listDecks(token)
      .then((data) => setMyDecks(data || []))
      .catch((err) => setError(err.message));
  }, [token, joinCode]);

  useEffect(() => {
    if (!gameId) return undefined;

    async function refresh() {
      try {
        const [gameData, playersData] = await Promise.all([
          api.getGame(token, gameId),
          api.getPlayers(token, gameId),
        ]);
        setGame(gameData);
        setPlayers(playersData || []);
      } catch (err) {
        setError(err.message);
      }
    }

    refresh();
    const interval = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [token, gameId]);

  useEffect(() => {
    if (!gameId) return undefined;
    const socket = connectToGame(gameId, token);
    socket.on("game_state", () => onStartRef.current(gameId));
    socket.on("rejected", () => setError("Cette salle n'existe plus."));
    return () => socket.close();
  }, [gameId, token]);

  useEffect(() => {
    if (!game || settingsReady) return;
    setSettings((prev) => ({
      ...prev,
      numberOfPlayers: game.number_of_players,
      startingLife: game.starting_life,
      startingMana: game.starting_mana,
      maxMana: game.max_mana,
      manaPerTurn: game.mana_per_turn,
      deckSize: game.deck_size,
    }));
    setSettingsReady(true);
  }, [game, settingsReady]);

  useEffect(() => {
    if (!gameId || !settingsReady) return undefined;
    const timeout = setTimeout(() => {
      api.updateGameSettings(token, gameId, settings).catch((err) => setError(err.message));
    }, 500);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- settings.mode intentionally excluded, it's not sent to the backend
  }, [
    gameId,
    token,
    settingsReady,
    settings.numberOfPlayers,
    settings.startingLife,
    settings.startingMana,
    settings.maxMana,
    settings.manaPerTurn,
    settings.deckSize,
  ]);

  async function handleSelectDeck(deckId) {
    setError("");
    try {
      await api.setPlayerDeck(token, gameId, user.id, Number(deckId));
      const playersData = await api.getPlayers(token, gameId);
      setPlayers(playersData || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStart() {
    setStarting(true);
    setError("");
    try {
      await api.updateGameSettings(token, gameId, settings);
      await api.updateGameStatus(token, gameId, "ongoing");
      onStart(gameId);
    } catch (err) {
      setError(err.message);
      setStarting(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1500);
    } catch {
      // Clipboard unavailable (e.g. non-HTTPS): the code stays visible to copy by hand.
    }
  }

  function updateSetting(key, value) {
    if (key === "mode") {
      setSettings((prev) => ({ ...prev, mode: value, ...GAME_MODE_PRESETS[value] }));
      return;
    }
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  if (!gameId || !game) {
    return (
      <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-neutral-950 p-4 text-white">
        <ParallaxBackground opacity={0.45} tint="#7c8fff" parallaxStrength={0.3} />
        <div className="relative z-10 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-white/60">
            {joinCode ? "Connexion à la salle…" : "Création de la salle…"}
          </p>
          {error && (
            <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onExit}
            className="mt-2 flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </button>
        </div>
      </div>
    );
  }

  const slots = Array.from({ length: game.number_of_players }, (_, i) =>
    players.find((p) => p.position === i + 1)
  );
  const validDecks = myDecks.filter((deck) => deck.card_count === game.deck_size);
  const roomFull = players.length === game.number_of_players;
  const everyoneReady = roomFull && players.every((p) => p.deck_id != null);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <ParallaxBackground opacity={0.45} tint="#7c8fff" parallaxStrength={0.3} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_0%,rgba(10,10,14,0.55)_60%,rgba(8,6,5,0.92)_100%)]" />

      <FloatingHeader
        title="Partie privée"
        onBack={onExit}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
      />

      <main className="relative z-10 mx-auto max-w-4xl px-4 pb-8 pt-24">
        {error && (
          <p className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        {roomCode && (
          <div className="mb-6 flex flex-col items-center gap-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/50">
              Code de la partie
            </p>
            <button
              type="button"
              onClick={handleCopyCode}
              title="Copier le code"
              className="flex appearance-none items-center gap-3 rounded-xl border border-indigo-300/30 bg-indigo-500/10 px-5 py-3 font-mono text-2xl font-bold tracking-[0.3em] text-white transition hover:border-indigo-300 hover:bg-indigo-500/20"
            >
              {roomCode}
              {codeCopied ? (
                <Check className="h-5 w-5 text-emerald-400" />
              ) : (
                <Copy className="h-5 w-5 text-white/60" />
              )}
            </button>
            <p className="text-xs text-white/40">Partage ce code pour inviter tes amis.</p>
          </div>
        )}

        <div className="mb-6 flex flex-wrap justify-center gap-4">
          {slots.map((player, i) => (
            <div
              key={i}
              className="flex w-full max-w-[220px] flex-1 flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-5 text-center"
            >
              {player ? (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-lg font-bold text-white shadow-md shadow-indigo-900/40">
                    {player.username[0]?.toUpperCase()}
                  </div>
                  <p className="font-semibold text-white">{player.username}</p>
                  <p
                    className={`text-xs ${player.deck_id != null ? "text-emerald-400" : "text-white/50"}`}
                  >
                    {player.deck_id != null ? "Deck sélectionné ✓" : "Choix du deck en cours…"}
                  </p>
                  {player.user_id === user.id &&
                    player.deck_id == null &&
                    (validDecks.length > 0 ? (
                      <select
                        defaultValue=""
                        onChange={(e) => e.target.value && handleSelectDeck(e.target.value)}
                        className={`w-full ${inputClass}`}
                      >
                        <option value="" disabled>
                          Choisir un deck
                        </option>
                        {validDecks.map((deck) => (
                          <option key={deck.id} value={deck.id}>
                            {deck.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-xs text-white/40">
                        Aucun deck valide ({game.deck_size} cartes requises)
                      </p>
                    ))}
                </>
              ) : (
                <p className="py-6 text-sm text-white/40">En attente d'un joueur…</p>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={!everyoneReady || starting}
          onClick={handleStart}
          className="mb-8 flex w-full max-w-sm appearance-none items-center justify-center gap-2 rounded-lg bg-indigo-500 py-3 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40 mx-auto"
        >
          {everyoneReady ? <Play className="h-4 w-4" /> : <Swords className="h-4 w-4" />}
          {everyoneReady ? "Lancer la partie" : "En attente des joueurs et des decks…"}
        </button>

        <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-widest text-white/50">
            Personnaliser la partie
          </h3>

          <Field label="PV de départ">
            <input
              type="number"
              min="1"
              value={settings.startingLife}
              onChange={(e) => updateSetting("startingLife", Number(e.target.value))}
              className={`w-24 ${inputClass}`}
            />
          </Field>
          <Field label="Mode de jeu">
            <select
              value={settings.mode}
              onChange={(e) => updateSetting("mode", e.target.value)}
              className={`w-24 ${inputClass}`}
            >
              {GAME_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Mana de départ">
            <input
              type="number"
              min="0"
              value={settings.startingMana}
              onChange={(e) => updateSetting("startingMana", Number(e.target.value))}
              className={`w-24 ${inputClass}`}
            />
          </Field>
          <Field label="Mana maximum">
            <input
              type="number"
              min="1"
              value={settings.maxMana}
              onChange={(e) => updateSetting("maxMana", Number(e.target.value))}
              className={`w-24 ${inputClass}`}
            />
          </Field>
          <Field label="Mana gagné par tour">
            <input
              type="number"
              min="0"
              value={settings.manaPerTurn}
              onChange={(e) => updateSetting("manaPerTurn", Number(e.target.value))}
              className={`w-24 ${inputClass}`}
            />
          </Field>
          <Field label="Nombre de joueurs">
            <select
              value={settings.numberOfPlayers}
              onChange={(e) => updateSetting("numberOfPlayers", Number(e.target.value))}
              className={`w-24 ${inputClass}`}
            >
              {[2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nombre de cartes">
            <input
              type="number"
              min="1"
              value={settings.deckSize}
              onChange={(e) => updateSetting("deckSize", Number(e.target.value))}
              className={`w-24 ${inputClass}`}
            />
          </Field>
        </div>
      </main>
    </div>
  );
}
