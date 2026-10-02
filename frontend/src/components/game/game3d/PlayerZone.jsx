import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, useCursor } from "@react-three/drei";
import * as THREE from "three";
import Card3D from "./Card3D";
import PileStack from "./PileStack";
import { OpponentHand } from "./HandFan";
import { CARD_W, CARD_H, BOARD_CARD_H, PILE_CARD_H, cardScale, zoneToWorld } from "../../blueprint/layout";
import { getGlowTexture } from "../../blueprint/cardTextures";

const ENGAGED_TILT = -Math.PI / 15;
const SELECT_ADVANCE = 0.22;

// One player's screen zone (their playmat): a full-bleed tinted rectangle
// with their board cards, deck/graveyard piles and — for opponents — their
// face-down hand. Every board card's on-screen position comes from
// cardPositions (computed once, for everyone, by GameScene's
// computeBoardPositions) - creatures/buildings auto-flow into a centered
// row and equipment nests under its host, the same for the local player as
// for opponents.
export default function PlayerZone({
  seat,
  player,
  images,
  isTurnPlayer = false,
  selectable = false,
  selectedIds = [],
  selectableIds = null,
  advancingIds = [],
  selectionColor = "#4ade80",
  onToggleCard,
  onCardPointerDown,
  onHoverCard,
  cardPositions = {},
  hiddenCardIds = null,
  dropState = "none", // none | ready | hover
  targetable = false,
  onTarget,
  onCardClick,
  onViewPile,
  hideGraveyardIds = null,
  ghostCards = [],
}) {
  const viewport = useThree((s) => s.viewport);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [zoneHovered, setZoneHovered] = useState(false);
  const haloMaterial = useRef(null);
  const glowTexture = useMemo(() => getGlowTexture(), []);

  const eliminated = (player.Life ?? 0) <= 0;
  const rect = zoneToWorld(seat.zone, viewport);
  const scale = cardScale(viewport.height, BOARD_CARD_H);
  const pileScale = cardScale(viewport.height, PILE_CARD_H);
  const pileW = pileScale * CARD_W;
  const pileH = pileScale * CARD_H;

  useCursor(hoveredCard != null || (targetable && zoneHovered));

  // Report the hovered card upward only while this zone is actually
  // interactive - used to draw a targeting arrow while picking a target for
  // a chosen-target effect (see GameScene's hoveredTargetId).
  useEffect(() => {
    if (selectable) onHoverCard?.(hoveredCard);
  }, [hoveredCard, selectable, onHoverCard]);

  // Halo overlay: steady for drag-drop feedback, pulsing red when this zone
  // can be attacked.
  useFrame(({ clock }) => {
    const m = haloMaterial.current;
    if (!m) return;
    let color = "#818cf8";
    let opacity = 0;
    if (dropState === "hover") {
      opacity = 0.4;
    } else if (dropState === "ready") {
      opacity = 0.16;
    } else if (targetable) {
      color = "#f87171";
      opacity = zoneHovered ? 0.45 : 0.2 + Math.sin(clock.elapsedTime * 4) * 0.08;
    }
    m.opacity = THREE.MathUtils.damp(m.opacity, opacity, 12, 1 / 60);
    m.color.set(color);
  });

  const cards = player.Board ?? [];
  const graveyard =
    hideGraveyardIds != null
      ? (player.Graveyard ?? []).filter((c) => !hideGraveyardIds.has(c.instance_id))
      : player.Graveyard ?? [];
  const bgColor = eliminated ? "#3a3a3a" : seat.isMe ? "#6366f1" : "#f43f5e";
  const borderColor = isTurnPlayer && !eliminated ? "#818cf8" : "#ffffff";
  const borderOpacity = isTurnPlayer && !eliminated ? 0.35 : 0.1;

  // Falls back to the zone's center if a card is somehow missing from the
  // shared position map (shouldn't happen - computeBoardPositions covers
  // every board card - but better than crashing on a stale/racy frame).
  function cardWorldPosition(card) {
    const stored = cardPositions[card.instance_id];
    if (stored) return { x: stored[0], y: stored[1], z: stored[2], hitAreaFraction: stored[3] ?? 1 };
    return { x: rect.cx, y: rect.cy, z: 6, hitAreaFraction: 1 };
  }

  return (
    <group>
      <mesh position={[rect.cx, rect.cy, 0]}>
        <planeGeometry args={[rect.w, rect.h]} />
        <meshBasicMaterial color={bgColor} transparent opacity={eliminated ? 0.05 : 0.07} />
      </mesh>
      {/* Zone frame: four thin edge strips. */}
      {[
        { p: [rect.cx, rect.maxY - 1, 0.1], s: [rect.w, 2] },
        { p: [rect.cx, rect.minY + 1, 0.1], s: [rect.w, 2] },
        { p: [rect.minX + 1, rect.cy, 0.1], s: [2, rect.h] },
        { p: [rect.maxX - 1, rect.cy, 0.1], s: [2, rect.h] },
      ].map((strip, i) => (
        <mesh key={i} position={strip.p}>
          <planeGeometry args={strip.s} />
          <meshBasicMaterial color={borderColor} transparent opacity={borderOpacity} />
        </mesh>
      ))}
      {/* Halo + click target for attack declaration / drop feedback. */}
      <mesh
        position={[rect.cx, rect.cy, 0.2]}
        onClick={
          targetable
            ? (e) => {
                e.stopPropagation();
                onTarget?.();
              }
            : undefined
        }
        onPointerOver={targetable ? () => setZoneHovered(true) : undefined}
        onPointerOut={targetable ? () => setZoneHovered(false) : undefined}
      >
        <planeGeometry args={[rect.w * 0.99, rect.h * 0.97]} />
        <meshBasicMaterial
          ref={haloMaterial}
          map={glowTexture}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {eliminated && (
        <Html center position={[rect.cx, rect.cy, 5]} style={{ pointerEvents: "none" }}>
          <span className="text-6xl opacity-70 drop-shadow-[0_0_12px_rgba(0,0,0,0.6)] grayscale">
            💀
          </span>
        </Html>
      )}

      {!eliminated && cards.map((card) => {
        if (hiddenCardIds?.has(card.instance_id)) return null;
        const pos = cardWorldPosition(card);
        const selected = selectedIds.includes(card.instance_id);
        const cardSelectable =
          selectable && (selectableIds == null || selectableIds.includes(card.instance_id));
        const hovered = hoveredCard === card.instance_id && (selectable || seat.isMe);
        // Engaged/summoning-sickness tilt is a combat-readiness cue - only
        // meaningful for creatures, not for equipment/buildings (which would
        // otherwise flash it for a turn too, and it'd look broken on an
        // equipment card peeking out from under its host).
        const isCreature = card.card_type === "creature";
        const advancing = advancingIds.includes(card.instance_id);
        const advance = advancing ? scale * CARD_H * SELECT_ADVANCE * (seat.isMe ? 1 : -1) : 0;
        return (
          <Card3D
            key={card.instance_id}
            card={card}
            images={images}
            faceDown={!!card.hidden}
            position={[pos.x, pos.y + advance, pos.z + (hovered || advancing ? 0.5 : 0)]}
            rotation={[0, 0, isCreature && card.engaged === false ? ENGAGED_TILT : 0]}
            scale={hovered ? scale * 1.05 : scale}
            hitAreaFraction={pos.hitAreaFraction}
            glowColor={selected ? selectionColor : null}
            dimmed={isCreature && card.engaged === false}
            onPointerDown={
              seat.isMe
                ? (e) => {
                    e.stopPropagation();
                    onCardPointerDown?.(card, e);
                  }
                : undefined
            }
            onClick={
              !seat.isMe
                ? (e) => {
                    e.stopPropagation();
                    if (cardSelectable) onToggleCard?.(card.instance_id);
                    else onCardClick?.(card);
                  }
                : undefined
            }
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredCard(card.instance_id);
            }}
            onPointerOut={() =>
              setHoveredCard((prev) => (prev === card.instance_id ? null : prev))
            }
          />
        );
      })}
      {!eliminated && ghostCards.map(({ card, position: pos }) => (
        <group key={`ghost-${card.instance_id}`}>
          <Card3D
            card={card}
            images={images}
            faceDown={!!card.hidden}
            position={[pos[0], pos[1], pos[2]]}
            scale={scale}
            dimmed
            instant
          />
          <Html center position={[pos[0], pos[1], pos[2] + 0.6]} style={{ pointerEvents: "none" }}>
            <span className="text-3xl opacity-90 drop-shadow-[0_0_8px_rgba(0,0,0,0.7)] grayscale">
              💀
            </span>
          </Html>
        </group>
      ))}

      {/* Pioche + défausse in the zone's top-right corner. For the local
          player that's next to the screen midline, clear of both the hand fan
          and the DOM action buttons in the bottom-right corner. Own deck can
          be inspected (it's your own information); an opponent's deck
          order/contents must stay hidden, so it gets no onClick and the pile
          just sits there. */}
      {!eliminated && (
        <>
          <PileStack
            count={player.Deck?.length ?? 0}
            images={images}
            label="Pioche"
            scale={pileScale}
            position={[rect.maxX - pileW * 0.85, rect.maxY - pileH * 0.8, 1]}
            onClick={
              seat.isMe
                ? () => onViewPile?.({ title: "Pioche", cards: player.Deck ?? [] })
                : undefined
            }
          />
          <PileStack
            count={graveyard.length}
            topCard={graveyard.length > 0 ? graveyard[graveyard.length - 1] : null}
            images={images}
            label="Défausse"
            scale={pileScale}
            position={[rect.maxX - pileW * 2.25, rect.maxY - pileH * 0.8, 1]}
            onClick={() => onViewPile?.({ title: "Défausse", cards: graveyard })}
          />

          {!seat.isMe && (
            <OpponentHand count={player.Hand?.length ?? 0} images={images} zoneRect={rect} />
          )}
        </>
      )}
    </group>
  );
}
