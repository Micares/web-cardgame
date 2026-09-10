import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import cardFrontImg from "../../assets/CardFront.webp";
import cardBackImg from "../../assets/CardBack.webp";
import placeholderIllustration from "../../assets/GoblinTest.webp";
import attackBadgeImg from "../../assets/Attaque.webp";
import defenseBadgeImg from "../../assets/Defense.webp";
import manaBadgeImg from "../../assets/Mana.webp";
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
  zoneFractionToWorld,
  pointInWorldRect,
  worldToZoneFraction,
} from "./layout";
import { cardTargetPool } from "./targeting";

// World distance (= pixels at ortho zoom 1) the pointer must travel from the
// press point before a press on a board card becomes a move-drag instead of a
// click.
const MOVE_THRESHOLD = 8;

// Next stacking-order value: the most recently placed/moved card renders on
// top of the others.
function nextOrder(positions) {
  let max = 0;
  for (const p of Object.values(positions)) {
    if (p.order > max) max = p.order;
  }
  return max + 1;
}

// Tracks the pointer in world coords every frame, promotes a pressed board
// card to a move-drag once it travels past the threshold, and reports whether
// a play-drag currently hovers the local player's zone.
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

// The dragged card, gliding after the pointer. Kept straight — free-placed
// cards never rotate.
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
  const [frontTexture, backTexture, illustrationTexture, attackTexture, defenseTexture, manaTexture] =
    useTexture([
      cardFrontImg,
      cardBackImg,
      placeholderIllustration,
      attackBadgeImg,
      defenseBadgeImg,
      manaBadgeImg,
    ]);
  const images = useMemo(
    () => ({
      frame: frontTexture.image,
      back: backTexture.image,
      illustration: illustrationTexture.image,
      attackBadge: attackTexture.image,
      defenseBadge: defenseTexture.image,
      manaBadge: manaTexture.image,
    }),
    [frontTexture, backTexture, illustrationTexture, attackTexture, defenseTexture, manaTexture]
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

  // Free placement: where the local player dropped each of their board cards,
  // as fractions of their zone (client-side only — the server doesn't store
  // card positions). `order` keeps the last-touched card on top.
  const [positions, setPositions] = useState({});
  const [pendingDrop, setPendingDrop] = useState(null); // { cardId, fx, fy }
  const [drag, setDrag] = useState(null); // { type: 'play'|'move', card, handIndex? }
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

  // World position of every board card so
  // arrows (which span two different zones) know where to start/end.
  const boardPositions = useMemo(() => {
    const map = {};
    for (const seat of seats) {
      const player = state.Players[seat.id];
      if (!player) continue;
      const rect = zoneToWorld(seat.zone, viewport);
      const cards = player.Board ?? [];
      const rowSpacing =
        cards.length > 1 ? Math.min(boardCardW + 12, (rect.w - boardCardW - 24) / (cards.length - 1)) : 0;
      cards.forEach((card, index) => {
        if (seat.isMe) {
          const stored = positions[card.instance_id];
          const fx = stored?.fx ?? 0.5;
          const fy = stored?.fy ?? 0.72;
          const { x, y } = zoneFractionToWorld(fx, fy, rect);
          map[card.instance_id] = [x, y, 6];
        } else {
          map[card.instance_id] = [
            rect.cx + (index - (cards.length - 1) / 2) * rowSpacing,
            rect.cy - boardCardH * 0.1,
            6,
          ];
        }
      });
    }
    return map;
  }, [seats, state.Players, viewport, positions, boardCardW, boardCardH]);

  // Render-phase adjustment (not an effect): any of my board cards without a
  // stored position gets one — the pending drop claims the newest matching
  // card (the server assigns instance ids, so the drop can only be matched
  // once the confirming broadcast lands), anything else (reconnect, cards
  // played before this feature) falls back to a staggered spot.
  const myBoard = me?.Board ?? [];
  const unpositioned = myBoard.filter((c) => !positions[c.instance_id]);
  if (unpositioned.length > 0) {
    const claim = pendingDrop;
    setPositions((prev) => {
      const next = { ...prev };
      let order = nextOrder(prev);
      let claimed = false;
      for (const card of unpositioned) {
        if (next[card.instance_id]) continue;
        if (claim && !claimed && card.id === claim.cardId) {
          next[card.instance_id] = { fx: claim.fx, fy: claim.fy, order: order++ };
          claimed = true;
        } else {
          next[card.instance_id] = { fx: 0.3 + ((order * 7) % 30) / 100, fy: 0.45, order: order++ };
        }
      }
      return next;
    });
    if (claim) setPendingDrop(null);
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
          if (cardTargetPool(drag.card)) {
            // Needs a chosen target: don't place it yet - GamePage enters
            // target-picking mode and sends play_card once one is clicked.
            onPlayCard(drag.card);
          } else {
            const { fx, fy } = worldToZoneFraction(p.x, p.y, myZoneRect, boardCardW, boardCardH);
            setPendingDrop({ cardId: drag.card.id, fx, fy });
            onPlayCard(drag.card);
          }
        }
      } else if (drag?.type === "move") {
        const { fx, fy } = worldToZoneFraction(p.x, p.y, myZoneRect, boardCardW, boardCardH);
        setPositions((prev) => ({
          ...prev,
          [drag.card.instance_id]: { fx, fy, order: nextOrder(prev) },
        }));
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
    boardCardW,
    boardCardH,
  ]);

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
            selectionColor={seat.isMe ? "#4ade80" : "#f87171"}
            onToggleCard={(instanceId) => onToggleBoardCard(seat.id, instanceId)}
            onHoverCard={setHoveredTargetId}
            onCardPointerDown={
              seat.isMe
                ? (card, e) =>
                    setMoveCandidate({ kind: "board", card, startX: e.point.x, startY: e.point.y })
                : undefined
            }
            positions={seat.isMe ? positions : undefined}
            movingCardId={seat.isMe && drag?.type === "move" ? drag.card.instance_id : null}
            dropState={seat.isMe && drag?.type === "play" ? (dropHover ? "hover" : "ready") : "none"}
            targetable={targetablePlayerIds.includes(seat.id)}
            onTarget={() => onTargetPlayer(seat.id)}
            onCardClick={onCardClick}
            onViewPile={onViewPile}
            hideGraveyardId={
              spellFx && spellFx.CasterID === seat.id ? spellFx.Card?.instance_id : null
            }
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
          if (candidate.kind === "hand") {
            // Dragging an unplayable card (can't afford it / not your turn)
            // does nothing, same as before this card had no drag handler at
            // all - only a plain click (handled on release) enlarges it.
            if (candidate.playable) {
              setDrag({ type: "play", card: candidate.card, handIndex: candidate.handIndex });
            }
          } else {
            setDrag({ type: "move", card: candidate.card });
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
