import React, { Component, ErrorInfo, ReactNode, Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

export type TutorStageStatus = "idle" | "diagnosed" | "error" | "verified";

interface HeroOrb3DProps {
  status: TutorStageStatus;
  className?: string;
}

class OrbErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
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

const STATUS_COLOR: Record<TutorStageStatus, string> = {
  idle: "#38bdf8",
  diagnosed: "#d99b43",
  error: "#e5484d",
  verified: "#4cc38a",
};

const DiagnosticCoreMesh: React.FC<{ status: TutorStageStatus }> = ({ status }) => {
  const coreRef = useRef<THREE.Mesh>(null!);
  const outerRingRef = useRef<THREE.Mesh>(null!);
  const innerRingRef = useRef<THREE.Mesh>(null!);

  const accent = STATUS_COLOR[status];

  useFrame((_, delta) => {
    const spinSpeed = status === "verified" ? 1.2 : status === "error" ? 1.8 : 0.65;
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * spinSpeed;
      coreRef.current.rotation.x += delta * (spinSpeed * 0.4);
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * 0.55;
      outerRingRef.current.rotation.x = Math.PI / 3;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.y -= delta * 0.85;
      innerRingRef.current.rotation.z = -Math.PI / 4;
    }
  });

  return (
    <Float speed={2.2} rotationIntensity={0.3} floatIntensity={0.45}>
      <group>
        {/* Inner glowing diagnostic crystal */}
        <mesh ref={coreRef}>
          <octahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color={accent}
            metalness={0.8}
            roughness={0.18}
            emissive={accent}
            emissiveIntensity={status === "verified" ? 0.55 : 0.35}
          />
        </mesh>

        {/* Outer orbital gyroscope ring */}
        <mesh ref={outerRingRef}>
          <torusGeometry args={[1.42, 0.045, 16, 64]} />
          <meshStandardMaterial
            color="#94a3b8"
            metalness={0.9}
            roughness={0.2}
            emissive={accent}
            emissiveIntensity={0.2}
          />
        </mesh>

        {/* Inner orbital ring */}
        <mesh ref={innerRingRef}>
          <torusGeometry args={[1.18, 0.03, 16, 64]} />
          <meshStandardMaterial
            color={accent}
            metalness={0.85}
            roughness={0.22}
            emissive={accent}
            emissiveIntensity={0.4}
          />
        </mesh>
      </group>
    </Float>
  );
};

export const HeroOrb3D: React.FC<HeroOrb3DProps> = ({ status, className = "" }) => {
  const accent = STATUS_COLOR[status];

  return (
    <div
      className={`relative overflow-hidden rounded-[12px] border border-[#eef0f5]/[0.08] bg-[#07080d] ${className}`}
    >
      <OrbErrorBoundary>
        <Canvas
          camera={{ position: [0, 0, 4.2], fov: 40 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
        >
          <ambientLight intensity={0.5} />
          <directionalLight position={[4, 5, 4]} intensity={1.3} />
          <pointLight position={[-3, -2, 3]} intensity={1.4} color={accent} />
          <Suspense fallback={null}>
            <Environment preset="city" />
            <DiagnosticCoreMesh status={status} />
          </Suspense>
          <OrbitControls enableZoom={false} enablePan={false} />
        </Canvas>
      </OrbErrorBoundary>
    </div>
  );
};
