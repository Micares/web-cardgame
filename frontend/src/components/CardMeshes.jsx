import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";

// Same 480x660 aspect ratio as the real .game-card art.
export const CARD_RATIO = 480 / 660;
export const CARD_WIDTH = 1.6;
export const CARD_HEIGHT = CARD_WIDTH / CARD_RATIO;

export function FaceDownCard({ position, rotationZ, speed, texture, opacity = 0.85 }) {
  return (
    <Float speed={speed} rotationIntensity={0.6} floatIntensity={1.4}>
      <mesh position={position} rotation={[0, 0, rotationZ]}>
        <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
        <meshStandardMaterial
          map={texture}
          transparent
          opacity={opacity}
          roughness={0.6}
          metalness={0.05}
          side={THREE.DoubleSide}
        />
      </mesh>
    </Float>
  );
}

export function FaceUpCard({
  position,
  rotationZ,
  speed,
  frontTexture,
  illustrationTexture,
  opacity = 0.9,
}) {
  return (
    <Float speed={speed} rotationIntensity={0.6} floatIntensity={1.4}>
      <group position={position} rotation={[0, 0, rotationZ]}>
        <mesh position={[0, 0.04, -0.001]}>
          <planeGeometry args={[CARD_WIDTH * 0.78, CARD_HEIGHT * 0.68]} />
          <meshStandardMaterial map={illustrationTexture} transparent opacity={opacity - 0.05} />
        </mesh>
        <mesh>
          <planeGeometry args={[CARD_WIDTH, CARD_HEIGHT]} />
          <meshStandardMaterial
            map={frontTexture}
            transparent
            opacity={opacity}
            roughness={0.6}
            metalness={0.05}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </Float>
  );
}

// Slowly rotates its children to follow the pointer, for a subtle sense of depth.
export function ParallaxGroup({ children, strength = 1 }) {
  const group = useRef(null);

  useFrame((state) => {
    if (!group.current) return;
    const targetY = state.pointer.x * 0.25 * strength;
    const targetX = -state.pointer.y * 0.15 * strength;
    group.current.rotation.y += (targetY - group.current.rotation.y) * 0.03;
    group.current.rotation.x += (targetX - group.current.rotation.x) * 0.03;
  });

  return <group ref={group}>{children}</group>;
}
