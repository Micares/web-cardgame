import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { FRAME_URLS, framesFromList } from "../../blueprint/cardFrames";
import cardBackImg from "../../../assets/cards/CardBack.webp";
import placeholderIllustration from "../../../assets/cards/GoblinTest.webp";
import attackBadgeImg from "../../../assets/cards/Attaque.webp";
import defenseBadgeImg from "../../../assets/cards/Defense.webp";
import manaBadgeImg from "../../../assets/cards/Mana.webp";
import Card3D from "./Card3D";
import PlayerZone from "./PlayerZone";
import Arrow3D from "./Arrow3D";
import { LocalHand } from "./HandFan";
import {
  CARD_W,
  CARD_H,
  BOARD_CARD_H,
  buildSeats,
  cardScale,
  zoneToWorld,
  pointInWorldRect,
  computeBoardPositions,
} from "../../blueprint/layout";

// World distance (= pixels at ortho zoom 1) the pointer must travel from the
// press point before a hand-card press becomes a play-drag instead of a
// click.
const MOVE_THRESHOLD = 8;

// Tracks the pointer in world coords every frame, promotes a pressed hand
// card to a play-drag once it travels past the threshold, and reports
// whether a play-drag currently hovers the local player's zone.
function DragController({ drag, moveCandidate, onPromoteMove, pointRef, myZoneRect, onZoneChange }) {
  const inZone = useRef(false);
  useFrame(({ pointer, viewport }) => {
    const x = (pointer.x * viewport.width) / 2;
    const y = (pointer.y * viewport.height) / 2;
    pointRef.current.set(x, y, 0);
    if (moveCandidate && !drag) {
      if (Math.hypot(x - moveCandidate.startX, y - moveCandidate.startY) > MOVE_THRESHOLD) {
        onPromoteMove(moveCandidate);
      }
    }
    if (drag?.type === "play") {
      const inside = pointInWorldRect(x, y, myZoneRect);
      if (inside !== inZone.current) {
        inZone.current = inside;
        onZoneChange(inside);
      }
    } else if (inZone.current) {
      inZone.current = false;
      onZoneChange(false);
    }
  });
  return null;
}

// The dragged card, gliding after the pointer while a hand card is being
// dragged toward the board to be played. Kept straight — board cards never
// rotate (only the engaged/summoning-sick tilt does that, once placed).
function DragGhost({ card, images, scale, pointRef }) {
  const group = useRef(null);
  const initialized = useRef(false);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    if (!initialized.current) {
      g.position.set(pointRef.current.x, pointRef.current.y, 9);
      initialized.current = true;
      return;
    }
    g.position.x = THREE.MathUtils.lerp(g.position.x, pointRef.current.x, 0.5);
    g.position.y = THREE.MathUtils.lerp(g.position.y, pointRef.current.y, 0.5);
  });
  return (
    <group ref={group}>
      <Card3D card={card} images={images} instant scale={scale} />
    </group>
  );
}

const SPELL_FX_MS = 1100;
const SPELL_FX_CENTER = [0, 0, 8];
const COMBAT_EVENT_MS = 1000;

function lungeT(elapsedMs, phaseStartMs) {
  const half = COMBAT_EVENT_MS / 2;
  const local = elapsedMs - phaseStartMs;
  if (local <= 0 || local >= half) return 0;
  const mid = half / 2;
  return local <= mid ? local / mid : 1 - (local - mid) / mid;
}
function findCombatCard(playerMaps, seats, instanceId) {
  if (!instanceId) return null;
  for (const players of playerMaps) {
    if (!players) continue;
    for (const seat of seats) {
      const card = (players[seat.id]?.Board ?? []).find((c) => c.instance_id === instanceId);
      if (card) return card;
    }
  }
  return null;
}

function CombatEventFx({ event, images, scale, attackerCard, blockerCard, attackerPos, blockerPos, targetPos }) {
  const attackerGroup = useRef(null);
  const blockerGroup = useRef(null);
  const start = useRef(null);

  useFrame(() => {
    if (start.current == null) start.current = performance.now();
    const elapsed = performance.now() - start.current;

    if (attackerGroup.current) {
      const t = lungeT(elapsed, 0);
      attackerGroup.current.position.x = THREE.MathUtils.lerp(attackerPos[0], targetPos[0], t);
      attackerGroup.current.position.y = THREE.MathUtils.lerp(attackerPos[1], targetPos[1], t);
      attackerGroup.current.position.z = attackerPos[2] + 3;
    }
    if (blockerGroup.current && blockerPos) {
      const t = lungeT(elapsed, COMBAT_EVENT_MS / 2);
      blockerGroup.current.position.x = THREE.MathUtils.lerp(blockerPos[0], attackerPos[0], t);
      blockerGroup.current.position.y = THREE.MathUtils.lerp(blockerPos[1], attackerPos[1], t);
      blockerGroup.current.position.z = blockerPos[2] + 3;
    }
  });

  return (
    <>
      <group ref={attackerGroup} position={attackerPos}>
        <Card3D
          card={attackerCard}
          images={images}
          faceDown={!!attackerCard?.hidden}
          instant
          scale={scale}
        />
      </group>
      {blockerPos && event.BlockerDamage > 0 && (
        <group ref={blockerGroup} position={blockerPos}>
          <Card3D
            card={blockerCard}
            images={images}
            faceDown={!!blockerCard?.hidden}
            instant
            scale={scale}
          />
        </group>
      )}
    </>
  );
}

function SpellCastFx({ spell, images, scale, boardPositions, seats, viewport }) {
  const targets = [];
  for (const id of spell.TargetCreatureIDs ?? []) {
    const to = boardPositions[id];
    if (to) targets.push({ key: `c${id}`, to });
  }
  for (const pid of spell.TargetPlayerIDs ?? []) {
    const seat = seats.find((s) => s.id === pid);
    if (!seat) continue;
    const r = zoneToWorld(seat.zone, viewport);
    targets.push({ key: `p${pid}`, to: [r.cx, r.cy, SPELL_FX_CENTER[2]] });
  }
  return (
    <>
      <mesh position={[0, 0, SPELL_FX_CENTER[2] - 0.5]}>
        <planeGeometry args={[viewport.width, viewport.height]} />
        <meshBasicMaterial color="#0a0812" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <Card3D card={spell.Card} images={images} scale={scale} position={SPELL_FX_CENTER} />
      {targets.map((t) => (
        <Arrow3D key={t.key} from={SPELL_FX_CENTER} to={t.to} color="#c4b5fd" />
      ))}
    </>
  );
}

function SceneContent({
  state,
  meId,
  canPlayCards,
  onPlayCard,
  boardSelectable,
  boardSelectedIds,
  boardSelectableIds,
  boardAdvancingIds,
  onToggleBoardCard,
  targetablePlayerIds,
  onTargetPlayer,
  blockAssignments,
  pickingTarget,
  onCardClick,
  onHandCardClick,
  handGlow,
  onViewPile,
}) {
  const [
    creatureFrame,
    spellFrame,
    equipmentFrame,
    buildingFrame,
    backTexture,
    illustrationTexture,
    attackTexture,
    defenseTexture,
    manaTexture,
  ] =
    useTexture([
      ...FRAME_URLS,
      cardBackImg,
      placeholderIllustration,
      attackBadgeImg,
      defenseBadgeImg,
      manaBadgeImg,
    ]);
  const images = useMemo(
    () => ({
      frames: framesFromList([creatureFrame, spellFrame, equipmentFrame, buildingFrame].map((t) => t.image)),
      back: backTexture.image,
      illustration: illustrationTexture.image,
      attackBadge: attackTexture.image,
      defenseBadge: defenseTexture.image,
      manaBadge: manaTexture.image,
    }),
    [creatureFrame, spellFrame, equipmentFrame, buildingFrame, backTexture, illustrationTexture, attackTexture, defenseTexture, manaTexture]
  );

  const viewport = useThree((s) => s.viewport);
  const seats = useMemo(
    () => buildSeats(state.TurnOrder ?? Object.keys(state.Players ?? {}), meId),
    [state.TurnOrder, state.Players, meId]
  );
  const me = state.Players[meId];
  const myZoneRect = zoneToWorld(seats[0].zone, viewport);
  const boardScale = cardScale(viewport.height, BOARD_CARD_H);
  const boardCardW = boardScale * CARD_W;
  const boardCardH = boardScale * CARD_H;

  const [drag, setDrag] = useState(null); // { type: 'play', card, handIndex }
  const [moveCandidate, setMoveCandidate] = useState(null); // press not yet a drag
  const [dropHover, setDropHover] = useState(false);
  const [hoveredTargetId, setHoveredTargetId] = useState(null);
  const pointRef = useRef(new THREE.Vector3());
  const [spellFx, setSpellFx] = useState(null);
  const spellSeq = state.LastSpell?.Seq ?? null;
  const [seenSpellSeq, setSeenSpellSeq] = useState(spellSeq);
  if (spellSeq !== seenSpellSeq) {
    setSeenSpellSeq(spellSeq);
    if (spellSeq !== null) setSpellFx(state.LastSpell);
  }
  useEffect(() => {
    if (!spellFx) return undefined;
    const t = setTimeout(() => setSpellFx(null), SPELL_FX_MS);
    return () => clearTimeout(t);
  }, [spellFx]);

  const [playersHistory, setPlayersHistory] = useState({ current: state.Players, previous: null });
  if (playersHistory.current !== state.Players) {
    setPlayersHistory({ current: state.Players, previous: playersHistory.current });
  }
  const lastPlayers = playersHistory.previous ?? state.Players;

  const [combatFx, setCombatFx] = useState(null); // { combat, index }
  const combatSeq = state.LastCombat?.Seq ?? null;
  const [seenCombatSeq, setSeenCombatSeq] = useState(combatSeq);
  const [combatBoardSnapshot, setCombatBoardSnapshot] = useState(null);
  if (combatSeq !== seenCombatSeq) {
    setSeenCombatSeq(combatSeq);
    if (combatSeq !== null) {
      setCombatFx({ combat: state.LastCombat, index: 0 });
      setCombatBoardSnapshot(lastPlayers);
    }
  }
  useEffect(() => {
    if (!combatFx) return undefined;
    const t = setTimeout(() => {
      setCombatFx((prev) => {
        if (!prev) return null;
        const next = prev.index + 1;
        return next < prev.combat.Events.length ? { ...prev, index: next } : null;
      });
    }, COMBAT_EVENT_MS);
    return () => clearTimeout(t);
  }, [combatFx]);

  const boardPositions = useMemo(
    () => computeBoardPositions(seats, state.Players, viewport, boardCardW, boardCardH),
    [seats, state.Players, viewport, boardCardW, boardCardH]
  );

  const combatPrevPlayers = combatBoardSnapshot ?? state.Players;
  const prevPositions = useMemo(
    () => computeBoardPositions(seats, combatPrevPlayers, viewport, boardCardW, boardCardH),
    [seats, combatPrevPlayers, viewport, boardCardW, boardCardH]
  );
  const framePositions = combatFx ? prevPositions : boardPositions;
  const posOf = (instanceId) => {
    if (!instanceId) return null;
    return framePositions[instanceId] ?? boardPositions[instanceId] ?? prevPositions[instanceId] ?? null;
  };

  let deadThisCombatBySeat = null;
  let deadThisCombatIds = null;
  if (combatFx) {
    deadThisCombatBySeat = {};
    deadThisCombatIds = new Set();
    for (const seat of seats) {
      const prevBoard = combatPrevPlayers[seat.id]?.Board ?? [];
      const currentIds = new Set((state.Players[seat.id]?.Board ?? []).map((c) => c.instance_id));
      const dead = prevBoard.filter((c) => !currentIds.has(c.instance_id));
      if (dead.length) {
        deadThisCombatBySeat[seat.id] = dead;
        for (const c of dead) deadThisCombatIds.add(c.instance_id);
      }
    }
  }

  let combatEventFx = null;
  let hiddenCombatIds = null;
  const currentCombatEvent = combatFx ? combatFx.combat.Events[combatFx.index] : null;
  if (currentCombatEvent) {
    const playerMaps = [state.Players, combatPrevPlayers];
    const attackerCard = findCombatCard(playerMaps, seats, currentCombatEvent.AttackerInstanceID);
    const attackerPos = posOf(currentCombatEvent.AttackerInstanceID);
    if (attackerCard && attackerPos) {
      const blockerCard = findCombatCard(playerMaps, seats, currentCombatEvent.BlockerInstanceID);
      const blockerPos = blockerCard ? posOf(currentCombatEvent.BlockerInstanceID) : null;
      let targetPos = blockerPos;
      if (!targetPos) {
        const defenderSeat = seats.find((s) => s.id === currentCombatEvent.DefenderID);
        if (defenderSeat) {
          const r = zoneToWorld(defenderSeat.zone, viewport);
          targetPos = [r.cx, r.cy, 6];
        }
      }
      if (targetPos) {
        combatEventFx = {
          event: currentCombatEvent,
          attackerCard,
          blockerCard,
          attackerPos,
          blockerPos,
          targetPos,
        };
        // Hidden from the normal board render (and from the dimmed/skulled
        // ghost pass below) while its own lunge copy is what's on screen.
        hiddenCombatIds = new Set([currentCombatEvent.AttackerInstanceID]);
        if (blockerCard && currentCombatEvent.BlockerDamage > 0) {
          hiddenCombatIds.add(currentCombatEvent.BlockerInstanceID);
        }
      }
    }
  }

  // The play window can close mid-drag (turn/phase change) — cancel then.
  if (drag?.type === "play" && !canPlayCards) {
    setDrag(null);
    setDropHover(false);
  }

  // Drops and clicks are decided on pointer-up anywhere in the window, so
  // releasing outside the canvas behaves sanely (cancel / clamp back in).
  useEffect(() => {
    if (!drag && !moveCandidate) return;
    const handleUp = () => {
      const p = pointRef.current;
      if (drag?.type === "play") {
        if (canPlayCards && pointInWorldRect(p.x, p.y, myZoneRect)) {
          onPlayCard(drag.card);
        }
      } else if (moveCandidate?.kind === "board" && boardSelectable[meId]) {
        // Press without movement = a click: toggle attacker/blocker selection.
        onToggleBoardCard(Number(meId), moveCandidate.card.instance_id);
      } else if (moveCandidate?.kind === "hand" && onHandCardClick) {
        // A hand click routed to a caller (e.g. picking a card to sacrifice for
        // an overflow draw) instead of just enlarging it.
        onHandCardClick(moveCandidate.card);
      } else if (moveCandidate) {
        // Press without movement, with no gameplay meaning here (own board
        // card outside selection mode, or any hand card): just enlarge it.
        onCardClick?.(moveCandidate.card);
      }
      setDrag(null);
      setMoveCandidate(null);
      setDropHover(false);
    };
    window.addEventListener("pointerup", handleUp);
    return () => window.removeEventListener("pointerup", handleUp);
  }, [
    drag,
    moveCandidate,
    canPlayCards,
    onPlayCard,
    boardSelectable,
    onToggleBoardCard,
    onCardClick,
    onHandCardClick,
    meId,
    myZoneRect,
  ]);

  const spellFxGraveyardId = spellFx ? spellFx.Card?.instance_id : null;
  let hideGraveyardIds = null;
  if (deadThisCombatIds?.size || spellFxGraveyardId != null) {
    hideGraveyardIds = new Set(deadThisCombatIds ?? []);
    if (spellFxGraveyardId != null) hideGraveyardIds.add(spellFxGraveyardId);
  }

  return (
    <>
      {seats.map((seat) => {
        const player = state.Players[seat.id];
        if (!player) return null;
        return (
          <PlayerZone
            key={seat.id}
            seat={seat}
            player={player}
            images={images}
            isTurnPlayer={state.CurrentPlayer === seat.id}
            selectable={!!boardSelectable[seat.id]}
            selectedIds={boardSelectedIds[seat.id] ?? []}
            selectableIds={boardSelectableIds?.[seat.id] ?? null}
            advancingIds={boardAdvancingIds?.[seat.id] ?? []}
            selectionColor={seat.isMe ? "#4ade80" : "#f87171"}
            onToggleCard={(instanceId) => onToggleBoardCard(seat.id, instanceId)}
            onHoverCard={setHoveredTargetId}
            onCardPointerDown={
              seat.isMe
                ? (card, e) =>
                    setMoveCandidate({ kind: "board", card, startX: e.point.x, startY: e.point.y })
                : undefined
            }
            cardPositions={framePositions}
            hiddenCardIds={hiddenCombatIds}
            ghostCards={(deadThisCombatBySeat?.[seat.id] ?? [])
              .filter((c) => !hiddenCombatIds?.has(c.instance_id))
              .map((card) => ({ card, position: posOf(card.instance_id) }))
              .filter((g) => g.position)}
            dropState={seat.isMe && drag?.type === "play" ? (dropHover ? "hover" : "ready") : "none"}
            targetable={targetablePlayerIds.includes(seat.id)}
            onTarget={() => onTargetPlayer(seat.id)}
            onCardClick={onCardClick}
            onViewPile={onViewPile}
            hideGraveyardIds={hideGraveyardIds}
          />
        );
      })}

      {spellFx && (
        <SpellCastFx
          key={spellFx.Seq}
          spell={spellFx}
          images={images}
          scale={boardScale * 1.5}
          boardPositions={boardPositions}
          seats={seats}
          viewport={viewport}
        />
      )}

      {combatEventFx && (
        <CombatEventFx
          key={`${combatFx.combat.Seq}-${combatFx.index}`}
          event={combatEventFx.event}
          images={images}
          scale={boardScale * 1.1}
          attackerCard={combatEventFx.attackerCard}
          blockerCard={combatEventFx.blockerCard}
          attackerPos={combatEventFx.attackerPos}
          blockerPos={combatEventFx.blockerPos}
          targetPos={combatEventFx.targetPos}
        />
      )}

      {/* Block assignments: an arrow from each attacker to the creature
          currently assigned to block it. */}
      {Object.entries(blockAssignments ?? {}).map(([attackerId, blockerId]) => {
        const from = boardPositions[Number(attackerId)];
        const to = boardPositions[blockerId];
        if (!from || !to) return null;
        return <Arrow3D key={`block-${attackerId}`} from={from} to={to} color="#f87171" />;
      })}

      {/* While picking a target for a chosen-target effect, an arrow from
          the local player's hand to whichever valid creature is hovered. */}
      {pickingTarget &&
        hoveredTargetId != null &&
        boardPositions[hoveredTargetId] &&
        (() => {
          const from = [myZoneRect.cx, myZoneRect.minY + 40, 6];
          return <Arrow3D from={from} to={boardPositions[hoveredTargetId]} color="#4ade80" />;
        })()}

      <LocalHand
        cards={me?.Hand ?? []}
        images={images}
        canPlay={canPlayCards}
        mana={me?.Mana ?? 0}
        forceGlow={handGlow}
        draggingIndex={drag?.type === "play" ? drag.handIndex : null}
        onCardPress={(handIndex, card, e, playable) =>
          setMoveCandidate({
            kind: "hand",
            card,
            handIndex,
            playable,
            startX: e.point.x,
            startY: e.point.y,
          })
        }
      />

      <DragController
        drag={drag}
        moveCandidate={moveCandidate}
        onPromoteMove={(candidate) => {
          setMoveCandidate(null);
          // Only a hand card can become a drag (to play it) - dragging a
          // board card does nothing, board placement is automatic now.
          // Dragging an unplayable hand card (can't afford it / not your
          // turn) also does nothing, same as a plain click on release.
          if (candidate.kind === "hand" && candidate.playable) {
            setDrag({ type: "play", card: candidate.card, handIndex: candidate.handIndex });
          }
        }}
        pointRef={pointRef}
        myZoneRect={myZoneRect}
        onZoneChange={setDropHover}
      />

      {drag && (
        <DragGhost card={drag.card} images={images} scale={boardScale * 1.04} pointRef={pointRef} />
      )}
    </>
  );
}

// Full-screen, TCG-Arena-style flat table rendered with an orthographic
// camera (1 world unit = 1 px): each player owns a rectangular slice of the
// screen, the local player always the whole bottom half. Cards and hands stay
// 3D (textured planes with animated transforms) — just viewed head-on.
export default function GameScene(props) {
  return (
    <Canvas
      orthographic
      flat
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 0, 50], zoom: 1, near: 0.1, far: 100 }}
    >
      <Suspense fallback={null}>
        <SceneContent {...props} />
      </Suspense>
    </Canvas>
  );
}
