import { useMemo } from "react";
import { Html } from "@react-three/drei";
import { CARD_W, CARD_H } from "./layout";
import { getCardFrontTexture, getCardBackTexture } from "../blueprint/cardTextures";

// A pile of cards (pioche / défausse) drawn flat, screen-aligned: a couple of
// offset dark planes fake the stack depth, the top face shows a card back for
// the deck or the last discarded card for the graveyard. The count sits in a
// chip under the pile.
export default function PileStack({ count = 0, topCard = null, images, label, scale, position }) {
  const topTexture = useMemo(
    () => (topCard ? getCardFrontTexture(topCard, images) : getCardBackTexture(images)),
    [topCard, images]
  );

  return (
    <group position={position} scale={scale}>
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
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="rounded-full border border-neutral-950 bg-indigo-500 px-1.5 py-0.5 text-[0.65rem] font-bold leading-none text-white">
            {count}
          </span>
          <p className="text-[0.66rem] text-white/55">{label}</p>
        </div>
      </Html>
    </group>
  );
}
