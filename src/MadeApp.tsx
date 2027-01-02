// A made asset (./lib/made) from several sides at once, to judge it by: in a plain light or a
// level's, at the distance a level's cameras stand, beside Elli or in her hands, in any of its states
// or at moments of a movement. `?made=ID` opens it, several ids stand in a row, and `all` is
// everything. `&views=three,front,left,top,iso,lane` picks the panes, `&look=game&time=night` the
// light, `&show=open` a state or a movement, `&frames=6` a movement's moments in a row, `&turn=90`
// turns everything to face along the row, `&elli`
// stands her beside it and `&elli=holds` gives it to her. `&zoom=3&target=0,1,0` looks closer. A
// developer's page, not part of the game, so its few words are not in the interface's languages.

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box3, Vector3, type Group, type PerspectiveCamera } from "three";
import { ISO_FOG, presetFor } from "./lib/atmosphere";
import { FOV, ISO_OFFSET, SIDE_OFFSET } from "./lib/controls";
import { fitDistance } from "./lib/gallery";
import { carriedOf } from "./lib/level/reach";
import { gripsAt, heldAt } from "./lib/level/gesture";
import { haftTool } from "./lib/level/work";
import { dugOf, findPerson, findThing } from "./lib/made/catalogue";
import { placeMade } from "./lib/made/place";
import { readReview, type Review, type ReviewView } from "./lib/made/review";
import { gpu, plainGpu } from "./world/gpu/renderer";
import { layInHand } from "./world/besideHand";
import { Effects } from "./world/Effects";
import { Elli, type ElliHandle } from "./world/Elli";
import { Floor, type Dug } from "./world/made/Floor";
import { Made } from "./world/made/Made";
import { Person } from "./world/made/Person";

const FROM: Record<ReviewView, [number, number, number]> = {
  three: [0.62, 0.42, 1],
  front: [0, 0.06, 1],
  back: [0, 0.06, -1],
  left: [-1, 0.06, 0],
  right: [1, 0.06, 0],
  top: [0, 1, 0.001],
  iso: [ISO_OFFSET.x, ISO_OFFSET.y, ISO_OFFSET.z],
  lane: [SIDE_OFFSET.x, SIDE_OFFSET.y, SIDE_OFFSET.z],
};
const fovOf = (v: ReviewView) => (v === "lane" ? FOV.side : v === "iso" ? FOV.iso : 28);
const isPlay = (v: ReviewView) => v === "iso" || v === "lane";

/** Aims the pane's camera at what stands in it, from the view's side, far enough back to fit it, or where a level's camera would be. */
function Aim({ view, box, zoom, target }: { view: ReviewView; box: Box3 | null; zoom: number; target: Review["look_at"] }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const controls = useThree((s) => s.controls) as { target: Vector3; update(): void } | null;
  const aspect = useThree((s) => s.size.width / s.size.height);
  useLayoutEffect(() => {
    if (!box) return;
    const middle = target ? new Vector3(...target) : box.getCenter(new Vector3());
    const way = new Vector3(...FROM[view]);
    camera.fov = fovOf(view);
    // A level's camera looks at Elli's middle, not the asset's.
    if (isPlay(view)) middle.y = target ? middle.y : Math.max(0.6, box.min.y + 0.6);
    const back = isPlay(view) ? way.length() / zoom : fitDistance(box.min, box.max, camera.fov, aspect) / zoom;
    camera.position.copy(way.normalize().multiplyScalar(back).add(middle));
    camera.near = back / 200;
    camera.far = back * 60;
    camera.updateProjectionMatrix();
    camera.lookAt(middle);
    controls?.target.copy(middle);
    controls?.update();
  }, [camera, controls, view, box, zoom, target, aspect]);
  return null;
}

function Light({ look, time, box }: { look: Review["look"]; time: Review["time"]; box: Box3 | null }) {
  const p = useMemo(() => presetFor({ time, weather: "fog" }), [time]);
  const reach = box ? Math.max(1.2, box.getSize(new Vector3()).length() * 0.75) : 3;
  const at = useMemo(() => new Vector3(...(look === "game" ? p.keyPosition : ([1.2, 2.2, 1.6] as const))).normalize().multiplyScalar(reach * 4), [look, p, reach]);
  const sun = (
    <directionalLight key={reach} position={at} color={look === "game" ? p.keyColor : "#ffffff"} intensity={look === "game" ? p.keyIntensity : 2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach} shadow-camera-near={0.1} shadow-camera-far={reach * 8} shadow-bias={-0.0004} shadow-normalBias={reach * 0.006} />
  );
  return look === "game" ? (
    <>
      <color attach="background" args={[p.fogColor]} />
      <fogExp2 attach="fog" args={[p.fogColor, p.fogDensity * ISO_FOG]} />
      <hemisphereLight args={[p.hemiSky, p.hemiGround, p.hemiIntensity]} />
      {sun}
    </>
  ) : (
    <>
      <color attach="background" args={["#74777b"]} />
      <hemisphereLight args={["#ffffff", "#5c5a55", 1.4]} />
      {sun}
    </>
  );
}

/** Elli beside the asset, or holding it as a level has her hold it. */
function ElliThere({ id, holds, x, state }: { id: string; holds: boolean; x: number; state: string | null }) {
  const elli = useRef<ElliHandle>(null);
  const thing = findThing(id);
  const held = useMemo(() => {
    if (!holds || !thing) return null;
    const { object } = placeMade(id, { id: "held", name: "", location: "", at: { x: 0, z: 0 }, carry: true });
    const carried = carriedOf(object, state ?? object.state);
    const feet = { x, y: 0, z: 0 };
    const hold = heldAt(feet, 0, 0, carried);
    return { hold, grips: gripsAt(hold, feet, 0, carried), tool: carried.haft ? haftTool(carried.haft) : null };
  }, [holds, thing, id, x, state]);
  const inHer = useRef<Group>(null);
  useFrame((_, dt) => {
    const e = elli.current;
    const how = !held ? {} : held.tool ? { beside: { lift: 0 } } : { hold: held.hold, grips: held.grips };
    e?.update(Math.min(dt, 1 / 20), { speed: 0, grounded: true, jumped: false, airTime: 0, facingYaw: 0, position: { x, y: 0, z: 0 }, ...how });
    if (e && held?.tool && inHer.current) layInHand(inHer.current, e.bones, held.tool, null);
  });
  return (
    <>
      <group position={[x, 0, 0]}>
        <Elli ref={elli} targets={[]} />
      </group>
      {held && thing && (
        <group ref={inHer} position={[held.hold.x, held.hold.y, held.hold.z]}>
          <Made thing={thing} state={state ?? undefined} />
        </group>
      )}
    </>
  );
}

/** One asset, or one moment of a person's movement. */
function One({ id, look, show, at }: { id: string; look: Review["look"]; show: string | null; at: number | null }) {
  const thing = findThing(id);
  const person = findPerson(id);
  if (thing) return <Made thing={thing} state={show ?? undefined} />;
  return person && <Person id={id} look={look} height={person.height} motion={() => ({ does: show ?? "stand", speed: 0, ...(at === null ? {} : { at }) })} />;
}

/** Everything a pane shows, in a row along x, and its bounds once it stands. */
function Row({ review, show, onBox, onDug }: { review: Review; show: string | null; onBox: (box: Box3) => void; onDug: (dug: Dug[]) => void }) {
  const group = useRef<Group>(null);
  const [xs, setXs] = useState<number[] | null>(null);
  const copies = useMemo(
    () => (review.frames > 0 ? review.ids.flatMap((id) => Array.from({ length: review.frames }, (_, i) => ({ id, at: review.frames === 1 ? 0 : i / (review.frames - 1) }))) : review.ids.map((id) => ({ id, at: review.at }))),
    [review],
  );
  const holds = review.elli === "holds";
  // Measured a few frames in, once a person has been built and posed.
  const waited = useRef(0);
  useFrame(() => {
    const g = group.current;
    if (!g || waited.current > 20) return;
    waited.current += 1;
    if (waited.current !== 3 && waited.current !== 20) return;
    g.updateMatrixWorld(true);
    const all = new Box3();
    let x = 0;
    const places = g.children.map((c) => {
      const b = new Box3().setFromObject(c);
      if (b.isEmpty()) return x;
      const [left, right] = [b.min.x - c.position.x, b.max.x - c.position.x];
      const place = x - left;
      x += right - left + Math.max(0.15, (right - left) * 0.12);
      all.union(b.translate(new Vector3(place - c.position.x, 0, 0)));
      return place;
    });
    if (review.elli) all.union(new Box3(new Vector3(holds ? -0.35 : -0.95, 0, -0.2), new Vector3(holds ? 0.35 : -0.3, 1.2, holds ? 0.5 : 0.2)));
    setXs(holds ? places.map(() => 0) : places);
    if (!all.isEmpty()) onBox(all);
    onDug(
      copies.flatMap((c, i) => {
        const thing = findThing(c.id);
        const dug = thing && dugOf(thing);
        return dug ? [{ x: [dug.x[0] + places[i]!, dug.x[1] + places[i]!], z: dug.z } satisfies Dug] : [];
      }),
    );
  });
  return (
    <>
      {!holds && (
        <group ref={group}>
          {copies.map((c, i) => (
            <group key={i} position={[xs?.[i] ?? 0, 0, 0]}>
              <group rotation={[0, (review.turn * Math.PI) / 180, 0]}>
                <One id={c.id} look={review.look} show={show} at={c.at} />
              </group>
            </group>
          ))}
        </group>
      )}
      {holds && <group ref={group}><group /></group>}
      {review.elli && review.ids[0] && <ElliThere id={review.ids[0]} holds={holds} x={holds ? 0 : -0.6} state={show} />}
    </>
  );
}

/** How many frames a pane draws before what stands in it has been built, posed, measured and framed, and any change of state has ended. */
const SETTLED = 60;

/** Marks the page once every pane has settled, for whatever takes its picture. */
function Settled({ panes }: { panes: number }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current !== SETTLED) return;
    const d = document.body.dataset;
    d.settled = String(Number(d.settled ?? 0) + 1);
    if (Number(d.settled) >= panes) d.ready = "yes";
  });
  return null;
}

function Pane({ review, view, show, panes }: { review: Review; view: ReviewView; show: string | null; panes: number }) {
  const [box, setBox] = useState<Box3 | null>(null);
  const [dug, setDug] = useState<Dug[]>([]);
  const game = review.look === "game";
  const preset = useMemo(() => presetFor({ time: review.time, weather: "fog" }), [review.time]);
  return (
    <div>
      <Canvas gl={game ? gpu : plainGpu} shadows="percentage" flat dpr={[1, 2]} camera={{ fov: fovOf(view), near: 0.05, far: 200, position: [2, 2, 4] }}>
        <Light look={review.look} time={review.time} box={box} />
        <Suspense fallback={null}>
          <Row review={review} show={show} onBox={setBox} onDug={setDug} />
        </Suspense>
        <Floor radius={60} colour={game ? "#3d382f" : "#8b8d91"} holes={dug} y={-0.002} />
        <OrbitControls makeDefault />
        <Aim view={view} box={box} zoom={review.zoom} target={review.look_at} />
        <Settled panes={panes} />
        {game && <Effects preset={preset} />}
      </Canvas>
      <div className="figures-label">{[view, show, game ? review.time : null].filter(Boolean).join(" · ")}</div>
    </div>
  );
}

export default function MadeApp() {
  const review = useMemo(() => readReview(window.location.search), []);
  if (review.ids.length === 0) return <p>There is no made asset by that name.</p>;
  const panes = review.shows.flatMap((show) => review.views.map((view) => ({ show, view })));
  const wide = panes.length <= 3 ? panes.length : Math.ceil(Math.sqrt(panes.length * 1.4));
  return (
    <div className="made" style={{ gridTemplateColumns: `repeat(${wide}, 1fr)`, gridAutoRows: "1fr" }}>
      {panes.map(({ show, view }) => (
        <Pane key={`${view}|${show}`} review={review} view={view} show={show} panes={panes.length} />
      ))}
    </div>
  );
}
