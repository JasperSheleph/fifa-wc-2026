import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Icosahedron, Sparkles, Float } from "@react-three/drei";
import type { Group, Mesh } from "three";

// A stylized futuristic football: a dark faceted sphere with a glowing
// accent wireframe, drifting sparkles, and subtle pointer/scroll parallax.
function Ball() {
  const group = useRef<Group>(null);
  const wire = useRef<Mesh>(null);

  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.12;
      group.current.rotation.x += delta * 0.04;
      // subtle parallax drift toward the pointer
      group.current.position.x += (state.pointer.x * 0.6 - group.current.position.x) * 0.02;
      group.current.position.y += (state.pointer.y * 0.4 - group.current.position.y) * 0.02;
    }
    if (wire.current) wire.current.rotation.y -= delta * 0.05;
  });

  const accent = getAccentHex();

  return (
    <Float speed={1.2} rotationIntensity={0.4} floatIntensity={0.6}>
      <group ref={group}>
        {/* core */}
        <Icosahedron args={[2, 1]}>
          <meshStandardMaterial color="#0f1219" metalness={0.6} roughness={0.35} />
        </Icosahedron>
        {/* glowing wireframe shell */}
        <Icosahedron ref={wire} args={[2.04, 1]}>
          <meshBasicMaterial color={accent} wireframe transparent opacity={0.5} />
        </Icosahedron>
      </group>
    </Float>
  );
}

function getAccentHex(): string {
  if (typeof document === "undefined") return "#c8ff2e";
  const rgb = getComputedStyle(document.documentElement).getPropertyValue("--accent-rgb").trim();
  if (!rgb) return "#c8ff2e";
  const [r, g, b] = rgb.split(/\s+/).map(Number);
  return `rgb(${r}, ${g}, ${b})`;
}

export default function FootballScene() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 opacity-[0.45]"
      style={{ maskImage: "radial-gradient(circle at 50% 40%, black 55%, transparent 100%)" }}
    >
      <Canvas camera={{ position: [0, 0, 7], fov: 45 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.5} />
        <pointLight position={[6, 6, 6]} intensity={1.2} color="#c8ff2e" />
        <pointLight position={[-6, -4, 2]} intensity={0.6} color="#13ff8a" />
        <Suspense fallback={null}>
          <Ball />
          <Sparkles count={50} scale={12} size={2} speed={0.3} opacity={0.5} color="#c8ff2e" />
        </Suspense>
      </Canvas>
    </div>
  );
}
