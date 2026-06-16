import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Icosahedron, Sparkles, Float, Stars, Torus, Sphere } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import type { Group, Mesh } from "three";

// Neon palette. The lead colour follows the live --accent CSS variable; the
// companions are analogous greens/teals that harmonise with it under bloom
// (no clashing pink/blue).
const NEON = {
  spring: "#13ff8a", // spring green
  aqua: "#00ffd0", // teal-green
  mint: "#7dff5c", // yellow-green
};

function getAccentHex(): string {
  if (typeof document === "undefined") return "#c8ff2e";
  const rgb = getComputedStyle(document.documentElement).getPropertyValue("--accent-rgb").trim();
  if (!rgb) return "#c8ff2e";
  const [r, g, b] = rgb.split(/\s+/).map(Number);
  return `rgb(${r}, ${g}, ${b})`;
}

// A glowing ring that orbits the ball on a tilted axis.
function OrbitRing({
  radius,
  tilt,
  color,
  speed,
}: {
  radius: number;
  tilt: [number, number, number];
  color: string;
  speed: number;
}) {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.z += delta * speed;
  });
  return (
    <Torus ref={ref} args={[radius, 0.018, 16, 120]} rotation={tilt}>
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={3}
        toneMapped={false}
      />
    </Torus>
  );
}

// Small glowing orbs that ride around the ball like electrons.
function OrbitingOrbs({ color }: { color: string }) {
  const group = useRef<Group>(null);
  const orbs = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        const r = 3 + (i % 3) * 0.5;
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: Math.sin(a * 2) * 1.2, s: 0.05 + (i % 3) * 0.02 };
      }),
    [],
  );
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.25;
  });
  return (
    <group ref={group}>
      {orbs.map((o, i) => (
        <Sphere key={i} args={[o.s, 16, 16]} position={[o.x, o.y, o.z]}>
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={4}
            toneMapped={false}
          />
        </Sphere>
      ))}
    </group>
  );
}

// The stylized futuristic football: a dark faceted core wrapped in a bright
// glowing wireframe, with a soft emissive inner glow.
function Ball() {
  const group = useRef<Group>(null);
  const wire = useRef<Mesh>(null);
  const accent = getAccentHex();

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

  return (
    <Float speed={1.2} rotationIntensity={0.4} floatIntensity={0.6}>
      <group ref={group}>
        {/* translucent glass core — faint tinted shell, not a solid block */}
        <Icosahedron args={[1.98, 2]}>
          <meshPhysicalMaterial
            color={accent}
            transmission={1}
            thickness={1.2}
            roughness={0.15}
            metalness={0}
            transparent
            opacity={0.18}
            emissive={accent}
            emissiveIntensity={0.12}
          />
        </Icosahedron>
        {/* bright glowing wireframe outline (picks up bloom) */}
        <Icosahedron ref={wire} args={[2.04, 1]}>
          <meshBasicMaterial color={accent} wireframe transparent opacity={0.85} toneMapped={false} />
        </Icosahedron>
        {/* finer counter-rotating inner lattice in an analogous green */}
        <Icosahedron args={[1.7, 2]}>
          <meshBasicMaterial color={NEON.spring} wireframe transparent opacity={0.35} toneMapped={false} />
        </Icosahedron>
        {/* faint outer halo shell */}
        <Icosahedron args={[2.32, 2]}>
          <meshBasicMaterial color={accent} wireframe transparent opacity={0.1} toneMapped={false} />
        </Icosahedron>
      </group>
    </Float>
  );
}

export default function FootballScene() {
  const accent = getAccentHex();
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 opacity-90"
      style={{ maskImage: "radial-gradient(circle at 50% 42%, black 60%, transparent 100%)" }}
    >
      <Canvas camera={{ position: [0, 0, 7], fov: 45 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.4} />
        <pointLight position={[6, 6, 6]} intensity={1.4} color={accent} />
        <pointLight position={[-6, -4, 2]} intensity={0.9} color={NEON.aqua} />
        <pointLight position={[0, -6, -4]} intensity={0.7} color={NEON.spring} />

        <Suspense fallback={null}>
          <Ball />
          <OrbitRing radius={3.0} tilt={[1.4, 0.2, 0]} color={accent} speed={0.3} />
          <OrbitRing radius={3.6} tilt={[0.4, 1.2, 0.3]} color={NEON.spring} speed={-0.22} />
          <OrbitRing radius={4.2} tilt={[1.1, -0.6, 0.8]} color={NEON.aqua} speed={0.16} />
          <OrbitingOrbs color={accent} />

          {/* depth: distant starfield */}
          <Stars radius={60} depth={40} count={1200} factor={3} saturation={0} fade speed={0.6} />

          {/* layered neon sparkles for the "lots of small glowing things" look */}
          <Sparkles count={120} scale={14} size={2.4} speed={0.3} opacity={0.8} color={accent} />
          <Sparkles count={80} scale={11} size={3.5} speed={0.2} opacity={0.7} color={NEON.spring} />
          <Sparkles count={60} scale={16} size={2} speed={0.4} opacity={0.6} color={NEON.aqua} />
          <Sparkles count={50} scale={9} size={4} speed={0.15} opacity={0.5} color={NEON.mint} />

          <EffectComposer>
            <Bloom
              intensity={1.3}
              luminanceThreshold={0.15}
              luminanceSmoothing={0.9}
              mipmapBlur
              radius={0.8}
            />
            <Vignette eskil={false} offset={0.25} darkness={0.85} />
          </EffectComposer>
        </Suspense>
      </Canvas>
    </div>
  );
}
