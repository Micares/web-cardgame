import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import cardBackImg from "../assets/CardBack.webp";
import cardFrontImg from "../assets/CardFront.webp";
import placeholderIllustration from "../assets/GoblinTest.webp";
import { FaceDownCard, FaceUpCard, ParallaxGroup } from "./CardMeshes";

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

// Scatters `count` cards toward the four far corners of the scene (one per
// corner, cycling), each with randomized depth/rotation/drift speed, so the
// backdrop looks a little different on every page load without ever
// drifting into the center where the real UI sits.
function randomCardLayout(count) {
  return Array.from({ length: count }, (_, i) => {
    const cornerX = i % 2 === 0 ? -1 : 1;
    const cornerY = i % 4 < 2 ? 1 : -1;
    return {
      pos: [cornerX * randomBetween(4.4, 7), cornerY * randomBetween(2.4, 4), randomBetween(-7, -3)],
      rot: randomBetween(-0.35, 0.35),
      faceDown: Math.random() < 0.5,
      speed: randomBetween(0.5, 1.3),
    };
  });
}

function Scene({ count, opacity, tint, parallaxStrength }) {
  const [backTexture, frontTexture, illustrationTexture] = useTexture([
    cardBackImg,
    cardFrontImg,
    placeholderIllustration,
  ]);

  const cards = useMemo(() => randomCardLayout(count), [count]);

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={0.9} />
      <directionalLight position={[-4, -2, 3]} intensity={0.35} color={tint} />
      <ParallaxGroup strength={parallaxStrength}>
        {cards.map((card, i) =>
          card.faceDown ? (
            <FaceDownCard
              key={i}
              position={card.pos}
              rotationZ={card.rot}
              speed={card.speed}
              texture={backTexture}
              opacity={opacity}
            />
          ) : (
            <FaceUpCard
              key={i}
              position={card.pos}
              rotationZ={card.rot}
              speed={card.speed}
              frontTexture={frontTexture}
              illustrationTexture={illustrationTexture}
              opacity={opacity}
            />
          )
        )}
      </ParallaxGroup>
    </>
  );
}

// Shared ambient 3D backdrop for every full-bleed page: a handful of the
// game's own card art, randomly scattered into the corners and slowly
// floating/parallaxing with the cursor. `count`/`opacity`/`tint` let each
// page tune how present it feels against its own foreground content.
export default function AmbientCardBackground({
  count = 6,
  opacity = 0.35,
  tint = "#7c8fff",
  parallaxStrength = 0.5,
}) {
  return (
    <Canvas
      className="!absolute inset-0"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [0, 0, 8], fov: 40 }}
    >
      <Suspense fallback={null}>
        <Scene count={count} opacity={opacity} tint={tint} parallaxStrength={parallaxStrength} />
      </Suspense>
    </Canvas>
  );
}
