import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { AdditiveBlending, QuadraticBezierCurve3, Vector3 } from "three";

const CURVE_SEGMENTS = 28;
const DASH_SPEED = 1.4;

// A curved, glowing "energy" arrow from `from` to `to` (each an [x, y, z]
// world-space point) - shows which creature a targeted effect will hit, and
// which blocker is assigned to which attacker during combat.
export default function Arrow3D({ from, to, color = "#f87171" }) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  // Hooks below must run every render regardless, so the "too short to draw"
  // case is handled as a late `if (!valid) return null` instead of an early
  // return before them.
  const valid = length >= 4;

  const baseAngle = Math.atan2(dy, dx);
  const headLength = Math.min(20, length * 0.3);
  const headWidth = headLength * 0.7;

  // Gentle outward bow instead of a dead-straight ruler line
  const bow = Math.min(length * 0.14, 26);
  const midX = (from[0] + to[0]) / 2 - Math.sin(baseAngle) * bow;
  const midY = (from[1] + to[1]) / 2 + Math.cos(baseAngle) * bow;
  const midZ = (from[2] + to[2]) / 2;

  const curve = useMemo(
    () =>
      new QuadraticBezierCurve3(
        new Vector3(from[0], from[1], from[2]),
        new Vector3(midX, midY, midZ),
        new Vector3(to[0], to[1], to[2])
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- primitive coords, not the array refs
    [from[0], from[1], from[2], to[0], to[1], to[2], midX, midY, midZ]
  );

  const shaftFraction = Math.max(0, 1 - headLength / curve.getLength());
  const shaftPoints = useMemo(
    () => curve.getPoints(CURVE_SEGMENTS).slice(0, Math.round(CURVE_SEGMENTS * shaftFraction) + 1),
    [curve, shaftFraction]
  );
  const tipPoint = curve.getPointAt(shaftFraction);
  const tangent = curve.getTangentAt(shaftFraction);
  const tipAngle = Math.atan2(tangent.y, tangent.x);
  const headCenter = [
    tipPoint.x + (tangent.x * headLength) / 2,
    tipPoint.y + (tangent.y * headLength) / 2,
    to[2],
  ];
  const headRotation = [0, 0, tipAngle - Math.PI / 2];
  const dashRef = useRef();
  useFrame((_, delta) => {
    if (valid && dashRef.current?.material) {
      dashRef.current.material.dashOffset -= delta * DASH_SPEED;
    }
  });

  if (!valid) return null;

  return (
    <group renderOrder={10}>
      <Line
        points={shaftPoints}
        color={color}
        lineWidth={8}
        transparent
        opacity={0.22}
        depthTest={false}
        blending={AdditiveBlending}
      />
      <Line
        ref={dashRef}
        points={shaftPoints}
        color={color}
        lineWidth={2.5}
        transparent
        opacity={1}
        depthTest={false}
        blending={AdditiveBlending}
        dashed
        dashSize={5}
        gapSize={3.5}
      />

      <mesh position={headCenter} rotation={headRotation} scale={1.8} renderOrder={10}>
        <coneGeometry args={[headWidth / 2, headLength, 4]} />
        <meshBasicMaterial color={color} transparent opacity={0.25} depthTest={false} blending={AdditiveBlending} />
      </mesh>
      <mesh position={headCenter} rotation={headRotation} renderOrder={11}>
        <coneGeometry args={[headWidth / 2, headLength, 4]} />
        <meshBasicMaterial color={color} transparent opacity={1} depthTest={false} blending={AdditiveBlending} />
      </mesh>
    </group>
  );
}
