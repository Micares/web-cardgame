import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";

const POLL_INTERVAL_MS = 2000;
const GAME_MODES = ["Standard", "Rapide", "Draft"];

export default function RoomPage({ token, user, joinGameId, onStart, onExit }) {
  const [gameId, setGameId] = useState(null);
  const [game, setGame] = useState(null);
  const [players, setPlayers] = useState([]);
  const [myDecks, setMyDecks] = useState([]);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const initRef = useRef(false);

  const [settings, setSettings] = useState({
    life: 20,
    mode: GAME_MODES[0],
    startingMana: 0,
    maxMana: 10,
    manaPerTurn: 1,
    numberOfPlayers: 2,
  });

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    (async () => {
      try {
        if (joinGameId) {
          await api.joinGame(token, joinGameId);
          setGameId(Number(joinGameId));
        } else {
          const newGame = await api.createGame(token, 2);
          await api.joinGame(token, newGame.id);
          setGameId(newGame.id);
        }
      } catch (err) {
        setError(err.message);
      }
    })();

    api
      .listDecks(token)
      .then((data) => setMyDecks(data || []))
      .catch((err) => setError(err.message));
  }, [token, joinGameId]);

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
      await api.updateGameStatus(token, gameId, "ongoing");
      onStart(gameId);
    } catch (err) {
      setError(err.message);
      setStarting(false);
    }
  }

  function updateSetting(key, value) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  if (!gameId || !game) {
    return (
      <div className="page-shell room-page">
        <button type="button" onClick={onExit}>
          ← Retour
        </button>
        <p>{joinGameId ? "Connexion à la salle…" : "Création de la salle…"}</p>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  const slots = Array.from({ length: game.number_of_players }, (_, i) =>
    players.find((p) => p.position === i + 1)
  );
  const roomFull = players.length === game.number_of_players;
  const everyoneReady = roomFull && players.every((p) => p.deck_id != null);

  return (
    <div className="page-shell room-page">
      <header className="room-header">
        <button type="button" onClick={onExit}>
          ← Retour
        </button>
        <h1>Salle #{gameId}</h1>
      </header>

      {error && <p className="error">{error}</p>}

      <section className="room-players">
        {slots.map((player, i) => (
          <div key={i} className="player-slot">
            {player ? (
              <>
                <div className="player-avatar">{player.username[0]?.toUpperCase()}</div>
                <p className="player-name">{player.username}</p>
                <p className={player.deck_id != null ? "player-ready" : "player-waiting"}>
                  {player.deck_id != null ? "Deck sélectionné ✓" : "Choix du deck en cours…"}
                </p>
                {player.user_id === user.id && player.deck_id == null && (
                  <select
                    defaultValue=""
                    onChange={(e) => e.target.value && handleSelectDeck(e.target.value)}
                  >
                    <option value="" disabled>
                      Choisir un deck
                    </option>
                    {myDecks.map((deck) => (
                      <option key={deck.id} value={deck.id}>
                        {deck.name}
                      </option>
                    ))}
                  </select>
                )}
              </>
            ) : (
              <p className="player-empty-slot">En attente d'un joueur…</p>
            )}
          </div>
        ))}
      </section>

      <button type="button" className="room-start-button" disabled={!everyoneReady || starting} onClick={handleStart}>
        {everyoneReady ? "Lancer la partie" : "En attente des joueurs et des decks…"}
      </button>

      <section className="room-settings">
        <h3>Personnaliser la partie</h3>
        <table className="settings-table">
          <tbody>
            <tr>
              <td>PV de départ</td>
              <td>
                <input
                  type="number"
                  min="1"
                  value={settings.life}
                  onChange={(e) => updateSetting("life", Number(e.target.value))}
                />
              </td>
            </tr>
            <tr>
              <td>Mode de jeu</td>
              <td>
                <select value={settings.mode} onChange={(e) => updateSetting("mode", e.target.value)}>
                  {GAME_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
            <tr>
              <td>Mana de départ</td>
              <td>
                <input
                  type="number"
                  min="0"
                  value={settings.startingMana}
                  onChange={(e) => updateSetting("startingMana", Number(e.target.value))}
                />
              </td>
            </tr>
            <tr>
              <td>Mana maximum</td>
              <td>
                <input
                  type="number"
                  min="1"
                  value={settings.maxMana}
                  onChange={(e) => updateSetting("maxMana", Number(e.target.value))}
                />
              </td>
            </tr>
            <tr>
              <td>Mana gagné par tour</td>
              <td>
                <input
                  type="number"
                  min="0"
                  value={settings.manaPerTurn}
                  onChange={(e) => updateSetting("manaPerTurn", Number(e.target.value))}
                />
              </td>
            </tr>
            <tr>
              <td>Nombre de joueurs</td>
              <td>
                <select
                  value={settings.numberOfPlayers}
                  onChange={(e) => updateSetting("numberOfPlayers", Number(e.target.value))}
                >
                  {[2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="settings-hint">Ces réglages n'ont pas encore d'effet sur la partie.</p>
      </section>
    </div>
  );
}
