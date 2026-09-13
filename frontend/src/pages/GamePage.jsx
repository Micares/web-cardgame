import { useEffect, useRef, useState } from "react";
import {ChevronLeft,ChevronRight,Droplet,Heart,Shield,SkipForward,Skull,Swords,Trophy,} from "lucide-react";
import { connectToGame } from "../api/socket";
import { api } from "../api/client";
import { useAudio } from "../audio/AudioProvider";
import GameScene from "../components/game3d/GameScene";
import ParallaxBackground from "../components/ParallaxBackground";
import Drawer from "../components/Drawer";
import PhaseTimer from "../components/PhaseTimer";
import ProfileModal from "../components/ProfileModal";
import { CardZoomModal, CardListModal } from "../components/CardModals";
import Card2D from "../components/Card2D";
import { buildSeats } from "../components/game3d/layout";
import { cardTargetPool, isValidTarget } from "../components/game3d/targeting";

const PHASE_LABELS = {
  main: "Phase principale",
  combat: "Combat",
  main2: "2e phase principale",
  end: "Fin de tour",
};

function StatBar({ value, max, gradient, side }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="relative h-3 w-24 overflow-hidden rounded-full border border-black/50 bg-neutral-950/70">
      <div
        className="absolute inset-y-0 rounded-full transition-[width] duration-300"
        style={{ width: `${pct * 100}%`, backgroundImage: gradient, [side === "left" ? "right" : "left"]: 0 }}
      />
      <span className="absolute inset-0 flex items-center justify-center text-[0.62rem] font-bold text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">
        {value}
      </span>
    </div>
  );
}

// Tall vertical gauge - used for the local player's life / mana, side by
// side (in a shared positioned wrapper) so nothing sits over the middle of
// their hand fan. Fills bottom-up. An icon above the bar identifies it at a
// glance.
function EdgeGauge({ value, max, gradient, icon: Icon, iconColor }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="flex flex-col items-center gap-1">
      {Icon && (
        <Icon
          className="h-4 w-4 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
          style={{ color: iconColor }}
        />
      )}
      <div className="relative h-40 w-5 overflow-hidden rounded-full border border-black/50 bg-neutral-950/70">
        <div
          className="absolute inset-x-0 bottom-0 rounded-full transition-[height] duration-300"
          style={{ height: `${pct * 100}%`, backgroundImage: gradient }}
        />
      </div>
      <span className="text-xs font-bold text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">
        {value}
      </span>
    </div>
  );
}

function PlayerPlate({
  name,
  life,
  maxLife,
  mana,
  maxMana,
  isTurnPlayer,
  eliminated,
  avatarUrl,
  targetable,
  onTarget,
  onOpenProfile,
  style,
}) {
  return (
    <div className="pointer-events-none absolute z-20 flex -translate-x-1/2 flex-col items-center gap-1" style={style}>
      <div className="flex items-center gap-1.5">
        <StatBar
          value={life}
          max={maxLife}
          gradient="linear-gradient(90deg,#b91c1c,#f87171)"
          side="left"
        />
        <button
          type="button"
          onClick={onOpenProfile}
          title="Voir le profil"
          className={`pointer-events-auto relative flex h-14 w-14 flex-shrink-0 appearance-none items-center justify-center overflow-hidden rounded-full border-2 bg-gradient-to-br from-indigo-500 to-indigo-700 transition hover:brightness-110 ${
            eliminated
              ? "border-white/20 grayscale"
              : isTurnPlayer
                ? "border-amber-300 shadow-[0_0_14px_rgba(252,211,77,0.65)]"
                : "border-white/40"
          }`}
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt={name ?? "Joueur"} className="h-full w-full object-cover" />
          ) : (
            <span className="text-lg font-bold text-white">{name?.[0]?.toUpperCase() ?? "?"}</span>
          )}
          {eliminated && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-2xl">
              💀
            </span>
          )}
        </button>
        <StatBar
          value={mana}
          max={maxMana}
          gradient="linear-gradient(90deg,#4ade80,#16a34a)"
          side="right"
        />
      </div>
      <span className="max-w-[150px] truncate rounded bg-neutral-950/60 px-1.5 text-[0.65rem] font-semibold text-white/80 backdrop-blur-sm">
        {name ?? "Joueur"}
      </span>
      {targetable && (
        <button
          type="button"
          onClick={onTarget}
          className="pointer-events-auto flex appearance-none items-center gap-1.5 rounded-lg border border-red-400/60 bg-red-500/25 px-3 py-1 text-xs font-semibold text-red-100 backdrop-blur-md transition hover:bg-red-500/40 hover:text-white"
        >
          <Swords className="h-3.5 w-3.5" />
          Attaquer
        </button>
      )}
    </div>
  );
}

export default function GamePage({ token, user, gameId, onExit, onLogout, onUpdateUser }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [gameOver, setGameOver] = useState(null);
  const [profileUserId, setProfileUserId] = useState(null);
  // Wall-clock instant the current phase auto-advances, anchored to this
  // client's clock from the seconds-remaining the server sends. null = the
  // phase still has more than the fuse window left (or no timer running).
  const [phaseEndsAt, setPhaseEndsAt] = useState(null);
  const [selectedAttackers, setSelectedAttackers] = useState([]);
  const [stagedBlocker, setStagedBlocker] = useState(null);
  const [blockAssignments, setBlockAssignments] = useState({});
  const [pendingCardPlay, setPendingCardPlay] = useState(null); // { card, pool: "any"|"ally"|"enemy" }
  const [names, setNames] = useState({});
  const [avatars, setAvatars] = useState({}); // user_id -> avatar_url
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [zoomedCard, setZoomedCard] = useState(null);
  const [viewingPile, setViewingPile] = useState(null); // { title, cards }
  // true once the player chose to keep an overflow-drawn card: they must now
  // click a hand card to sacrifice for it.
  const [overflowKeepMode, setOverflowKeepMode] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const socketRef = useRef(null);
  const { playCardSound } = useAudio();
  const heardCardsRef = useRef(null);

  useEffect(() => {
    const socket = connectToGame(gameId, token);
    socketRef.current = socket;

    socket.on("game_state", (payload) => {
      setState(payload);
      setPhaseEndsAt(
        payload.PhaseSecondsRemaining > 0
          ? Date.now() + payload.PhaseSecondsRemaining * 1000
          : null,
      );
    });
    socket.on("error", (_payload, err) => setError(err || "Unknown error"));
    socket.on("game_over", (payload) => {
      setGameOver(payload);
      setPhaseEndsAt(null);
    });

    return () => socket.close();
  }, [gameId, token]);

  useEffect(() => {
    api
      .getPlayers(token, gameId)
      .then((players) => {
        const nameMap = {};
        const avatarMap = {};
        (players || []).forEach((p) => {
          nameMap[p.user_id] = p.username;
          if (p.avatar_url) avatarMap[p.user_id] = p.avatar_url;
        });
        setNames(nameMap);
        setAvatars(avatarMap);
      })
      .catch(() => {});
  }, [token, gameId]);


  useEffect(() => {
    const players = state?.Players;
    if (!players) return;
    const seen = new Set();
    const fresh = [];
    for (const [pid, player] of Object.entries(players)) {
      for (const card of player.Board ?? []) {
        seen.add(card.instance_id);
        if (Number(pid) !== user.id && heardCardsRef.current && !heardCardsRef.current.has(card.instance_id)) {
          fresh.push(card);
        }
      }
    }
    if (heardCardsRef.current) fresh.forEach((card) => playCardSound(card));
    heardCardsRef.current = seen;
  }, [state, user.id, playCardSound]);

  // Once the match ends, fold this player's Elo delta into the local user so
  // the drawer/profile don't show a stale rating. Guarded so the follow-up
  // re-render (with the new user object) doesn't apply it again.
  const eloSyncedRef = useRef(false);
  useEffect(() => {
    if (!gameOver || eloSyncedRef.current) return;
    const delta = gameOver.elo_changes?.[user.id];
    if (typeof delta === "number" && delta !== 0 && typeof user.elo === "number") {
      eloSyncedRef.current = true;
      onUpdateUser?.({ ...user, elo: user.elo + delta });
    }
  }, [gameOver, user, onUpdateUser]);

  // The server only broadcasts a bool (state.PendingAttack) plus flat
  // Pending*/attacker/defender/card-id fields — reshape into the nested
  // object the rest of this component reads.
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
      <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-neutral-950 p-4 text-white">
        <ParallaxBackground opacity={0.5} tint="#c96a6a" parallaxStrength={0.25} />
        <div className="relative z-10 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-white/60">Connexion à la partie {gameId}…</p>
          {error && (
            <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}
        </div>
      </div>
    );
  }

  const me = state.Players[user.id];
  if (!me) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-neutral-950 text-white">
        <p className="text-sm text-white/60">Vous ne participez pas à cette partie.</p>
      </div>
    );
  }

  const turnOrder = (state.TurnOrder ?? Object.keys(state.Players)).map(Number);
  const seats = buildSeats(turnOrder, user.id);
  const aliveOpponentIds = turnOrder.filter(
    (id) => id !== user.id && (state.Players[id]?.Life ?? 0) > 0
  );
  const isMyTurn = state.CurrentPlayer === user.id;
  const overflowCard = me.Overflow?.[0] ?? null;
  if (!overflowCard && overflowKeepMode) setOverflowKeepMode(false);
  const canPlayCards =
    isMyTurn &&
    (state.Phase === "main" || state.Phase === "main2") &&
    !pendingCardPlay &&
    !overflowCard;
  const iAmDefenderPending = pending?.DefenderID === user.id;
  const hasReadyAttacker = (me.Board ?? []).some(
    (c) => c.card_type === "creature" && c.engaged,
  );
  const hasForcedRageAttacker = (me.Board ?? []).some(
    (c) =>
      c.card_type === "creature" &&
      c.engaged &&
      (c.keywords ?? []).some((k) => k.name === "rage"),
  );
  const canDeclareAttack = isMyTurn && state.Phase === "combat" && !pending;
  const mustDeclareBlocks = state.Phase === "combat" && iAmDefenderPending;

  function send(type, payload) {
    setError("");
    socketRef.current.send(type, payload);
  }

  function handleForfeit() {
    send("forfeit");
    onExit();
  }

  function skipCombat() {
    send("change_phase");
    send("change_phase");
  }

  function toggleAttacker(instanceId) {
    setSelectedAttackers((prev) =>
      prev.includes(instanceId) ? prev.filter((id) => id !== instanceId) : [...prev, instanceId]
    );
  }

  function playCard(cardId, targetInstanceId) {
    send("play_card", { card_id: cardId, target_instance_id: targetInstanceId });
  }

  function resolveOverflow(keep, discardCardId) {
    send("resolve_overflow", { keep, discard_card_id: discardCardId ?? 0 });
  }

  // In keep mode, clicking a hand card sacrifices it to keep the drawn card.
  function pickOverflowSacrifice(card) {
    resolveOverflow(true, card.id);
    setOverflowKeepMode(false);
  }

  // Called when a card is dropped on the local player's zone. Cards with a
  // chosen-target effect (target_any/target_ally/target_enemy) don't play
  // immediately - they wait in pendingCardPlay until a target is clicked.
  function handleCardDropped(card) {
    const pool = cardTargetPool(card);
    if (!pool) {
      playCardSound(card);
      playCard(card.id);
      return;
    }
    setPendingCardPlay({ card, pool });
  }

  function cancelCardTarget() {
    setPendingCardPlay(null);
  }

  function declareAttack(defenderId) {
    send("declare_attack", {
      defender_id: Number(defenderId),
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

  // Clicking one of the pending attacker's creatures pairs it with the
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

  function onToggleBoardCard(playerId, instanceId) {
    if (pendingCardPlay) {
      if (isValidTarget(pendingCardPlay.pool, playerId, user.id)) {
        playCardSound(pendingCardPlay.card);
        playCard(pendingCardPlay.card.id, instanceId);
        setPendingCardPlay(null);
      }
      return;
    }
    if (playerId === user.id) {
      const card = me.Board?.find((c) => c.instance_id === instanceId);
      if (!card?.engaged) return;
      if (canDeclareAttack) toggleAttacker(instanceId);
      else if (mustDeclareBlocks) toggleMyBlockerCandidate(instanceId);
    } else if (
      mustDeclareBlocks &&
      playerId === pending.AttackerID &&
      pending.AttackerCardIDs.includes(instanceId)
    ) {
      assignBlockerToAttacker(instanceId);
    }
  }

  // Per-player interaction maps consumed by the 3D scene.
  const boardSelectable = {};
  const boardSelectedIds = {};
  const boardSelectableIds = {};
  const boardAdvancingIds = {};
  if (pendingCardPlay) {
    for (const id of turnOrder) {
      if (isValidTarget(pendingCardPlay.pool, id, user.id)) {
        boardSelectable[id] = true;
      }
    }
  }
  if (canDeclareAttack) {
    boardSelectable[user.id] = true;
    boardSelectedIds[user.id] = selectedAttackers;
    boardAdvancingIds[user.id] = selectedAttackers;
  }
  if (pending) {
    boardAdvancingIds[pending.AttackerID] = pending.AttackerCardIDs;
    if (!(mustDeclareBlocks && stagedBlocker == null)) {
      boardSelectedIds[pending.AttackerID] = pending.AttackerCardIDs;
    }
  }
  if (mustDeclareBlocks) {
    boardSelectable[user.id] = true;
    boardSelectable[pending.AttackerID] = true;
    boardSelectableIds[pending.AttackerID] = pending.AttackerCardIDs;
    boardSelectedIds[user.id] = stagedBlocker != null ? [stagedBlocker] : [];
    boardAdvancingIds[user.id] = stagedBlocker != null ? [stagedBlocker] : [];
  }

  // With several living opponents the attacker picks the defender by clicking
  // them; with exactly one, the button below auto-targets.
  const targetablePlayerIds =
    canDeclareAttack && selectedAttackers.length > 0 && aliveOpponentIds.length > 1
      ? aliveOpponentIds
      : [];

  const sceneNames = { [user.id]: user.username, ...names };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-neutral-950 text-white">
      <div className="absolute inset-0">
        <GameScene
          state={state}
          meId={user.id}
          canPlayCards={canPlayCards}
          onPlayCard={handleCardDropped}
          boardSelectable={boardSelectable}
          boardSelectedIds={boardSelectedIds}
          boardSelectableIds={boardSelectableIds}
          boardAdvancingIds={boardAdvancingIds}
          onToggleBoardCard={onToggleBoardCard}
          targetablePlayerIds={targetablePlayerIds}
          onTargetPlayer={declareAttack}
          blockAssignments={blockAssignments}
          pickingTarget={!!pendingCardPlay}
          onCardClick={setZoomedCard}
          onHandCardClick={overflowCard && overflowKeepMode ? pickOverflowSacrifice : undefined}
          handGlow={overflowCard && overflowKeepMode ? "#f87171" : null}
          onViewPile={setViewingPile}
        />
      </div>

      <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-lg bg-neutral-950/45 px-2.5 py-1 text-xs text-white/55 backdrop-blur-sm">
        Tour {state.TurnNumber} · {PHASE_LABELS[state.Phase] ?? state.Phase} ·{" "}
        <span className={isMyTurn ? "font-semibold text-indigo-300" : ""}>
          {isMyTurn ? "à vous" : (sceneNames[state.CurrentPlayer] ?? "adversaire")}
        </span>
      </div>

      {phaseEndsAt && <PhaseTimer endsAt={phaseEndsAt} />}

      <button
        type="button"
        aria-label="Ouvrir le menu"
        onClick={() => setDrawerOpen(true)}
        className="absolute right-0 top-1/2 z-20 flex -translate-y-1/2 items-center rounded-l-lg border border-r-0 border-white/10 bg-neutral-950/40 py-5 pl-1.5 pr-1 text-white/35 backdrop-blur-sm transition hover:bg-neutral-900/80 hover:text-white"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {seats
        .filter((seat) => !seat.isMe && state.Players[seat.id])
        .map((seat) => {
          const player = state.Players[seat.id];
          return (
            <PlayerPlate
              key={seat.id}
              name={sceneNames[seat.id]}
              life={player.Life}
              maxLife={state.Rules?.StartingLife || 20}
              mana={player.Mana}
              maxMana={state.Rules?.MaxMana || 10}
              isTurnPlayer={state.CurrentPlayer === seat.id}
              eliminated={(player.Life ?? 0) <= 0}
              avatarUrl={avatars[seat.id]}
              targetable={targetablePlayerIds.includes(seat.id)}
              onTarget={() => declareAttack(seat.id)}
              onOpenProfile={() => setProfileUserId(seat.id)}
              style={{ left: `${(seat.zone.x + seat.zone.w / 2) * 100}%`, top: 10 }}
            />
          );
        })}

      <div className="pointer-events-none absolute bottom-[72px] left-[10px] z-20 flex items-end gap-3">
        <EdgeGauge
          value={me.Life}
          max={state.Rules?.StartingLife || 20}
          gradient="linear-gradient(180deg,#f87171,#b91c1c)"
          icon={Heart}
          iconColor="#f87171"
        />
        <EdgeGauge
          value={me.Mana}
          max={state.Rules?.MaxMana || 10}
          gradient="linear-gradient(180deg,#4ade80,#16a34a)"
          icon={Droplet}
          iconColor="#4ade80"
        />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-28 z-20 flex flex-col items-center gap-2 px-4">
        {error && (
          <p className="pointer-events-auto rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300 backdrop-blur-md">
            {error}
          </p>
        )}
        {pending && (
          <p className="flex items-center gap-2 rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-2 text-center text-sm text-indigo-200 backdrop-blur-md">
            <Swords className="h-4 w-4 flex-shrink-0" />
            {iAmDefenderPending
              ? stagedBlocker != null
                ? "Cliquez maintenant sur l'attaquant que cette créature doit bloquer."
                : Object.keys(blockAssignments).length > 0
                  ? "Choisissez vos autres défenseurs, puis validez."
                  : "On vous attaque : cliquez sur une de vos créatures pour la désigner comme défenseur."
              : pending.AttackerID === user.id
                ? "En attente de la défense adverse…"
                : `${sceneNames[pending.AttackerID] ?? "Un joueur"} attaque ${
                    sceneNames[pending.DefenderID] ?? "un joueur"
                  }…`}
          </p>
        )}
        {canPlayCards && (
          <p className="rounded-lg bg-neutral-950/40 px-3 py-1.5 text-xs text-white/50 backdrop-blur-sm">
            Glissez une carte de votre main où vous voulez sur votre tapis.
          </p>
        )}
        {pendingCardPlay && (
          <p className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-center text-sm text-amber-200 backdrop-blur-md">
            Choisissez la cible pour « {pendingCardPlay.card.name} »
            <button
              type="button"
              onClick={cancelCardTarget}
              className="appearance-none rounded-md border border-amber-300/40 px-2 py-0.5 text-xs font-medium text-amber-100 transition hover:bg-amber-400/20"
            >
              Annuler
            </button>
          </p>
        )}
        {targetablePlayerIds.length > 0 && (
          <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-200 backdrop-blur-sm">
            Cliquez sur l'adversaire à attaquer.
          </p>
        )}
      </div>

      <div className="absolute bottom-6 right-6 z-20 flex flex-col items-end gap-2">
        {canDeclareAttack && aliveOpponentIds.length === 1 && (
          <button
            type="button"
            onClick={() => declareAttack(aliveOpponentIds[0])}
            disabled={selectedAttackers.length === 0}
            className="flex appearance-none items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Swords className="h-4 w-4" />
            Déclarer l'attaque
          </button>
        )}
        {mustDeclareBlocks && (
          <button
            type="button"
            onClick={confirmBlocks}
            disabled={stagedBlocker != null}
            title={
              stagedBlocker != null
                ? "Choisissez d'abord l'attaquant que ce défenseur doit bloquer"
                : undefined
            }
            className="flex appearance-none items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Shield className="h-4 w-4" />
            Confirmer les défenses
          </button>
        )}
        {isMyTurn && state.Phase === "main" && (
          <>
            <button
              type="button"
              onClick={() => send("change_phase")}
              disabled={!!pendingCardPlay || !!overflowCard || !hasReadyAttacker}
              title={hasReadyAttacker ? undefined : "Aucune créature ne peut attaquer"}
              className="flex appearance-none items-center gap-1.5 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Swords className="h-4 w-4" />
              Attaquer
            </button>
            <button
              type="button"
              onClick={skipCombat}
              disabled={!!pendingCardPlay || !!overflowCard || hasForcedRageAttacker}
              title={
                hasForcedRageAttacker
                  ? "Une créature avec rage doit attaquer ce tour-ci"
                  : undefined
              }
              className="flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-neutral-950/60 px-4 py-2 text-sm font-medium text-white/80 backdrop-blur-md transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
              Ne pas attaquer
            </button>
          </>
        )}
        {isMyTurn && state.Phase === "combat" && !pending && (
          <button
            type="button"
            onClick={() => send("change_phase")}
            disabled={!!pendingCardPlay || !!overflowCard || hasForcedRageAttacker}
            title={
              hasForcedRageAttacker
                ? "Une créature avec rage doit attaquer ce tour-ci"
                : undefined
            }
            className="flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-neutral-950/60 px-4 py-2 text-sm font-medium text-white/80 backdrop-blur-md transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <SkipForward className="h-4 w-4" />
            Annuler l'attaque
          </button>
        )}
        {isMyTurn && state.Phase === "main2" && (
          <button
            type="button"
            onClick={() => send("end_turn")}
            disabled={!!pending || !!pendingCardPlay || !!overflowCard || hasForcedRageAttacker}
            className="flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-neutral-950/60 px-4 py-2 text-sm font-medium text-white/80 backdrop-blur-md transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <SkipForward className="h-4 w-4" />
            Finir le tour
          </button>
        )}
      </div>

      {showLeaveConfirm && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setShowLeaveConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-red-400/30 bg-neutral-900 p-6 text-center shadow-2xl shadow-black/60"
          >
            <h3 className="text-base font-semibold text-white">Quitter la partie ?</h3>
            <p className="text-sm text-white/60">
              {aliveOpponentIds.length === 1
                ? "Vous abandonnez la partie : votre adversaire gagnera par forfait."
                : "Vous abandonnez la partie."}
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="appearance-none rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white/80 transition hover:border-white/30"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleForfeit}
                className="appearance-none rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-400"
              >
                Quitter la partie
              </button>
            </div>
          </div>
        </div>
      )}

      {gameOver &&
        (() => {
          const won = gameOver.winner_id === user.id;
          const eloDelta = gameOver.elo_changes?.[user.id];
          const hasDelta = typeof eloDelta === "number" && eloDelta !== 0;
          return (
            <div
              className={`absolute inset-0 z-30 flex items-center justify-center backdrop-blur-sm ${
                won ? "bg-neutral-950/70" : "bg-red-950/85"
              }`}
            >
              <div
                className={`flex flex-col items-center gap-3 rounded-2xl border-2 px-10 py-8 text-center ${
                  won ? "border-amber-400/40 bg-amber-950/30" : "border-red-500/40 bg-red-950/60"
                }`}
              >
                {won ? (
                  <Trophy className="h-10 w-10 text-amber-300" />
                ) : (
                  <Skull className="h-10 w-10 text-red-300" />
                )}
                <h2 className="text-2xl font-bold text-white">
                  {won ? "Victoire !" : "Défaite"}
                </h2>
                {!won && (
                  <p className="text-sm text-white/55">
                    {sceneNames[gameOver.winner_id] ?? "Un adversaire"} l'emporte.
                  </p>
                )}
                {hasDelta && (
                  <p
                    className={`text-lg font-bold tabular-nums ${
                      eloDelta > 0 ? "text-emerald-400" : "text-red-300"
                    }`}
                  >
                    {eloDelta > 0 ? `+${eloDelta}` : eloDelta} ELO
                  </p>
                )}
                <button
                  type="button"
                  onClick={onExit}
                  className="mt-2 appearance-none rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
                >
                  Retour à l'accueil
                </button>
              </div>
            </div>
          );
        })()}

      {viewingPile && (
        <CardListModal
          title={viewingPile.title}
          cards={viewingPile.cards}
          onClose={() => setViewingPile(null)}
          onCardClick={setZoomedCard}
        />
      )}
      {zoomedCard && <CardZoomModal card={zoomedCard} onClose={() => setZoomedCard(null)} />}

      {overflowCard && (
        <div className="pointer-events-none absolute inset-x-0 bottom-64 z-30 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => (overflowKeepMode ? setOverflowKeepMode(false) : setOverflowKeepMode(true))}
            className={`pointer-events-auto appearance-none rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition ${
              overflowKeepMode
                ? "bg-neutral-700/90 hover:bg-neutral-600"
                : "bg-emerald-600/90 hover:bg-emerald-500"
            }`}
          >
            {overflowKeepMode ? "Annuler" : "Garder"}
          </button>

          <div className="flex flex-col items-center gap-1">
            <Card2D
              card={overflowCard}
              onClick={() => setZoomedCard(overflowCard)}
              className="pointer-events-auto cursor-zoom-in shadow-2xl ring-2 ring-amber-400/70 transition hover:ring-amber-300"
            />
            {overflowKeepMode && (
              <span className="rounded bg-neutral-950/75 px-2 py-0.5 text-[0.7rem] font-medium text-red-200">
                Cliquez une carte à sacrifier
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => resolveOverflow(false)}
            disabled={overflowKeepMode}
            className="pointer-events-auto appearance-none rounded-lg bg-red-600/90 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-red-500 disabled:opacity-40"
          >
            Défausser
          </button>
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        token={token}
        onLogout={onLogout}
        onUpdateUser={onUpdateUser}
        onLeaveGame={() => {
          setDrawerOpen(false);
          setShowLeaveConfirm(true);
        }}
      />

      {profileUserId && (
        <ProfileModal
          token={token}
          userId={profileUserId}
          currentUserId={user.id}
          onClose={() => setProfileUserId(null)}
        />
      )}
    </div>
  );
}
