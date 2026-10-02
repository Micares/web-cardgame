import { useMemo, useState } from "react";
import { Html, useCursor } from "@react-three/drei";
import { CARD_W, CARD_H } from "../../blueprint/layout";
import { getCardFrontTexture, getCardBackTexture } from "../../blueprint/cardTextures";

// A pile of cards (pioche / défausse) drawn flat, screen-aligned: a couple of
// offset dark planes fake the stack depth, the top face shows a card back for
// the deck or the last discarded card for the graveyard.
export default function PileStack({
  count = 0,
  topCard = null,
  images,
  label,
  scale,
  position,
  onClick,
}) {
  const topTexture = useMemo(
    () => (topCard ? getCardFrontTexture(topCard, images) : getCardBackTexture(images)),
    [topCard, images]
  );
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && !!onClick);

  return (
    <group
      position={position}
      scale={scale}
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
      onPointerOver={
        onClick
          ? (e) => {
              e.stopPropagation();
              setHovered(true);
            }
          : undefined
      }
      onPointerOut={onClick ? () => setHovered(false) : undefined}
    >
      {count > 0 ? (
        <>
          <mesh position={[0.06, -0.06, -0.06]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshBasicMaterial color="#131110" transparent opacity={0.9} />
          </mesh>
          <mesh position={[0.03, -0.03, -0.03]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshBasicMaterial color="#221d1a" transparent opacity={0.95} />
          </mesh>
          <mesh>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshBasicMaterial map={topTexture} transparent alphaTest={0.08} />
          </mesh>
        </>
      ) : (
        <mesh>
          <planeGeometry args={[CARD_W, CARD_H]} />
          <meshBasicMaterial color="#0f0d0c" transparent opacity={0.45} />
        </mesh>
      )}
      <Html
        center
        position={[0, -CARD_H / 2 - 0.16, 0]}
        zIndexRange={[14, 0]}
        style={{ pointerEvents: "none" }}
      >
        <p className="whitespace-nowrap text-[0.66rem] text-white/55">{label}</p>
      </Html>
    </group>
  );
}
