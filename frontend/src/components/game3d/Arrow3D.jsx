import { Line } from "@react-three/drei";

// A straight arrow from `from` to `to` (each an [x, y, z] world-space point)
// - used to show which creature a targeted effect will hit, and which
// blocker is assigned to which attacker during combat.
export default function Arrow3D({ from, to, color = "#f87171" }) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  if (length < 4) return null;

  const angle = Math.atan2(dy, dx);
  const headLength = Math.min(26, length * 0.35);
  const headWidth = headLength * 0.75;
  const shaftEnd = [to[0] - Math.cos(angle) * headLength, to[1] - Math.sin(angle) * headLength, to[2]];
  const headCenter = [
    shaftEnd[0] + (Math.cos(angle) * headLength) / 2,
    shaftEnd[1] + (Math.sin(angle) * headLength) / 2,
    to[2],
  ];

  return (
    <group renderOrder={10}>
      <Line
        points={[from, shaftEnd]}
        color={color}
        lineWidth={3}
        transparent
        opacity={0.9}
        depthTest={false}
      />
      <mesh position={headCenter} rotation={[0, 0, angle - Math.PI / 2]}>
        <coneGeometry args={[headWidth / 2, headLength, 12]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} depthTest={false} />
      </mesh>
    </group>
  );
}
