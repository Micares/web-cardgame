import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import cardBackImg from "../assets/CardBack.webp";
import cardFrontImg from "../assets/CardFront.webp";
import placeholderIllustration from "../assets/GoblinTest.webp";
import { FaceDownCard, FaceUpCard, ParallaxGroup } from "./CardMeshes";

// Sparser than the auth page background, and pushed toward the corners so it
// stays out of the way of the guild board content sitting on top of it.
const CARD_LAYOUT = [
  { pos: [-6, 3.4, -5], rot: -0.25, faceDown: true, speed: 0.7 },
  { pos: [6.4, -3, -5], rot: 0.3, faceDown: true, speed: 0.6 },
  { pos: [-6.6, -3.2, -6], rot: 0.2, faceDown: false, speed: 0.5 },
  { pos: [6.2, 3.6, -6], rot: -0.2, faceDown: false, speed: 0.65 },
];

function Scene() {
  const [backTexture, frontTexture, illustrationTexture] = useTexture([
    cardBackImg,
    cardFrontImg,
    placeholderIllustration,
  ]);

  const cards = useMemo(() => CARD_LAYOUT, []);

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={0.9} />
      <directionalLight position={[-4, -2, 3]} intensity={0.35} color="#d9a066" />
      <ParallaxGroup strength={0.4}>
        {cards.map((card, i) =>
          card.faceDown ? (
            <FaceDownCard
              key={i}
              position={card.pos}
              rotationZ={card.rot}
              speed={card.speed}
              texture={backTexture}
              opacity={0.35}
            />
          ) : (
            <FaceUpCard
              key={i}
              position={card.pos}
              rotationZ={card.rot}
              speed={card.speed}
              frontTexture={frontTexture}
              illustrationTexture={illustrationTexture}
              opacity={0.35}
            />
          )
        )}
      </ParallaxGroup>
    </>
  );
}

// Faint ambient backdrop for the home page: a few cards drifting in the far
// corners so the guild board content stays fully legible in the center.
export default function HomeGuildBackground() {
  return (
    <Canvas
      className="!absolute inset-0"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 0, 8], fov: 40 }}
    >
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  );
}
