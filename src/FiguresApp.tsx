// The figures of the character trial, side by side: the grown Elli and the child she dreams herself
// as, at 10, 8 and 6, in a plain light, against marks at their heights and a doorway of the
// invented cottage's size. `?figures` opens it. Drag to turn the view, scroll to come closer. A
// developer's page, not part of the game, so its few words are not in the interface's languages.

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useRef, useState } from "react";
import { FIGURES, OUTFITS, type Figure, type Outfit } from "./lib/figure";
import { SPEED } from "./lib/locomotion";
import { ADULT } from "./lib/traversal/body";
import { Elli, type ElliHandle } from "./world/Elli";

/** How far apart the figures stand, in metres. */
const APART = 1.1;
type Gait = "stand" | "walk" | "run";
const GAITS: readonly Gait[] = ["stand", "walk", "run"];

function Standing({ figure, outfit, gait, x }: { figure: Figure; outfit: Outfit; gait: Gait; x: number }) {
  const elli = useRef<ElliHandle>(null);
  useFrame((_, dt) => {
    // Her own pace for her size, as in play, so her stride is the one she would have there.
    const pace = Math.sqrt(figure.height / ADULT.height);
    const speed = gait === "stand" ? 0 : (gait === "walk" ? SPEED.walk : SPEED.run) * pace;
    elli.current?.update(Math.min(dt, 1 / 20), { speed, grounded: true, jumped: false, airTime: 0, facingYaw: 0, position: { x, y: 0, z: 0 } });
  });
  return (
    <group position={[x, 0, 0]}>
      <Elli ref={elli} targets={[]} choice={{ figure: figure.id, outfit }} />
      {/* A mark at her height, behind her. */}
      <mesh position={[0, figure.height, -0.6]}>
        <boxGeometry args={[0.7, 0.01, 0.01]} />
        <meshBasicMaterial color="#d8c9a0" />
      </mesh>
    </group>
  );
}

export default function FiguresApp() {
  const [outfit, setOutfit] = useState<Outfit>(() => OUTFITS.find((o) => o === new URLSearchParams(window.location.search).get("outfit")) ?? "dark");
  const [gait, setGait] = useState<Gait>("stand");
  const width = (FIGURES.length - 1) * APART;
  return (
    <div className="figures">
      <Canvas shadows="soft" flat dpr={[1, 2]} camera={{ fov: 30, near: 0.1, far: 100, position: [0, 1.15, 7.2] }}>
        <color attach="background" args={["#6f7376"]} />
        <hemisphereLight args={["#f4f1ea", "#5a5650", 0.9]} />
        <directionalLight position={[3, 5, 4]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-1} shadow-normalBias={0.03} />
        <Suspense fallback={null}>
          {FIGURES.map((figure, i) => (
            <Standing key={figure.id} figure={figure} outfit={outfit} gait={gait} x={i * APART - width / 2} />
          ))}
        </Suspense>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[14, 8]} />
          <meshStandardMaterial color="#8b8a84" roughness={1} />
        </mesh>
        {/* A doorway as the invented cottage's: a leaf 1 m wide under a lintel at 2.1 m. */}
        <group position={[width / 2 + 1.5, 0, -0.6]}>
          {[-0.55, 0.55].map((x) => (
            <mesh key={x} position={[x, 1.05, 0]}>
              <boxGeometry args={[0.1, 2.1, 0.1]} />
              <meshStandardMaterial color="#4a443c" />
            </mesh>
          ))}
          <mesh position={[0, 2.15, 0]}>
            <boxGeometry args={[1.2, 0.1, 0.1]} />
            <meshStandardMaterial color="#4a443c" />
          </mesh>
          {/* A table's top at 0.75 m and a chair's seat at 0.45 m. */}
          <mesh position={[-1.9, 0.725, 0.3]}>
            <boxGeometry args={[0.9, 0.05, 0.5]} />
            <meshStandardMaterial color="#4a443c" />
          </mesh>
          <mesh position={[-1.9, 0.43, 0.95]}>
            <boxGeometry args={[0.4, 0.04, 0.4]} />
            <meshStandardMaterial color="#4a443c" />
          </mesh>
        </group>
        <OrbitControls target={[0.4, 0.8, 0]} maxPolarAngle={Math.PI / 2 - 0.02} minDistance={1.2} maxDistance={14} />
      </Canvas>
      <div className="figures-bar">
        <span>
          {FIGURES.map((f) => (f.age === null ? `grown, ${f.height.toFixed(2)} m` : `${f.age}, ${f.height.toFixed(2)} m`)).join(" · ")}
        </span>
        <span>
          {OUTFITS.map((o) => (
            <button key={o} type="button" aria-pressed={o === outfit} onClick={() => setOutfit(o)}>
              {o}
            </button>
          ))}
        </span>
        <span>
          {GAITS.map((g) => (
            <button key={g} type="button" aria-pressed={g === gait} onClick={() => setGait(g)}>
              {g}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
