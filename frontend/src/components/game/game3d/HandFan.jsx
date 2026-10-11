import { useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import Card3D from "./Card3D";
import { CARD_H, HAND_CARD_H, OPP_HAND_CARD_H, cardScale } from "../../blueprint/layout";

const FAN_STEP = 0.085;
const FAN_MAX_SPREAD = 0.55;
const PLAYABLE_GLOW = "#4ade80";

function fanTransforms(count, radius) {
  const step = count > 1 ? Math.min(FAN_STEP, FAN_MAX_SPREAD / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i) => {
    const t = (i - (count - 1) / 2) * step;
    return {
      position: [Math.sin(t) * radius, (Math.cos(t) - 1) * radius, i * 0.03],
      rotationZ: -t,
    };
  });
}

// The local player's hand: a fan of face-up cards pinned to the bottom edge
// of the screen. Hovering lifts a card; pressing and dragging a playable
// card starts the play-to-zone drag, while a press released in place (no
// drag) reports a plain click, e.g. to enlarge the card (both handled by
// GameScene, which tells drag from click apart via a move threshold).
export function LocalHand({cards = [],images,canPlay,mana,onCardPress,draggingIndex,forceGlow = null,}) {
  const viewport = useThree((s) => s.viewport);
  const [hovered, setHovered] = useState(null);
  useCursor(hovered != null && (forceGlow != null || (canPlay && draggingIndex == null)), "pointer");

  const scale = cardScale(viewport.height, HAND_CARD_H);
  const cardH = scale * CARD_H;
  const radius = viewport.height * 0.85;
  const layout = useMemo(() => fanTransforms(cards.length, radius), [cards.length, radius]);
  const baseY = -viewport.height / 2 + cardH * 0.4;

  return (
    <group position={[0, baseY, 8]}>
      {cards.map((card, i) => {
        if (i === draggingIndex) return null;
        const affordable = (card.mana_cost ?? 0) <= mana;
        const playable = canPlay && affordable;
        const isHovered = hovered === i && draggingIndex == null;
        const base = layout[i];
        const lift = isHovered
          ? viewport.height * 0.065
          : playable || forceGlow
            ? viewport.height * 0.03
            : 0;
        return (
          <Card3D
            key={`${card.id}-${i}`}
            card={card}
            images={images}
            position={[
              base.position[0],
              base.position[1] + lift,
              base.position[2] + (isHovered ? 2 : 0),
            ]}
            rotation={[0, 0, isHovered ? 0 : base.rotationZ]}
            scale={isHovered ? scale * 1.28 : scale}
            glowColor={forceGlow ?? (playable ? PLAYABLE_GLOW : null)}
            dimmed={false}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHovered(i);
            }}
            onPointerOut={() => setHovered((prev) => (prev === i ? null : prev))}
            onPointerDown={(e) => {
              e.stopPropagation();
              setHovered(null);
              onCardPress(i, card, e, playable);
            }}
          />
        );
      })}
    </group>
  );
}

// An opponent's hand: a small face-down fan poking down from the top edge of
// their zone. Count is deliberately not displayed — the fan itself tells.
export function OpponentHand({ count = 0, images, zoneRect }) {
  const viewport = useThree((s) => s.viewport);
  const scale = cardScale(viewport.height, OPP_HAND_CARD_H);
  const cardH = scale * CARD_H;
  const radius = viewport.height * 0.5;
  const layout = useMemo(() => fanTransforms(count, radius), [count, radius]);

  return (
    <group position={[zoneRect.cx, zoneRect.maxY - cardH * 0.62, 3]}>
      {layout.map((t, i) => (
        <Card3D
          key={i}
          images={images}
          faceDown
          position={[t.position[0], -t.position[1], t.position[2]]}
          rotation={[0, 0, -t.rotationZ]}
          scale={scale}
        />
      ))}
    </group>
  );
}
