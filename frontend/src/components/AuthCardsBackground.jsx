import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, useTexture } from "@react-three/drei";
import * as THREE from "three";
import cardBackImg from "../assets/CardBack.webp";
import cardFrontImg from "../assets/CardFront.webp";
import placeholderIllustration from "../assets/GoblinTest.webp";

// Same 480x660 aspect ratio as the real .game-card art.
const CARD_RATIO = 480 / 660;
const CARD_WIDTH = 1.6;
const CARD_HEIGHT = CARD_WIDTH / CARD_RATIO;

const CARD_LAYOUT = [
  { pos: [-4.4, 1.6, -2], rot: -0.3, faceDown: true, speed: 1.1 },
  { pos: [-3, -2.2, -4], rot: 0.25, faceDown: false, speed: 0.8 },
  { pos: [4.6, 2, -3], rot: 0.35, faceDown: true, speed: 1.3 },
  { pos: [3.6, -1.8, -1.5], rot: -0.2, faceDown: false, speed: 0.9 },
  { pos: [0, 3.1, -5], rot: 0.15, faceDown: true, speed: 1 },
  { pos: [-5.6, -0.4, -5], rot: -0.15, faceDown: true, speed: 0.7 },
  { pos: [5.8, 0.2, -4.5], rot: 0.2, faceDown: false, speed: 1.2 },
  { pos: [1.2, -3.2, -3], rot: -0.3, faceDown: true, speed: 0.85 },
];

function FaceDownCard({ position, rotationZ, speed, texture }) {
  return (
    <Float speed={speed} rotationIntensity={0.6} floatIntensity={1.4}>
      <mesh position={position} rotation={[0, 0, rotationZ]}>
        <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
        <meshStandardMaterial
          map={texture}
          transparent
          opacity={0.85}
          roughness={0.6}
          metalness={0.05}
          side={THREE.DoubleSide}
        />
      </mesh>
    </Float>
  );
}

function FaceUpCard({ position, rotationZ, speed, frontTexture, illustrationTexture }) {
  return (
    <Float speed={speed} rotationIntensity={0.6} floatIntensity={1.4}>
      <group position={position} rotation={[0, 0, rotationZ]}>
        <mesh position={[0, 0.04, -0.001]}>
          <planeGeometry args={[CARD_WIDTH * 0.78, CARD_HEIGHT * 0.68]} />
          <meshStandardMaterial map={illustrationTexture} transparent opacity={0.85} />
        </mesh>
        <mesh>
          <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
          <meshStandardMaterial
            map={frontTexture}
            transparent
            opacity={0.9}
            roughness={0.6}
            metalness={0.05}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </Float>
  );
}

function ParallaxGroup({ children }) {
  const group = useRef(null);

  useFrame((state) => {
    if (!group.current) return;
    const targetY = state.pointer.x * 0.25;
    const targetX = -state.pointer.y * 0.15;
    group.current.rotation.y += (targetY - group.current.rotation.y) * 0.03;
    group.current.rotation.x += (targetX - group.current.rotation.x) * 0.03;
  });

  return <group ref={group}>{children}</group>;
}

function Scene() {
  const [backTexture, frontTexture, illustrationTexture] = useTexture([
    cardBackImg,
    cardFrontImg,
    placeholderIllustration,
  ]);

  const cards = useMemo(() => CARD_LAYOUT, []);

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 4, 5]} intensity={1.1} />
      <directionalLight position={[-4, -2, 3]} intensity={0.4} color="#7c8fff" />
      <ParallaxGroup>
        {cards.map((card, i) =>
          card.faceDown ? (
            <FaceDownCard
              key={i}
              position={card.pos}
              rotationZ={card.rot}
              speed={card.speed}
              texture={backTexture}
            />
          ) : (
            <FaceUpCard
              key={i}
              position={card.pos}
              rotationZ={card.rot}
              speed={card.speed}
              frontTexture={frontTexture}
              illustrationTexture={illustrationTexture}
            />
          )
        )}
      </ParallaxGroup>
    </>
  );
}

// Ambient 3D backdrop for the auth page: the game's own card art, slowly floating
// and drifting toward the cursor for a subtle sense of depth.
export default function AuthCardsBackground() {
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
