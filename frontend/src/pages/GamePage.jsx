import { useEffect, useRef, useState } from "react";
import { connectToGame } from "../api/socket";
import { api } from "../api/client";
import Board from "../components/Board";

// MVP scope: a 2-player match. The opponent is simply "whichever other player
// key shows up in state.Players" — free-for-all turn order isn't handled here.
//
// Combat is a two-step handshake: the attacker declares attackers
// (declare_attack), which parks the attack in state.PendingAttack instead of
// resolving damage immediately; the defender then assigns blockers per
// attacker (declare_block) before the server resolves everything at once.
// The "start" phase no longer exists client-side — the server auto-drafts
// mana/draw and lands directly in "main" — so only main/combat/end are ever
// shown, and only main/combat/end are ever manually validated.
export default function GamePage({ token, user, gameId, onExit }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [gameOver, setGameOver] = useState(null);
  const [selectedAttackers, setSelectedAttackers] = useState([]);
  const [stagedBlocker, setStagedBlocker] = useState(null);
  const [blockAssignments, setBlockAssignments] = useState({}); // attackerInstanceId -> blockerInstanceId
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

  // The server only broadcasts a bool (state.PendingAttack) plus flat
  // Pending*/attacker/defender/card-id fields — reshape into the nested
  // object the rest of this component reads, so it doesn't matter here.
  const pending = state?.PendingAttack
    ? {
        AttackerID: state.PendingAttackerID,
        DefenderID: state.PendingDefenderID,
        AttackerCardIDs: state.PendingAttackerCardIDs ?? [],
      }
    : null;
  // Local block-staging state only makes sense for one specific pending
  // attack — reset it whenever that identity changes (resolved, or a new
  // attack declared), without resetting on every unrelated state broadcast.
  const pendingKey = pending ? `${pending.AttackerID}:${pending.AttackerCardIDs.join(",")}` : null;
  const [resolvedPendingKey, setResolvedPendingKey] = useState(pendingKey);
  if (pendingKey !== resolvedPendingKey) {
    setResolvedPendingKey(pendingKey);
    setBlockAssignments({});
    setStagedBlocker(null);
  }

  if (!state) {
    return (
      <div className="page-shell game-page">
        <p>Connecting to game {gameId}…</p>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  const me = state.Players[user.id];
  const opponentId = Object.keys(state.Players).find((id) => Number(id) !== user.id);
  const opponent = opponentId ? state.Players[opponentId] : null;
  const isMyTurn = state.CurrentPlayer === user.id;
  const canPlayCards = isMyTurn && (state.Phase === "main" || state.Phase === "main2");
  const iAmAttackerPending = pending?.AttackerID === user.id;
  const iAmDefenderPending = pending?.DefenderID === user.id;
  const canDeclareAttack = isMyTurn && state.Phase === "combat" && !pending;
  const mustDeclareBlocks = state.Phase === "combat" && iAmDefenderPending;

  function send(type, payload) {
    setError("");
    socketRef.current.send(type, payload);
  }

  function toggleAttacker(instanceId) {
    setSelectedAttackers((prev) =>
      prev.includes(instanceId) ? prev.filter((id) => id !== instanceId) : [...prev, instanceId]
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

  // Clicking one of MY creatures while defending either stages it as "the
  // blocker I'm about to assign", or — if it's already assigned to some
  // attacker — un-assigns it.
  function toggleMyBlockerCandidate(instanceId) {
    const assignedToAttacker = Object.keys(blockAssignments).find(
      (attackerId) => blockAssignments[attackerId] === instanceId
    );
    if (assignedToAttacker != null) {
      setBlockAssignments((prev) => {
        const next = { ...prev };
        delete next[assignedToAttacker];
        return next;
      });
      return;
    }
    setStagedBlocker((prev) => (prev === instanceId ? null : instanceId));
  }

  // Clicking one of the opponent's attacking creatures pairs it with the
  // currently staged blocker; clicking an already-assigned attacker with
  // nothing staged clears that assignment instead.
  function assignBlockerToAttacker(attackerInstanceId) {
    if (stagedBlocker == null) {
      if (blockAssignments[attackerInstanceId] != null) {
        setBlockAssignments((prev) => {
          const next = { ...prev };
          delete next[attackerInstanceId];
          return next;
        });
      }
      return;
    }
    setBlockAssignments((prev) => ({ ...prev, [attackerInstanceId]: stagedBlocker }));
    setStagedBlocker(null);
  }

  function confirmBlocks() {
    const blocks = Object.entries(blockAssignments).map(([attackerCardId, blockerCardId]) => ({
      attacker_card_id: Number(attackerCardId),
      blocker_card_id: blockerCardId,
    }));
    send("declare_block", { blocks });
  }

  function cardName(player, instanceId) {
    return player?.Board?.find((c) => c.instance_id === instanceId)?.name ?? "?";
  }

  // Badges surface the in-progress pairing on both boards while defending:
  // the attacker shows which of my creatures would block it, mine shows
  // which attacker it's assigned to.
  const opponentBadges = {};
  const myBadges = {};
  if (mustDeclareBlocks) {
    for (const [attackerId, blockerId] of Object.entries(blockAssignments)) {
      opponentBadges[attackerId] = `⚔ ${cardName(me, blockerId)}`;
      myBadges[blockerId] = `→ ${cardName(opponent, Number(attackerId))}`;
    }
  }

  return (
    <div className="page-shell game-page">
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

      {pending && (
        <p className="combat-status">
          {iAmDefenderPending
            ? "L'adversaire attaque, choisissez vos défenseurs, puis validez."
            : "En attente de la défense adverse…"}
        </p>
      )}

      <div className="game-table">
        {opponent && (
          <Board
            player={opponent}
            name={names[opponentId] ?? "Adversaire"}
            isOpponent
            isTurnPlayer={!isMyTurn}
            battlefieldSelectable={mustDeclareBlocks}
            selectedIds={pending ? pending.AttackerCardIDs : []}
            onToggleCard={assignBlockerToAttacker}
            badges={opponentBadges}
          />
        )}

        <Board
          player={me}
          name={names[user.id] ?? user.username}
          isTurnPlayer={isMyTurn}
          canPlayCards={canPlayCards}
          onPlayCard={playCard}
          battlefieldSelectable={canDeclareAttack || mustDeclareBlocks}
          selectedIds={
            canDeclareAttack
              ? selectedAttackers
              : mustDeclareBlocks
                ? stagedBlocker != null
                  ? [stagedBlocker]
                  : []
                : iAmAttackerPending
                  ? pending.AttackerCardIDs
                  : []
          }
          onToggleCard={
            canDeclareAttack ? toggleAttacker : mustDeclareBlocks ? toggleMyBlockerCandidate : undefined
          }
          badges={myBadges}
        />
      </div>

      <section className="game-actions">
        {canDeclareAttack && (
          <button type="button" onClick={declareAttack} disabled={selectedAttackers.length === 0}>
            Déclarer l'attaque
          </button>
        )}
        {mustDeclareBlocks && (
          <button type="button" onClick={confirmBlocks}>
            Confirmer les défenses
          </button>
        )}
        {isMyTurn && state.Phase !== "end" && (
          <button type="button" onClick={() => send("change_phase")} disabled={!!pending}>
            Phase suivante ({state.Phase})
          </button>
        )}
        {isMyTurn && (
          <button type="button" onClick={() => send("end_turn")} disabled={!!pending}>
            Finir le tour
          </button>
        )}
      </section>
    </div>
  );
}
