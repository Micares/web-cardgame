import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Float, MeshDistortMaterial } from "@react-three/drei";

function LogoMesh() {
  return (
    <Float speed={2} rotationIntensity={1.1} floatIntensity={0.5}>
      <mesh rotation={[0.5, 0.6, 0]}>
        <icosahedronGeometry args={[1, 0]} />
        <MeshDistortMaterial
          color="#818cf8"
          emissive="#4338ca"
          emissiveIntensity={0.35}
          roughness={0.25}
          metalness={0.6}
          distort={0.15}
          speed={1.5}
        />
      </mesh>
    </Float>
  );
}

export default function GameLogo3D({ size = 40, className = "" }) {
  return (
    <div className={`flex-shrink-0 ${className}`} style={{ width: size, height: size }}>
      <Canvas dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0, 3], fov: 35 }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[2, 3, 4]} intensity={1.1} />
        <directionalLight position={[-2, -1, 2]} intensity={0.5} color="#f6ad55" />
        <Suspense fallback={null}>
          <LogoMesh />
        </Suspense>
      </Canvas>
    </div>
  );
}
