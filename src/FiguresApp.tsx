// The figures of the character trial, side by side: the grown Elli and the child she dreams herself
// as, at 10, 8 and 6, in a plain light, against marks at their heights and a doorway of the
// invented cottage's size. `?figures` opens it, and `&body=mesh` or `&body=both` chooses how the
// children are made: reshaped, each her own mesh, or both, each child twice with a label at her
// feet. `&weight=slight` starts the reshaped children at the slight build. `&near=6`, `8`, `10` or
// `grown` starts the view close to that figure, and `&from=side` or `back` beside or behind her.
// Drag to turn the view, scroll to come closer. A developer's page, not part of the game, so its
// few words are not in the interface's languages.

import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { Vector3 } from "three";
import { BUILDS_READY, DEFAULT_CHOICE, FIGURES, OUTFITS, WEIGHTS, type Build, type Figure, type Outfit, type Weight } from "./lib/figure";
import { SPEED } from "./lib/locomotion";
import { ADULT } from "./lib/traversal/body";
import { Elli, type ElliHandle } from "./world/Elli";

/** How far apart the figures stand, in metres: four of them, or the seven of both bodies. */
const APART = 1.1;
const APART_BOTH = 0.8;
type Gait = "stand" | "walk" | "run";
const GAITS: readonly Gait[] = ["stand", "walk", "run"];
/** How the children in the line-up are made: one way, or each child both ways, side by side. */
type Bodies = Build | "both";
const BODIES: readonly Bodies[] = [...BUILDS_READY, "both"];
const BUILD_NAME: Readonly<Record<Build, string>> = { reshaped: "reshaped", mesh: "child mesh" };

interface Stood {
  figure: Figure;
  build: Build;
  /** What to write at her feet, where one child stands twice. */
  label: string | null;
}

/** Who stands in the line-up: the four figures, or the grown Elli and then each child reshaped beside her own mesh. */
function lineUp(bodies: Bodies): Stood[] {
  if (bodies !== "both") return FIGURES.map((figure) => ({ figure, build: bodies, label: null }));
  return FIGURES.flatMap((figure) => (figure.age === null ? [{ figure, build: "reshaped" as Build, label: "grown" }] : BUILDS_READY.map((build) => ({ figure, build, label: `${figure.age}, ${BUILD_NAME[build]}` }))));
}

/** Where a close view stands from the figure it looks at: in front of her, beside her or behind her. */
type From = "front" | "side" | "back";
const FROMS: readonly From[] = ["front", "side", "back"];
/** How far back a close view stands, as a share of the height of the figure it looks at. */
const CLOSE = 2.6;

/**
 * Puts the view where a line-up starts: `far` metres back, looking at a point `aim` metres to the
 * right of its middle. Seven figures need a longer view than four. With `near`, a figure `height`
 * tall standing at `x`, it starts close to her instead, from `from`.
 */
function Framing({ far, aim, near, from }: { far: number; aim: number; near: { x: number; height: number } | null; from: From }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as { target: Vector3; update(): void } | null;
  const [x, height] = [near?.x ?? null, near?.height ?? 0];
  useEffect(() => {
    if (x === null) {
      camera.position.set(0, 1.15, far);
      controls?.target.set(aim, 0.8, 0);
    } else {
      const back = height * CLOSE;
      camera.position.set(x + (from === "side" ? back : 0), height * 0.6, from === "side" ? 0 : from === "back" ? -back : back);
      controls?.target.set(x, height * 0.52, 0);
    }
    controls?.update();
  }, [camera, controls, far, aim, x, height, from]);
  return null;
}

function Standing({ figure, outfit, build, weight, label, gait, x }: Stood & { outfit: Outfit; weight: Weight; gait: Gait; x: number }) {
  const elli = useRef<ElliHandle>(null);
  useFrame((_, dt) => {
    // Her own pace for her size, as in play, so her stride is the one she would have there.
    const pace = Math.sqrt(figure.height / ADULT.height);
    const speed = gait === "stand" ? 0 : (gait === "walk" ? SPEED.walk : SPEED.run) * pace;
    elli.current?.update(Math.min(dt, 1 / 20), { speed, grounded: true, jumped: false, airTime: 0, facingYaw: 0, position: { x, y: 0, z: 0 } });
  });
  return (
    <group position={[x, 0, 0]}>
      <Elli ref={elli} targets={[]} choice={{ figure: figure.id, outfit, build, weight }} />
      {label && (
        <Html center position={[0, -0.02, 0.55]} className="figures-label">
          {label}
        </Html>
      )}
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
  const [bodies, setBodies] = useState<Bodies>(() => BODIES.find((b) => b === new URLSearchParams(window.location.search).get("body")) ?? "reshaped");
  const [weight, setWeight] = useState<Weight>(() => WEIGHTS.find((w) => w === new URLSearchParams(window.location.search).get("weight")) ?? DEFAULT_CHOICE.weight);
  const stood = lineUp(bodies);
  const apart = bodies === "both" ? APART_BOTH : APART;
  const width = (stood.length - 1) * apart;
  // A close view of one figure, where the address asks for it.
  const [near, from] = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const age = params.get("near");
    return [FIGURES.find((f) => (f.age === null ? age === "grown" : age === String(f.age))) ?? null, FROMS.find((f) => f === params.get("from")) ?? "front"] as const;
  }, []);
  const nearAt = near ? stood.findIndex((who) => who.figure === near) : -1;
  return (
    <div className="figures">
      <Canvas shadows="soft" flat dpr={[1, 2]} camera={{ fov: 30, near: 0.1, far: 100, position: [0, 1.15, 7.2] }}>
        <color attach="background" args={["#6f7376"]} />
        <hemisphereLight args={["#f4f1ea", "#5a5650", 0.9]} />
        <directionalLight position={[3, 5, 4]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-1} shadow-normalBias={0.03} />
        <Suspense fallback={null}>
          {stood.map((who, i) => (
            <Standing key={`${who.figure.id} ${who.build}`} {...who} outfit={outfit} weight={weight} gait={gait} x={i * apart - width / 2} />
          ))}
        </Suspense>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[18, 14]} />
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
        <OrbitControls makeDefault target={[0.4, 0.8, 0]} maxPolarAngle={Math.PI / 2 - 0.02} minDistance={0.4} maxDistance={14} />
        <Framing far={bodies === "both" ? 8.6 : 7.2} aim={bodies === "both" ? 0 : 0.4} near={near && nearAt >= 0 ? { x: nearAt * apart - width / 2, height: near.height } : null} from={from} />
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
          {BODIES.map((b) => (
            <button key={b} type="button" aria-pressed={b === bodies} onClick={() => setBodies(b)}>
              {b === "both" ? "both" : BUILD_NAME[b]}
            </button>
          ))}
        </span>
        <span>
          {WEIGHTS.map((w) => (
            <button key={w} type="button" aria-pressed={w === weight} onClick={() => setWeight(w)}>
              {w}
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
