import React, { Component, ErrorInfo, ReactNode, Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, OrbitControls, Sparkles } from "@react-three/drei";
import * as THREE from "three";

interface MasteryBadge3DProps {
  verified: boolean;
  className?: string;
}

class BadgeErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(_e: Error, _i: ErrorInfo) {}
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const TrophyMesh: React.FC<{ verified: boolean }> = ({ verified }) => {
  const crystalRef = useRef<THREE.Mesh>(null!);
  const ringRef = useRef<THREE.Mesh>(null!);
  const color = verified ? "#4cc38a" : "#d99b43";

  useFrame((_, delta) => {
    if (crystalRef.current) {
      crystalRef.current.rotation.y += delta * (verified ? 1.1 : 0.5);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= delta * 0.7;
      ringRef.current.rotation.x = Math.PI / 2.6;
    }
  });

  return (
    <Float speed={2.4} rotationIntensity={0.25} floatIntensity={0.45}>
      <group>
        <mesh ref={crystalRef}>
          <octahedronGeometry args={[0.85, 0]} />
          <meshStandardMaterial
            color={color}
            metalness={0.85}
            roughness={0.14}
            emissive={color}
            emissiveIntensity={verified ? 0.5 : 0.25}
          />
        </mesh>
        <mesh ref={ringRef}>
          <torusGeometry args={[1.25, 0.04, 16, 64]} />
          <meshStandardMaterial
            color={color}
            metalness={0.9}
            roughness={0.18}
            emissive={color}
            emissiveIntensity={0.35}
          />
        </mesh>
        {verified && (
          <Sparkles count={24} scale={2.8} size={2.2} speed={0.4} color="#4cc38a" />
        )}
      </group>
    </Float>
  );
};

export const MasteryBadge3D: React.FC<MasteryBadge3DProps> = ({
  verified,
  className = "",
}) => {
  const accent = verified ? "#4cc38a" : "#d99b43";
  return (
    <div
      className={`relative overflow-hidden rounded-[10px] border border-[#eef0f5]/[0.08] bg-[#0b0e17] ${className}`}
    >
      <BadgeErrorBoundary>
        <Canvas
          camera={{ position: [0, 0, 3.8], fov: 40 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
        >
          <ambientLight intensity={0.6} />
          <directionalLight position={[4, 5, 4]} intensity={1.4} />
          <pointLight position={[-3, -2, 3]} intensity={1.5} color={accent} />
          <Suspense fallback={null}>
            <Environment preset="city" />
            <TrophyMesh verified={verified} />
          </Suspense>
          <OrbitControls enableZoom={false} enablePan={false} />
        </Canvas>
      </BadgeErrorBoundary>
    </div>
  );
};
