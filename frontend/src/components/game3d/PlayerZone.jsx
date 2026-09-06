import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, useCursor } from "@react-three/drei";
import * as THREE from "three";
import Card3D from "./Card3D";
import PileStack from "./PileStack";
import { OpponentHand } from "./HandFan";
import {
  CARD_W,
  CARD_H,
  BOARD_CARD_H,
  PILE_CARD_H,
  cardScale,
  zoneToWorld,
  zoneFractionToWorld,
} from "./layout";
import { getGlowTexture } from "../blueprint/cardTextures";

const ENGAGED_TILT = -Math.PI / 15;

// One player's screen zone (their playmat): a full-bleed tinted rectangle
// with their board cards, deck/graveyard piles and — for opponents — their
// face-down hand. The local player's cards sit wherever they were dropped
// (free placement, stored as zone fractions); opponents' cards auto-flow in a
// centered row since the server doesn't sync positions.
export default function PlayerZone({
  seat,
  player,
  images,
  isTurnPlayer = false,
  selectable = false,
  selectedIds = [],
  selectableIds = null,
  selectionColor = "#4ade80",
  badges,
  onToggleCard,
  onCardPointerDown,
  onHoverCard,
  positions = {},
  movingCardId = null,
  dropState = "none", // none | ready | hover
  targetable = false,
  onTarget,
  onCardClick,
  onViewPile,
}) {
  const viewport = useThree((s) => s.viewport);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [zoneHovered, setZoneHovered] = useState(false);
  const haloMaterial = useRef(null);
  const glowTexture = useMemo(() => getGlowTexture(), []);

  const eliminated = (player.Life ?? 0) <= 0;
  const rect = zoneToWorld(seat.zone, viewport);
  const scale = cardScale(viewport.height, BOARD_CARD_H);
  const cardW = scale * CARD_W;
  const cardH = scale * CARD_H;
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
  const graveyard = player.Graveyard ?? [];
  const rowSpacing =
    cards.length > 1 ? Math.min(cardW + 12, (rect.w - cardW - 24) / (cards.length - 1)) : 0;

  const bgColor = eliminated ? "#3a3a3a" : seat.isMe ? "#6366f1" : "#f43f5e";
  const borderColor = isTurnPlayer && !eliminated ? "#818cf8" : "#ffffff";
  const borderOpacity = isTurnPlayer && !eliminated ? 0.35 : 0.1;

  function cardWorldPosition(card, index) {
    if (seat.isMe) {
      const stored = positions[card.instance_id];
      const fx = stored?.fx ?? 0.5;
      const fy = stored?.fy ?? 0.72;
      const { x, y } = zoneFractionToWorld(fx, fy, rect);
      return { x, y, z: 2 + (stored?.order ?? 0) * 0.01 };
    }
    return {
      x: rect.cx + (index - (cards.length - 1) / 2) * rowSpacing,
      y: rect.cy - cardH * 0.1,
      z: 2 + index * 0.01,
    };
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

      {!eliminated && cards.map((card, i) => {
        if (card.instance_id === movingCardId) return null;
        const pos = cardWorldPosition(card, i);
        const selected = selectedIds.includes(card.instance_id);
        const cardSelectable =
          selectable && (selectableIds == null || selectableIds.includes(card.instance_id));
        const hovered = hoveredCard === card.instance_id && (selectable || seat.isMe);
        return (
          <group key={card.instance_id}>
            <Card3D
              card={card}
              images={images}
              position={[pos.x, pos.y, pos.z + (hovered ? 0.5 : 0)]}
              rotation={[0, 0, card.engaged === false ? ENGAGED_TILT : 0]}
              scale={hovered ? scale * 1.05 : scale}
              glowColor={selected ? selectionColor : null}
              dimmed={card.engaged === false}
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
            {badges?.[card.instance_id] && (
              <Html
                center
                position={[pos.x, pos.y + cardH / 2 + 12, 5]}
                zIndexRange={[16, 0]}
                style={{ pointerEvents: "none" }}
              >
                <span className="max-w-[150px] truncate whitespace-nowrap rounded-full border border-indigo-400/40 bg-indigo-500/20 px-2 py-0.5 text-[0.68rem] text-indigo-100 backdrop-blur-sm">
                  {badges[card.instance_id]}
                </span>
              </Html>
            )}
          </group>
        );
      })}

      {/* Pioche + défausse in the zone's top-right corner. For the local
          player that's next to the screen midline, clear of both the hand fan
          and the DOM action buttons in the bottom-right corner. Own deck can
          be inspected (it's your own information); an opponent's deck
          order/contents must stay hidden, so it gets no onClick and the pile
          just sits there showing only its count. */}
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
