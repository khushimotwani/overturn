"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import {
  Float,
  PerspectiveCamera,
  RoundedBox,
  Text,
} from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Group, Mesh } from "three";
import * as THREE from "three";

// ── Paper (a denial letter) ──
interface PaperProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  accent?: string;
  label?: string;
  body?: string[];
  delay?: number;
  scale?: number;
}

function Paper({
  position,
  rotation = [0, 0, 0],
  accent = "#b25a3b",
  label = "DENIED",
  body = ["Claim #2024-88210", "Determination: DENIED", "CPT 77067"],
  scale = 1,
}: PaperProps) {
  const ref = useRef<Group>(null);

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = rotation[1] + Math.sin(t * 0.4 + position[0]) * 0.04;
    ref.current.position.y =
      position[1] + Math.sin(t * 0.8 + position[0] * 1.2) * 0.12;
  });

  return (
    <group ref={ref} position={position} rotation={rotation} scale={scale}>
      {/* paper body */}
      <RoundedBox args={[2.2, 2.9, 0.05]} radius={0.05} smoothness={3}>
        <meshStandardMaterial color="#f6efe0" roughness={0.92} metalness={0.02} />
      </RoundedBox>

      {/* subtle paper fold line */}
      <mesh position={[0, 0.9, 0.031]}>
        <planeGeometry args={[2.0, 0.002]} />
        <meshBasicMaterial color="#d9c9a8" transparent opacity={0.6} />
      </mesh>

      {/* insurer header bar */}
      <mesh position={[0, 1.15, 0.03]}>
        <planeGeometry args={[2.0, 0.32]} />
        <meshBasicMaterial color={accent} transparent opacity={0.88} />
      </mesh>

      {/* DENIED stamp */}
      <group position={[0.42, 0.28, 0.04]} rotation={[0, 0, -0.22]}>
        <mesh>
          <planeGeometry args={[1.2, 0.42]} />
          <meshBasicMaterial color={accent} transparent opacity={0.0} />
        </mesh>
        <Text
          position={[0, 0, 0.005]}
          fontSize={0.3}
          color={accent}
          anchorX="center"
          anchorY="middle"
          font="https://fonts.gstatic.com/s/fraunces/v37/6NUh8FyLNQOQZAnv9bYEvDiIdE9Ea92uemAk.woff"
          fillOpacity={0.95}
          outlineWidth={0.02}
          outlineColor={accent}
          outlineOpacity={0.2}
        >
          {label}
        </Text>
      </group>

      {/* body lines */}
      {body.slice(0, 4).map((line, i) => (
        <Text
          key={i}
          position={[-0.95, 0.6 - i * 0.25, 0.032]}
          fontSize={0.1}
          color="#3b352a"
          anchorX="left"
          anchorY="middle"
          maxWidth={1.9}
          font="https://fonts.gstatic.com/s/jetbrainsmono/v20/tDbY2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKxTOlOV.woff"
        >
          {line}
        </Text>
      ))}
    </group>
  );
}

// ── Central "OVERTURNED" stamp ──
function OverturnedStamp() {
  const ring = useRef<Mesh>(null);
  const inner = useRef<Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring.current) ring.current.rotation.z = t * 0.25;
    if (inner.current) {
      inner.current.rotation.z = Math.sin(t * 0.8) * 0.04;
      inner.current.position.y = Math.sin(t * 0.9) * 0.08;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* outer rotating ring */}
      <mesh ref={ring}>
        <ringGeometry args={[1.55, 1.62, 64]} />
        <meshBasicMaterial color="#2f6d4e" transparent opacity={0.88} />
      </mesh>
      {/* inner ring */}
      <mesh>
        <ringGeometry args={[1.38, 1.42, 64]} />
        <meshBasicMaterial color="#2f6d4e" transparent opacity={0.5} />
      </mesh>
      {/* disc */}
      <mesh position={[0, 0, -0.01]}>
        <circleGeometry args={[1.36, 64]} />
        <meshStandardMaterial
          color="#fbf4e2"
          roughness={0.85}
          metalness={0.05}
          transparent
          opacity={0.65}
        />
      </mesh>

      <group ref={inner}>
        <Text
          position={[0, 0.25, 0.01]}
          fontSize={0.3}
          color="#2f6d4e"
          anchorX="center"
          anchorY="middle"
          font="https://fonts.gstatic.com/s/fraunces/v37/6NUh8FyLNQOQZAnv9bYEvDiIdE9Ea92uemAk.woff"
          letterSpacing={0.05}
        >
          OVERTURNED
        </Text>
        <mesh position={[0, -0.02, 0.01]}>
          <planeGeometry args={[1.8, 0.015]} />
          <meshBasicMaterial color="#2f6d4e" />
        </mesh>
        <Text
          position={[0, -0.28, 0.01]}
          fontSize={0.12}
          color="#2f6d4e"
          anchorX="center"
          anchorY="middle"
          font="https://fonts.gstatic.com/s/jetbrainsmono/v20/tDbY2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKxTOlOV.woff"
          letterSpacing={0.3}
        >
          AGENT · VERIFIED
        </Text>
      </group>

      {/* inner tick marks around the ring */}
      {Array.from({ length: 24 }).map((_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 1.48, Math.sin(a) * 1.48, 0]}
            rotation={[0, 0, a]}
          >
            <planeGeometry args={[0.02, 0.08]} />
            <meshBasicMaterial color="#2f6d4e" />
          </mesh>
        );
      })}
    </group>
  );
}

// ── Orbiting agent nodes ──
const ORBIT_AGENTS = [
  { label: "W", color: "#4b5563", angle: 0, name: "Watcher" },
  { label: "C", color: "#2448d6", angle: Math.PI * 0.33, name: "Classifier" },
  { label: "R", color: "#7c3aed", angle: Math.PI * 0.66, name: "Researcher" },
  { label: "D", color: "#d97706", angle: Math.PI * 1.0, name: "Drafter" },
  { label: "S", color: "#2f6d4e", angle: Math.PI * 1.33, name: "Submitter" },
  { label: "E", color: "#be123c", angle: Math.PI * 1.66, name: "Escalator" },
];

function AgentOrbit() {
  const group = useRef<Group>(null);
  useFrame((state) => {
    if (!group.current) return;
    group.current.rotation.z = state.clock.elapsedTime * 0.12;
  });
  return (
    <group ref={group}>
      {/* orbit ring */}
      <mesh>
        <ringGeometry args={[2.55, 2.57, 128]} />
        <meshBasicMaterial color="#3b352a" transparent opacity={0.22} />
      </mesh>
      {ORBIT_AGENTS.map((a, i) => {
        const x = Math.cos(a.angle) * 2.55;
        const y = Math.sin(a.angle) * 2.55;
        return (
          <group key={i} position={[x, y, 0]}>
            <mesh>
              <circleGeometry args={[0.18, 24]} />
              <meshBasicMaterial color={a.color} />
            </mesh>
            <mesh position={[0, 0, 0.001]}>
              <ringGeometry args={[0.2, 0.24, 24]} />
              <meshBasicMaterial color={a.color} transparent opacity={0.5} />
            </mesh>
            <Text
              position={[0, 0, 0.01]}
              fontSize={0.15}
              color="#fbf4e2"
              anchorX="center"
              anchorY="middle"
              font="https://fonts.gstatic.com/s/fraunces/v37/6NUh8FyLNQOQZAnv9bYEvDiIdE9Ea92uemAk.woff"
            >
              {a.label}
            </Text>
          </group>
        );
      })}
    </group>
  );
}

// ── Particle field (gentle paper dust) ──
function Particles({ count = 60 }: { count?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const positions = useMemo(() => {
    const arr: [number, number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      arr.push([
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 3 - 1,
        Math.random() * 0.06 + 0.02,
      ]);
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (!mesh.current) return;
    const t = state.clock.elapsedTime;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const [x, y, z, s] = positions[i]!;
      dummy.position.set(
        x + Math.sin(t * 0.2 + i) * 0.2,
        y + Math.cos(t * 0.3 + i * 1.7) * 0.15,
        z,
      );
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color="#c8ad6f" transparent opacity={0.5} />
    </instancedMesh>
  );
}

// ── Scene wrapper ──
export function HeroScene() {
  return (
    <Canvas
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      style={{ width: "100%", height: "100%" }}
    >
      <PerspectiveCamera makeDefault position={[0, 0, 7]} fov={42} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 6, 5]} intensity={0.85} color="#fff6df" />
      <directionalLight position={[-5, -3, 4]} intensity={0.35} color="#cfe3d0" />

      <Particles count={55} />

      <Float speed={1.1} rotationIntensity={0.35} floatIntensity={0.5}>
        <group position={[-3.1, 0.9, -0.6]}>
          <Paper
            position={[0, 0, 0]}
            rotation={[0.18, 0.3, -0.18]}
            accent="#b25a3b"
            label="DENIED"
            body={["Anthem BCBS", "Claim 88210", "Not medically", "necessary"]}
            scale={0.78}
          />
        </group>
      </Float>

      <Float speed={0.9} rotationIntensity={0.28} floatIntensity={0.45}>
        <group position={[3.2, 1.1, -0.8]}>
          <Paper
            position={[0, 0, 0]}
            rotation={[-0.12, -0.32, 0.22]}
            accent="#be123c"
            label="REJECTED"
            body={["UnitedHealthcare", "PA-77291034", "Step therapy", "required"]}
            scale={0.78}
          />
        </group>
      </Float>

      <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.5}>
        <group position={[-2.6, -1.6, -0.4]}>
          <Paper
            position={[0, 0, 0]}
            rotation={[0.1, 0.22, 0.3]}
            accent="#9a3412"
            label="DENIED"
            body={["Cigna", "Out of network", "CO-242", "$3,412.00"]}
            scale={0.7}
          />
        </group>
      </Float>

      <Float speed={1.05} rotationIntensity={0.3} floatIntensity={0.4}>
        <group position={[2.7, -1.45, -0.3]}>
          <Paper
            position={[0, 0, 0]}
            rotation={[-0.08, -0.18, -0.25]}
            accent="#7c2d12"
            label="DENIED"
            body={["Aetna", "Formulary tier", "Step 1 missing", "Ozempic 1mg"]}
            scale={0.7}
          />
        </group>
      </Float>

      <Float speed={0.6} rotationIntensity={0.1} floatIntensity={0.15}>
        <group position={[0, 0, 0.3]}>
          <OverturnedStamp />
          <AgentOrbit />
        </group>
      </Float>
    </Canvas>
  );
}
