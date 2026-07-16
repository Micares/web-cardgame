import { useEffect, useRef, useState } from "react";
import { connectToGame } from "../api/socket";

// MVP scope: a 2-player match. The opponent is simply "whichever other player
// key shows up in state.Players" — free-for-all turn order isn't handled here.
export default function GamePage({ token, user, gameId, onExit }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [gameOver, setGameOver] = useState(null);
  const [selectedAttackers, setSelectedAttackers] = useState([]);
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = connectToGame(gameId, token);
    socketRef.current = socket;

    socket.on("game_state", (payload) => setState(payload));
    socket.on("error", (_payload, err) => setError(err || "Unknown error"));
    socket.on("game_over", (payload) => setGameOver(payload));

    return () => socket.close();
  }, [gameId, token]);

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

  function send(type, payload) {
    setError("");
    socketRef.current.send(type, payload);
  }

  function toggleAttacker(cardId) {
    setSelectedAttackers((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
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
      <button type="button" onClick={onExit}>
        ← Back to lobby
      </button>
      {error && <p className="error">{error}</p>}

      {gameOver && (
        <div className="game-over-overlay">
          <h2>{gameOver.winner_id === user.id ? "You win!" : "You lose."}</h2>
        </div>
      )}

      <p>
        Turn {state.TurnNumber} — Phase: {state.Phase} — {isMyTurn ? "Your turn" : "Opponent's turn"}
      </p>

      {opponent && (
        <section>
          <h3>Opponent (life: {opponent.Life}, mana: {opponent.Mana})</h3>
          <div className="board">
            {opponent.Board?.map((card) => (
              <div key={card.id} className="card">
                {card.name} ({card.attack}/{card.defense})
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3>You (life: {me.Life}, mana: {me.Mana})</h3>
        <h4>Board {isMyTurn && state.Phase === "combat" && "(select attackers)"}</h4>
        <div className="board">
          {me.Board?.map((card) => (
            <label key={card.id} className="card">
              {isMyTurn && state.Phase === "combat" && (
                <input
                  type="checkbox"
                  checked={selectedAttackers.includes(card.id)}
                  onChange={() => toggleAttacker(card.id)}
                />
              )}
              {card.name} ({card.attack}/{card.defense})
            </label>
          ))}
        </div>

        <h4>Hand</h4>
        <div className="hand">
          {me.Hand?.map((card) => (
            <button
              key={card.id}
              type="button"
              disabled={!isMyTurn || state.Phase !== "main"}
              onClick={() => send("play_card", { card_id: card.id })}
            >
              {card.name} (mana {card.mana_cost}, {card.attack}/{card.defense})
            </button>
          ))}
        </div>
      </section>

      <section className="actions">
        {isMyTurn && state.Phase === "combat" && (
          <button type="button" onClick={declareAttack} disabled={selectedAttackers.length === 0}>
            Declare attack
          </button>
        )}
        {isMyTurn && state.Phase !== "end" && (
          <button type="button" onClick={() => send("change_phase")}>
            Advance phase ({state.Phase} →)
          </button>
        )}
        {isMyTurn && (
          <button type="button" onClick={() => send("end_turn")}>
            End turn
          </button>
        )}
      </section>
    </div>
  );
}
