import React, { Component, ErrorInfo, ReactNode, Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, Html, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

interface MemoryTrace3DProps {
  topicId: string;
  stepIndex: number;
  stepLabel: string;
  stepState: string;
  isError: boolean;
  isFixedMode: boolean;
}

class WebGLErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Graceful fallback if WebGL context cannot be created
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full items-center justify-center text-[12px] font-mono text-[#8d96aa]">
          3D WebGL preview unavailable in this browser context
        </div>
      );
    }
    return this.props.children;
  }
}

const COLORS = {
  sky: "#38bdf8",
  emerald: "#4cc38a",
  crimson: "#e5484d",
  amber: "#d99b43",
  slate: "#1e2433",
  steel: "#2d3548",
};

/**
 * 3D Circular Linked List Visualization
 */
const CircularLinkedListScene: React.FC<{
  stepIndex: number;
  isError: boolean;
  isFixedMode: boolean;
  onSelectNode: (info: string) => void;
}> = ({ stepIndex, isError, isFixedMode, onSelectNode }) => {
  const ringRef = useRef<THREE.Group>(null!);
  const statusColor = isError ? COLORS.crimson : isFixedMode ? COLORS.emerald : COLORS.sky;

  const showNewNode = stepIndex >= 1 || isFixedMode;

  const nodes = useMemo(() => {
    if (!showNewNode) {
      return [
        { id: "10", tag: "HEAD", role: "Current head node (10 -> 20)", pos: [-1.8, 0.15, 0.25] as [number, number, number] },
        { id: "20", tag: "NODE 2", role: "Middle node (20 -> 30)", pos: [0, 0.8, -0.25] as [number, number, number] },
        { id: "30", tag: "TAIL", role: "Tail node (30.next -> HEAD)", pos: [1.8, 0.15, 0.25] as [number, number, number] },
      ];
    }
    return [
      { id: "5", tag: isError || isFixedMode ? "HEAD (NEW)" : "NEW", role: "Newly allocated node (5.next -> 10)", pos: [-2.45, -0.25, 0.35] as [number, number, number] },
      { id: "10", tag: isError || isFixedMode ? "OLD HEAD" : "HEAD", role: "Previous head (10.next -> 20)", pos: [-1.35, 0.95, -0.15] as [number, number, number] },
      { id: "20", tag: "NODE 2", role: "Middle node (20.next -> 30)", pos: [1.35, 0.7, -0.15] as [number, number, number] },
      { id: "30", tag: "TAIL", role: isError ? "Tail STILL points to 10 (Skipped 5!)" : "Tail relinked cleanly to HEAD (5)", pos: [2.45, -0.25, 0.35] as [number, number, number] },
    ];
  }, [showNewNode, isError, isFixedMode]);

  useFrame((state, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.45) * 0.08;
      ringRef.current.position.y = -0.25 + Math.sin(state.clock.elapsedTime * 1.1) * 0.035 * (1 + delta * 0);
    }
  });

  const activeNodeIdx = Math.min(stepIndex, nodes.length - 1);

  return (
    <group ref={ringRef} position={[0, -0.25, 0]}>
      {nodes.map((node, idx) => {
        const isTail = idx === nodes.length - 1;
        const isTarget = idx === activeNodeIdx || (isError && isTail);
        const nodeColor =
          isError && isTail
            ? COLORS.crimson
            : idx === 0 && showNewNode
              ? isFixedMode
                ? COLORS.emerald
                : COLORS.sky
              : isTarget
                ? statusColor
                : COLORS.steel;
        return (
          <group key={node.id} position={node.pos}>
            <mesh
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                onSelectNode(`${node.tag} (${node.id}): ${node.role}`);
              }}
              onPointerOver={() => {
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                document.body.style.cursor = "auto";
              }}
            >
              <boxGeometry args={[0.8, 0.6, 0.58]} />
              <meshStandardMaterial
                color={nodeColor}
                metalness={0.65}
                roughness={0.25}
                emissive={isTarget || (idx === 0 && showNewNode) ? nodeColor : "#000000"}
                emissiveIntensity={isTarget || (idx === 0 && showNewNode) ? 0.35 : 0}
              />
            </mesh>
            <Html position={[0, 0.5, 0]} center distanceFactor={8}>
              <div className="pointer-events-none select-none whitespace-nowrap rounded border border-white/15 bg-[#07080d]/90 px-1.5 py-0.5 font-mono text-[10px] text-[#eef0f5] shadow">
                {node.tag}: {node.id}
              </div>
            </Html>
          </group>
        );
      })}

      {/* Sequential forward links */}
      {nodes.slice(0, -1).map((node, idx) => (
        <Line
          key={`link-${node.id}`}
          points={[node.pos, nodes[idx + 1].pos]}
          color={COLORS.sky}
          lineWidth={2.5}
        />
      ))}

      {/* tail.next pointer: stale link to 10 (skipping 5!) vs circular loop back to new HEAD (5) */}
      {isError && showNewNode ? (
        <group>
          <Line
            points={[
              [2.25, -0.5, 0.35],
              [0.9, -0.95, 0.3],
              [-0.85, 0.52, -0.25],
            ]}
            color={COLORS.crimson}
            lineWidth={3}
            dashed
            dashSize={0.14}
            gapSize={0.08}
          />
          <Html position={[0.7, -1.12, 0.3]} center distanceFactor={8}>
            <div className="pointer-events-none select-none whitespace-nowrap rounded border border-[#e5484d]/50 bg-[#e5484d]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#fca5a5]">
              BUG: 30.next → 10 (Skipped 5!)
            </div>
          </Html>
        </group>
      ) : (
        <group>
          <Line
            points={[
              [nodes[nodes.length - 1].pos[0], nodes[nodes.length - 1].pos[1] - 0.3, nodes[nodes.length - 1].pos[2]],
              [0.95, -0.95, 0.35],
              [-0.95, -0.95, 0.35],
              [nodes[0].pos[0], nodes[0].pos[1] - 0.3, nodes[0].pos[2]],
            ]}
            color={isFixedMode ? COLORS.emerald : COLORS.sky}
            lineWidth={3}
          />
          <Html position={[0, -1.18, 0.35]} center distanceFactor={8}>
            <div
              className={`pointer-events-none select-none whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                isFixedMode
                  ? "border-[#4cc38a]/50 bg-[#4cc38a]/20 text-[#86efac]"
                  : "border-[#38bdf8]/40 bg-[#38bdf8]/15 text-[#7dd3fc]"
              }`}
            >
              tail.next → HEAD ({nodes[0].id})
            </div>
          </Html>
        </group>
      )}
    </group>
  );
};

/**
 * 3D Binary Search Array & Pointer Visualization
 */
const BinarySearchScene: React.FC<{
  stepIndex: number;
  isError: boolean;
  isFixedMode: boolean;
}> = ({ stepIndex, isError, isFixedMode }) => {
  const values = useMemo(() => [2, 5, 8, 12, 16, 23, 38], []);
  const lowRef = useRef<THREE.Mesh>(null!);
  const midRef = useRef<THREE.Mesh>(null!);
  const highRef = useRef<THREE.Mesh>(null!);

  // Compute step-dependent pointer indices
  const [lowIdx, midIdx, highIdx] = useMemo(() => {
    if (isError) {
      return stepIndex === 0 ? [0, 3, 6] : [4, 3, 6]; // Stuck / overflowed mid
    }
    if (stepIndex === 0) return [0, 3, 6];
    if (stepIndex === 1) return [4, 5, 6];
    return [5, 5, 5]; // Found 23 at index 5
  }, [stepIndex, isError]);

  const toX = (idx: number) => (idx - 3) * 0.85;

  useFrame((_, delta) => {
    const speed = Math.min(1, delta * 8);
    if (lowRef.current) lowRef.current.position.x = THREE.MathUtils.lerp(lowRef.current.position.x, toX(lowIdx), speed);
    if (midRef.current) midRef.current.position.x = THREE.MathUtils.lerp(midRef.current.position.x, toX(midIdx), speed);
    if (highRef.current) highRef.current.position.x = THREE.MathUtils.lerp(highRef.current.position.x, toX(highIdx), speed);
  });

  return (
    <group position={[0, -0.1, 0]}>
      {values.map((val, idx) => {
        const inRange = idx >= lowIdx && idx <= highIdx;
        const isMid = idx === midIdx;
        const color =
          isMid && isError
            ? COLORS.crimson
            : isMid && isFixedMode
              ? COLORS.emerald
              : isMid
                ? COLORS.sky
                : inRange
                  ? COLORS.steel
                  : "#131722";
        return (
          <group key={val} position={[toX(idx), 0, 0]}>
            <mesh>
              <boxGeometry args={[0.7, isMid ? 0.85 : 0.65, 0.6]} />
              <meshStandardMaterial
                color={color}
                metalness={0.6}
                roughness={0.28}
                emissive={isMid ? color : "#000000"}
                emissiveIntensity={isMid ? 0.35 : 0}
              />
            </mesh>
            <Html position={[0, 0, 0.36]} center distanceFactor={8}>
              <div className="pointer-events-none select-none font-mono text-[11px] font-bold text-[#eef0f5]">
                {val}
              </div>
            </Html>
          </group>
        );
      })}

      {/* Pointer Markers */}
      <mesh ref={lowRef} position={[toX(lowIdx), -0.8, 0]}>
        <coneGeometry args={[0.16, 0.35, 4]} />
        <meshStandardMaterial color={COLORS.sky} emissive={COLORS.sky} emissiveIntensity={0.4} />
      </mesh>
      <mesh ref={midRef} position={[toX(midIdx), 0.9, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.18, 0.38, 4]} />
        <meshStandardMaterial
          color={isError ? COLORS.crimson : COLORS.emerald}
          emissive={isError ? COLORS.crimson : COLORS.emerald}
          emissiveIntensity={0.6}
        />
      </mesh>
      <mesh ref={highRef} position={[toX(highIdx), -0.8, 0.25]}>
        <coneGeometry args={[0.16, 0.35, 4]} />
        <meshStandardMaterial color={COLORS.amber} emissive={COLORS.amber} emissiveIntensity={0.4} />
      </mesh>

      <Html position={[toX(midIdx), 1.35, 0]} center distanceFactor={8}>
        <div
          className={`pointer-events-none select-none whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
            isError
              ? "border-[#e5484d]/50 bg-[#e5484d]/20 text-[#fca5a5]"
              : "border-[#4cc38a]/50 bg-[#4cc38a]/20 text-[#86efac]"
          }`}
        >
          mid[{midIdx}] {isError ? "overflow / stuck" : isFixedMode ? "= 23 ✓" : ""}
        </div>
      </Html>
    </group>
  );
};

/**
 * 3D Stack / Recursion Vertical Tower Visualization
 */
const StackTowerScene: React.FC<{
  topicId: string;
  stepIndex: number;
  isError: boolean;
  isFixedMode: boolean;
}> = ({ topicId, stepIndex, isError, isFixedMode }) => {
  const groupRef = useRef<THREE.Group>(null!);
  const isRecursion = topicId === "recursion-base";

  const frames = useMemo(() => {
    if (isRecursion) {
      if (isError) return ["fact(3)", "fact(2)", "fact(1)", "fact(-1) ∞"];
      return stepIndex < 2 ? ["fact(3)", "fact(2)", "fact(1)"] : ["fact(3)=6", "fact(2)=2", "fact(1)=1"];
    }
    if (isError) return ["push(5)", "push(3)", "3 - 5 = -2 !"];
    return stepIndex < 2 ? ["push(5)", "push(3)"] : ["5 - 3 = 2 ✓"];
  }, [isRecursion, isError, stepIndex]);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.18;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.85, 0]}>
      {/* Base Platform */}
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[1.35, 1.45, 0.15, 24]} />
        <meshStandardMaterial color="#181d29" metalness={0.8} roughness={0.3} />
      </mesh>

      {frames.map((label, idx) => {
        const isTop = idx === frames.length - 1;
        const color =
          isTop && isError
            ? COLORS.crimson
            : isTop && isFixedMode
              ? COLORS.emerald
              : isTop
                ? COLORS.sky
                : COLORS.steel;
        return (
          <group key={`${label}-${idx}`} position={[0, idx * 0.62 + 0.15, 0]}>
            <mesh>
              <boxGeometry args={[1.9, 0.48, 0.9]} />
              <meshStandardMaterial
                color={color}
                metalness={0.6}
                roughness={0.25}
                emissive={isTop ? color : "#000000"}
                emissiveIntensity={isTop ? 0.35 : 0}
              />
            </mesh>
            <Html position={[0, 0, 0.52]} center distanceFactor={8}>
              <div className="pointer-events-none select-none whitespace-nowrap font-mono text-[11px] font-semibold text-[#eef0f5]">
                {label}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
};

/**
 * Fallback / Custom Code Diagnostic Core
 */
const GenericTraceCore: React.FC<{ isError: boolean; isFixedMode: boolean }> = ({
  isError,
  isFixedMode,
}) => {
  const coreRef = useRef<THREE.Mesh>(null!);
  const color = isError ? COLORS.crimson : isFixedMode ? COLORS.emerald : COLORS.sky;

  useFrame((_, delta) => {
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.7;
      coreRef.current.rotation.x += delta * 0.35;
    }
  });

  return (
    <Float speed={2} rotationIntensity={0.4} floatIntensity={0.6}>
      <mesh ref={coreRef}>
        <icosahedronGeometry args={[1.05, 1]} />
        <meshStandardMaterial
          color={color}
          metalness={0.75}
          roughness={0.2}
          wireframe
          emissive={color}
          emissiveIntensity={0.4}
        />
      </mesh>
    </Float>
  );
};

export const MemoryTrace3D: React.FC<MemoryTrace3DProps> = ({
  topicId,
  stepIndex,
  stepLabel,
  isError,
  isFixedMode,
}) => {
  const [selectedNodeInfo, setSelectedNodeInfo] = useState<string | null>(null);

  const renderScene = () => {
    if (topicId === "circular-linked-list") {
      return (
        <CircularLinkedListScene
          stepIndex={stepIndex}
          isError={isError}
          isFixedMode={isFixedMode}
          onSelectNode={setSelectedNodeInfo}
        />
      );
    }
    if (topicId === "binary-search") {
      return (
        <BinarySearchScene
          stepIndex={stepIndex}
          isError={isError}
          isFixedMode={isFixedMode}
        />
      );
    }
    if (topicId === "postfix-stack" || topicId === "recursion-base") {
      return (
        <StackTowerScene
          topicId={topicId}
          stepIndex={stepIndex}
          isError={isError}
          isFixedMode={isFixedMode}
        />
      );
    }
    return <GenericTraceCore isError={isError} isFixedMode={isFixedMode} />;
  };

  return (
    <div className="relative mb-3 h-[230px] w-full overflow-hidden rounded-[8px] border border-[#eef0f5]/[0.08] bg-[#06080f]">
      <div className="pointer-events-none absolute left-2.5 top-2 z-10 flex items-center gap-2 rounded bg-[#07080d]/80 px-2 py-0.5 font-mono text-[11px] text-[#8d96aa] backdrop-blur">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isError ? "bg-[#e5484d]" : isFixedMode ? "bg-[#4cc38a]" : "bg-[#38bdf8]"
          }`}
        />
        <span>R3F 3D Memory Stage · {stepLabel}</span>
      </div>

      {selectedNodeInfo && (
        <div className="absolute bottom-2 left-2.5 z-10 rounded border border-[#38bdf8]/40 bg-[#07080d]/90 px-2 py-0.5 font-mono text-[10px] text-[#7dd3fc] backdrop-blur">
          {selectedNodeInfo}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 right-2.5 z-10 font-mono text-[10px] text-[#8d96aa]/80">
        Click node · Drag to orbit · Scroll to zoom
      </div>

      <WebGLErrorBoundary>
        <Canvas
          camera={{ position: [0, 1.55, 5.9], fov: 40 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
        >
          <color attach="background" args={["#06080f"]} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[5, 8, 5]} intensity={1.4} />
          <pointLight
            position={[-4, 3, 4]}
            intensity={1.2}
            color={isError ? COLORS.crimson : isFixedMode ? COLORS.emerald : COLORS.sky}
          />
          <Suspense fallback={null}>
            <Environment preset="city" />
            <gridHelper args={[12, 16, "#1f2937", "#101521"]} position={[0, -1.55, 0]} />
            {renderScene()}
          </Suspense>
          <OrbitControls
            makeDefault
            enablePan={false}
            minDistance={3.2}
            maxDistance={8.5}
            maxPolarAngle={Math.PI / 1.7}
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};
