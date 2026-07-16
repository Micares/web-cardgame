import { useEffect, useRef, useState } from "react";
import { connectToGame } from "../api/socket";
import { api } from "../api/client";
import Board from "../components/Board";

// MVP scope: a 2-player match. The opponent is simply "whichever other player
// key shows up in state.Players" — free-for-all turn order isn't handled here.
export default function GamePage({ token, user, gameId, onExit }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [gameOver, setGameOver] = useState(null);
  const [selectedAttackers, setSelectedAttackers] = useState([]);
  const [names, setNames] = useState({});
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = connectToGame(gameId, token);
    socketRef.current = socket;

    socket.on("game_state", (payload) => setState(payload));
    socket.on("error", (_payload, err) => setError(err || "Unknown error"));
    socket.on("game_over", (payload) => setGameOver(payload));

    return () => socket.close();
  }, [gameId, token]);

  useEffect(() => {
    api
      .getPlayers(token, gameId)
      .then((players) => {
        const map = {};
        (players || []).forEach((p) => {
          map[p.user_id] = p.username;
        });
        setNames(map);
      })
      .catch(() => {});
  }, [token, gameId]);

  if (!state) {
    return (
      <div className="game-page">
        <p>Connecting to game {gameId}…</p>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  const me = state.Players[user.id];
  const opponentId = Object.keys(state.Players).find((id) => Number(id) !== user.id);
  const opponent = opponentId ? state.Players[opponentId] : null;
  const isMyTurn = state.CurrentPlayer === user.id;
  const canPlayCards = isMyTurn && state.Phase === "main";
  const combatSelectable = isMyTurn && state.Phase === "combat";

  function send(type, payload) {
    setError("");
    socketRef.current.send(type, payload);
  }

  function toggleAttacker(cardId) {
    setSelectedAttackers((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  }

  function playCard(cardId) {
    send("play_card", { card_id: cardId });
  }

  function declareAttack() {
    send("declare_attack", {
      defender_id: Number(opponentId),
      attacker_card_ids: selectedAttackers,
    });
    setSelectedAttackers([]);
  }

  return (
    <div className="game-page">
      <header className="game-page-header">
        <button type="button" onClick={onExit}>
          ← Retour
        </button>
        <p className="game-page-status">
          Tour {state.TurnNumber} — {state.Phase} — {isMyTurn ? "À vous de jouer" : "Tour de l'adversaire"}
        </p>
      </header>

      {error && <p className="error">{error}</p>}

      {gameOver && (
        <div className="game-over-overlay">
          <h2>{gameOver.winner_id === user.id ? "Victoire !" : "Défaite."}</h2>
        </div>
      )}

      <div className="game-table">
        {opponent && (
          <Board
            player={opponent}
            name={names[opponentId] ?? "Adversaire"}
            isOpponent
            isTurnPlayer={!isMyTurn}
          />
        )}

        <Board
          player={me}
          name={names[user.id] ?? user.username}
          isTurnPlayer={isMyTurn}
          canPlayCards={canPlayCards}
          combatSelectable={combatSelectable}
          selectedAttackers={selectedAttackers}
          onToggleAttacker={toggleAttacker}
          onPlayCard={playCard}
        />
      </div>

      <section className="game-actions">
        {isMyTurn && state.Phase === "combat" && (
          <button type="button" onClick={declareAttack} disabled={selectedAttackers.length === 0}>
            Déclarer l'attaque
          </button>
        )}
        {isMyTurn && state.Phase !== "end" && (
          <button type="button" onClick={() => send("change_phase")}>
            Phase suivante ({state.Phase} →)
          </button>
        )}
        {isMyTurn && (
          <button type="button" onClick={() => send("end_turn")}>
            Fin du tour
          </button>
        )}
      </section>
    </div>
  );
}
