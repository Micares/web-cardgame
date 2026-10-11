import { useEffect, useRef, useState } from "react";
import {ArrowLeft,ChevronLeft,ChevronRight,Droplet,Heart,Shield,SkipForward,Skull,Swords,Trophy,WifiOff,} from "lucide-react";
import { CLOSE_UNAUTHORIZED, connectToGame } from "../../api/socket";
import { api } from "../../api/client";
import { useAudio } from "../../audio/AudioProvider";
import GameScene from "../../components/game/game3d/GameScene";
import ParallaxBackground from "../../components/shared/ParallaxBackground";
import Drawer from "../../components/drawer/Drawer";
import PhaseTimer from "../../components/game/PhaseTimer";
import ProfileModal from "../../components/shared/ProfileModal";
import { CardZoomModal, CardListModal } from "../../components/game/CardModals";
import Card2D from "../../components/shared/Card2D";
import { buildSeats } from "../../components/blueprint/layout";
import { cardTargetPool, isValidTarget } from "../../components/blueprint/targeting";

const PHASE_LABELS = {
  main: "Phase principale",
  combat: "Combat",
  main2: "2e phase principale",
  end: "Fin de tour",
};
const PHASE_ORDER = ["main", "combat", "main2", "end"];

function rejectionMessage(code) {
  return code === CLOSE_UNAUTHORIZED
    ? "Votre session a expiré. Reconnectez-vous."
    : "Cette partie n'existe plus";
}

function BackHomeButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 flex appearance-none items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white/80 transition hover:border-indigo-400 hover:text-white"
    >
      <ArrowLeft className="h-4 w-4" />
      Retour à l'accueil
    </button>
  );
}

function StatBar({ value, max, gradient, icon: Icon, iconColor }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="flex items-center gap-1.5">
      {Icon && <Icon className="h-3 w-3 flex-shrink-0" style={{ color: iconColor }} />}
      <div className="relative h-1.5 w-16 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/5">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${pct * 100}%`, backgroundImage: gradient }}
        />
      </div>
      <span className="w-5 text-right text-[0.7rem] font-bold tabular-nums text-white">{value}</span>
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
    <div className="flex flex-col items-center gap-1.5">
      {Icon && (
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10"
          style={{ color: iconColor, boxShadow: `0 0 14px ${iconColor}55` }}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      )}
      <div className="relative h-36 w-3 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/10">
        <div
          className="absolute inset-x-0 bottom-0 rounded-full transition-[height] duration-500 ease-out"
          style={{ height: `${pct * 100}%`, backgroundImage: gradient, boxShadow: `0 0 12px ${iconColor}88` }}
        />
      </div>
      <span className="text-sm font-bold tabular-nums text-white">{value}</span>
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
    <div className="pointer-events-none absolute z-20 flex -translate-x-1/2 flex-col items-center gap-1.5" style={style}>
      <div
        className={`flex items-center gap-2.5 rounded-2xl border px-2.5 py-1.5 shadow-lg shadow-black/40 backdrop-blur-md transition-colors duration-500 ${
          eliminated
            ? "border-white/5 bg-neutral-950/40"
            : isTurnPlayer
              ? "border-amber-300/40 bg-neutral-950/60 shadow-[0_0_24px_rgba(252,211,77,0.25)]"
              : "border-white/10 bg-neutral-950/55"
        }`}
      >
        <button
          type="button"
          onClick={onOpenProfile}
          title="Voir le profil"
          className={`pointer-events-auto relative flex h-10 w-10 flex-shrink-0 appearance-none items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 ring-2 transition hover:brightness-110 ${
            eliminated
              ? "ring-white/10 grayscale"
              : isTurnPlayer
                ? "ring-amber-300 shadow-[0_0_16px_rgba(252,211,77,0.7)]"
                : "ring-white/20"
          }`}
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt={name ?? "Joueur"} className="h-full w-full object-cover" />
          ) : (
            <span className="text-base font-bold text-white">{name?.[0]?.toUpperCase() ?? "?"}</span>
          )}
          {eliminated && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-xl">
              💀
            </span>
          )}
        </button>
        <div className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="max-w-[120px] truncate text-xs font-semibold text-white">
              {name ?? "Joueur"}
            </span>
            {isTurnPlayer && !eliminated && (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]" />
            )}
          </span>
          <StatBar
            value={life}
            max={maxLife}
            gradient="linear-gradient(90deg,#b91c1c,#f87171)"
            icon={Heart}
            iconColor="#f87171"
          />
          <StatBar
            value={mana}
            max={maxMana}
            gradient="linear-gradient(90deg,#16a34a,#4ade80)"
            icon={Droplet}
            iconColor="#4ade80"
          />
        </div>
      </div>
      {targetable && (
        <button
          type="button"
          onClick={onTarget}
          className="pointer-events-auto flex animate-[hud-in_.3s_ease-out_both] appearance-none items-center gap-1.5 rounded-full border border-red-400/60 bg-red-500/30 px-3.5 py-1.5 text-xs font-semibold text-red-50 shadow-[0_0_18px_rgba(248,113,113,0.45)] backdrop-blur-md transition hover:bg-red-500/50 hover:text-white"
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
  // true while the socket is down and retrying; rejectedCode is set once the
  // server refused the connection for good (room gone, session expired).
  const [disconnected, setDisconnected] = useState(false);
  const [rejectedCode, setRejectedCode] = useState(null);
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
    socket.on("open", () => setDisconnected(false));
    socket.on("close", () => setDisconnected(true));
    socket.on("rejected", (code) => {
      setRejectedCode(code);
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
          {rejectedCode ? (
            <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {rejectionMessage(rejectedCode)}
            </p>
          ) : (
            <>
              <p className="text-sm text-white/60">Connexion à la partie {gameId}…</p>
              {disconnected && (
                <p className="text-xs text-white/40">Le serveur ne répond pas, nouvelle tentative…</p>
              )}
            </>
          )}
          {error && (
            <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}
          <BackHomeButton onClick={onExit} />
        </div>
      </div>
    );
  }

  const me = state.Players[user.id];
  if (!me) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-neutral-950 text-white">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-white/60">Vous ne participez pas à cette partie.</p>
          <BackHomeButton onClick={onExit} />
        </div>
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
  // Guard creatures stay engaged (they can still block) but never attack.
  const canCardAttack = (c) =>
    c.card_type === "creature" && c.engaged && !(c.keywords ?? []).some((k) => k.name === "guard");
  const hasReadyAttacker = (me.Board ?? []).some(canCardAttack);
  const hasForcedRageAttacker = (me.Board ?? []).some(
    (c) => canCardAttack(c) && (c.keywords ?? []).some((k) => k.name === "rage"),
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
      const target = state.Players[playerId]?.Board?.find((c) => c.instance_id === instanceId);
      if (target?.card_type === "creature" && isValidTarget(pendingCardPlay.pool, playerId, user.id)) {
        playCardSound(pendingCardPlay.card);
        playCard(pendingCardPlay.card.id, instanceId);
        setPendingCardPlay(null);
      }
      return;
    }
    if (playerId === user.id) {
      const card = me.Board?.find((c) => c.instance_id === instanceId);
      if (!card?.engaged) return;
      if (canDeclareAttack) {
        if (canCardAttack(card)) toggleAttacker(instanceId);
      } else if (mustDeclareBlocks) toggleMyBlockerCandidate(instanceId);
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
        // Only creatures can be chosen - buildings and equipment aren't targets.
        boardSelectableIds[id] = (state.Players[id]?.Board ?? [])
          .filter((c) => c.card_type === "creature")
          .map((c) => c.instance_id);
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
    <div className="fixed inset-0 overflow-hidden bg-neutral-950 text-white">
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

      {/* soft vignette so the HUD reads over the bright scene edges */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(5,5,8,0.55)_100%)]" />

      <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-3 rounded-2xl border border-white/10 bg-neutral-950/55 px-3 py-2 shadow-lg shadow-black/40 backdrop-blur-md">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 text-xs font-bold tabular-nums text-indigo-200 ring-1 ring-indigo-400/30">
          {state.TurnNumber}
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-white">
            {isMyTurn ? (
              <span className="text-indigo-300">À vous de jouer</span>
            ) : (
              <>Tour de {sceneNames[state.CurrentPlayer] ?? "l'adversaire"}</>
            )}
          </span>
          <span className="flex items-center gap-1.5">
            {PHASE_ORDER.map((phase) => {
              const active = phase === state.Phase;
              return (
                <span
                  key={phase}
                  title={PHASE_LABELS[phase]}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    active ? "w-5 bg-indigo-300 shadow-[0_0_8px_rgba(165,180,252,0.9)]" : "w-1.5 bg-white/20"
                  }`}
                />
              );
            })}
            <span className="ml-1 text-[0.65rem] uppercase tracking-wider text-white/50">
              {PHASE_LABELS[state.Phase] ?? state.Phase}
            </span>
          </span>
        </div>
      </div>

      {phaseEndsAt && <PhaseTimer endsAt={phaseEndsAt} />}

      <button
        type="button"
        aria-label="Ouvrir le menu"
        onClick={() => setDrawerOpen(true)}
        className="absolute right-0 top-1/2 z-20 flex -translate-y-1/2 items-center rounded-l-xl border border-r-0 border-white/10 bg-neutral-950/55 py-6 pl-2 pr-1.5 text-white/40 shadow-lg shadow-black/40 backdrop-blur-md transition hover:border-indigo-400/50 hover:bg-neutral-900/80 hover:text-white"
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
              style={{ left: `${(seat.zone.x + seat.zone.w / 2) * 100}%`, top: 2 }}
            />
          );
        })}

      <div className="pointer-events-none absolute bottom-[72px] left-[10px] z-20 flex items-end gap-3 rounded-2xl border border-white/10 bg-neutral-950/55 px-3 py-3 shadow-lg shadow-black/40 backdrop-blur-md">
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
        {disconnected && !rejectedCode && !gameOver && (
          <p className="flex animate-[hud-in_.3s_ease-out_both] items-center gap-2 rounded-xl border border-amber-400/30 border-l-2 border-l-amber-400 bg-neutral-950/70 px-4 py-2 text-sm text-amber-100 shadow-lg shadow-black/40 backdrop-blur-md">
            <WifiOff className="h-4 w-4 flex-shrink-0 text-amber-300" />
            Connexion perdue, reconnexion…
          </p>
        )}
        {error && (
          <p className="pointer-events-auto animate-[hud-in_.3s_ease-out_both] rounded-xl border border-red-400/30 border-l-2 border-l-red-400 bg-neutral-950/70 px-4 py-2 text-sm text-red-200 shadow-lg shadow-black/40 backdrop-blur-md">
            {error}
          </p>
        )}
        {pending && (
          <p className="flex animate-[hud-in_.3s_ease-out_both] items-center gap-2 rounded-xl border border-indigo-400/30 border-l-2 border-l-indigo-400 bg-neutral-950/70 px-4 py-2 text-center text-sm text-indigo-100 shadow-lg shadow-black/40 backdrop-blur-md">
            <Swords className="h-4 w-4 flex-shrink-0 text-indigo-300" />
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
          <p className="rounded-full border border-white/5 bg-neutral-950/50 px-4 py-1.5 text-xs text-white/50 backdrop-blur-md">
            Glissez une carte de votre main où vous voulez sur votre tapis.
          </p>
        )}
        {pendingCardPlay && (
          <p className="pointer-events-auto flex animate-[hud-in_.3s_ease-out_both] items-center gap-2 rounded-xl border border-amber-400/30 border-l-2 border-l-amber-400 bg-neutral-950/70 px-4 py-2 text-center text-sm text-amber-100 shadow-lg shadow-black/40 backdrop-blur-md">
            Choisissez la cible pour « {pendingCardPlay.card.name} »
            <button
              type="button"
              onClick={cancelCardTarget}
              className="appearance-none rounded-full border border-amber-300/40 px-2.5 py-0.5 text-xs font-medium text-amber-100 transition hover:bg-amber-400/20"
            >
              Annuler
            </button>
          </p>
        )}
        {targetablePlayerIds.length > 0 && (
          <p className="animate-[hud-in_.3s_ease-out_both] rounded-xl border border-red-400/30 border-l-2 border-l-red-400 bg-neutral-950/70 px-4 py-2 text-xs text-red-200 shadow-lg shadow-black/40 backdrop-blur-md">
            Cliquez sur l'adversaire à attaquer.
          </p>
        )}
      </div>

      <div className="absolute bottom-6 right-6 z-20 flex flex-col items-stretch gap-2 rounded-2xl border border-white/10 bg-neutral-950/55 p-2 shadow-lg shadow-black/40 backdrop-blur-md empty:hidden">
        {canDeclareAttack && aliveOpponentIds.length === 1 && (
          <button
            type="button"
            onClick={() => declareAttack(aliveOpponentIds[0])}
            disabled={selectedAttackers.length === 0}
            className="flex appearance-none items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-400 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(99,102,241,0.45)] transition hover:from-indigo-400 hover:to-indigo-300 hover:shadow-[0_0_26px_rgba(129,140,248,0.6)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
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
            className="flex appearance-none items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-400 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(99,102,241,0.45)] transition hover:from-indigo-400 hover:to-indigo-300 hover:shadow-[0_0_26px_rgba(129,140,248,0.6)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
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
              className="flex appearance-none items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-400 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(99,102,241,0.45)] transition hover:from-indigo-400 hover:to-indigo-300 hover:shadow-[0_0_26px_rgba(129,140,248,0.6)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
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
              className="flex appearance-none items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white/80 transition hover:border-indigo-400/60 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex appearance-none items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white/80 transition hover:border-indigo-400/60 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex appearance-none items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white/80 transition hover:border-indigo-400/60 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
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
            className="flex w-full max-w-sm animate-[hud-pop_.35s_cubic-bezier(.2,.8,.2,1)_both] flex-col gap-4 rounded-3xl border border-red-400/30 bg-neutral-950/80 p-6 text-center shadow-2xl shadow-black/60 backdrop-blur-xl"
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
                className="appearance-none rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 hover:bg-white/10"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleForfeit}
                className="appearance-none rounded-xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_18px_rgba(239,68,68,0.4)] transition hover:from-red-500 hover:to-red-400"
              >
                Quitter la partie
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectedCode && !gameOver && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="flex w-full max-w-sm animate-[hud-pop_.35s_cubic-bezier(.2,.8,.2,1)_both] flex-col items-center gap-3 rounded-3xl border border-red-400/30 bg-neutral-950/80 p-6 text-center shadow-2xl shadow-black/60 backdrop-blur-xl">
            <h3 className="text-base font-semibold text-white">Partie indisponible</h3>
            <p className="text-sm text-white/60">{rejectionMessage(rejectedCode)}</p>
            <BackHomeButton onClick={onExit} />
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
              className={`absolute inset-0 z-30 flex items-center justify-center backdrop-blur-md ${
                won
                  ? "bg-[radial-gradient(ellipse_at_center,rgba(120,80,10,0.55),rgba(5,5,8,0.9)_70%)]"
                  : "bg-[radial-gradient(ellipse_at_center,rgba(120,20,30,0.6),rgba(5,5,8,0.92)_70%)]"
              }`}
            >
              <div
                className={`relative flex animate-[hud-pop_.5s_cubic-bezier(.2,.8,.2,1)_both] flex-col items-center gap-3 overflow-hidden rounded-3xl border px-12 py-10 text-center shadow-2xl shadow-black/60 backdrop-blur-xl ${
                  won ? "border-amber-400/40 bg-neutral-950/70" : "border-red-500/40 bg-neutral-950/70"
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full blur-3xl ${
                    won ? "bg-amber-400/30" : "bg-red-500/30"
                  }`}
                />
                <span
                  className={`relative flex h-20 w-20 items-center justify-center rounded-full ring-1 ${
                    won
                      ? "bg-amber-500/15 ring-amber-300/40 shadow-[0_0_40px_rgba(252,211,77,0.45)]"
                      : "bg-red-500/15 ring-red-400/40 shadow-[0_0_40px_rgba(248,113,113,0.4)]"
                  }`}
                >
                  {won ? (
                    <Trophy className="h-10 w-10 text-amber-300" />
                  ) : (
                    <Skull className="h-10 w-10 text-red-300" />
                  )}
                </span>
                <h2
                  className={`relative bg-gradient-to-r bg-clip-text text-4xl font-black tracking-tight text-transparent ${
                    won ? "from-amber-200 via-white to-amber-200" : "from-red-200 via-white to-red-200"
                  }`}
                >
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
                  className="relative mt-2 appearance-none rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-400 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(99,102,241,0.45)] transition hover:from-indigo-400 hover:to-indigo-300"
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

      {overflowCard && !gameOver && (
        <div className="pointer-events-none absolute inset-x-0 bottom-64 z-30 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => (overflowKeepMode ? setOverflowKeepMode(false) : setOverflowKeepMode(true))}
            className={`pointer-events-auto appearance-none rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition ${
              overflowKeepMode
                ? "border border-white/10 bg-white/10 hover:bg-white/20"
                : "bg-gradient-to-r from-emerald-600 to-emerald-500 shadow-[0_0_18px_rgba(16,185,129,0.4)] hover:from-emerald-500 hover:to-emerald-400"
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
              <span className="rounded-full border border-red-400/30 bg-neutral-950/75 px-2.5 py-0.5 text-[0.7rem] font-medium text-red-200 backdrop-blur-md">
                Cliquez une carte à sacrifier
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => resolveOverflow(false)}
            disabled={overflowKeepMode}
            className="pointer-events-auto appearance-none rounded-xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_18px_rgba(239,68,68,0.4)] backdrop-blur-md transition hover:from-red-500 hover:to-red-400 disabled:opacity-40 disabled:shadow-none"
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
