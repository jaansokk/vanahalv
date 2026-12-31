// Checks what the child Elli wears against the built body and clips in assets/elli/, posed and
// skinned here as the renderer would: the nightgown hangs from her shoulders and shows no tummy, no
// leg comes through its skirt, her feet and calves stay inside her boots, and her arms inside her
// sleeves.
import { readFileSync } from "node:fs";
import { AnimationClip, AnimationMixer, BufferAttribute, BufferGeometry, Group, Matrix4, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { DRAPE, legsOf, skirt } from "./drape";
import { CHILD, type Weight } from "./figure";
import { gaitClips } from "./gait";
import { AROUND, CUT, cutGown, type Pattern } from "./gown";
import { beforeSeat, EATS, seatedAt, SIT, type Eating } from "./level/sitting";
import type { SeatDef } from "./level/contract";
import { bindPlace, boneIndex, pointsOn, restOf } from "./limbs";
import { CLIPS } from "./locomotion";
import { PAINT } from "./outfit";
import { applyReshape, reshape, reshapeClips, shapeOf, type Reshape } from "./reshape";
import { childBody } from "./sculpt";
import { SLEEVES, sleeves } from "./sleeves";
import { WELLIES, bootTop, wellies } from "./wellies";
import { bodyAtWork, handsAtWork } from "./workPose";

// Each test poses her through whole clips and checks every point of her against a garment, which takes seconds.
vi.setConfig({ testTimeout: 120_000 });

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);

function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

let body: Group;
let clips: AnimationClip[];

beforeAll(async () => {
  body = (await load("elli-body.glb")).scene;
  clips = (await load("elli-clips.glb")).animations;
});

function meshOf(model: Group): SkinnedMesh {
  let mesh: SkinnedMesh | null = null;
  model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
  });
  return mesh!;
}

/** Whose clips she plays: the game's own for her, or the kit's as they came, with only her hips' height fitted. */
type Gait = "hers" | "kit";

/** The child as the game builds her: the body reshaped, with her lines, her clips, where her bones hold the body at rest, and the nightgown cut to her. */
function stand(weight: Weight = "fuller", gait: Gait = "hers"): { model: Group; mesh: SkinnedMesh; plan: Reshape; fitted: AnimationClip[]; rest: (bone: string) => Matrix4 | undefined; pattern: Pattern } {
  const model = clone(body) as Group;
  const shape = shapeOf("child", weight);
  const plan = reshape(model, CHILD.height, shape);
  model.updateMatrixWorld(true);
  const mesh = meshOf(model);
  if (shape) mesh.geometry = childBody(mesh);
  const spare = clone(body) as Group;
  applyReshape(spare, plan);
  meshOf(spare).geometry = mesh.geometry;
  const fitted = gait === "hers" ? gaitClips(clips, plan, body, false) : reshapeClips(clips, plan.hips);
  const rest = restOf(spare);
  return { model, mesh, plan, fitted, rest, pattern: cutGown(spare)! };
}

/** The points of the body that mainly follow any of `bones`: one in every `every`. */
function pointsOf(mesh: SkinnedMesh, bones: readonly string[], every = 1): number[] {
  return pointsOn(
    mesh.geometry,
    bones.map((bone) => boneIndex(mesh, bone)),
  ).filter((_, n) => n % every === 0);
}

/** Calls `at` with the model posed at `samples` times through each clip. */
function through(model: Group, fitted: readonly AnimationClip[], samples: number, at: (clip: string, time: number) => void): void {
  const mixer = new AnimationMixer(model);
  for (const clip of fitted) {
    const action = mixer.clipAction(clip);
    action.play();
    for (let k = 0; k < samples; k++) {
      mixer.setTime((clip.duration * k) / samples);
      model.updateMatrixWorld(true);
      at(clip.name, (clip.duration * k) / samples);
    }
    action.stop();
    mixer.uncacheClip(clip);
  }
}

const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const ab = new Vector3();
const ac = new Vector3();
const ap = new Vector3();
const near = new Vector3();
const normal = new Vector3();

/** The point of the triangle `a`, `b`, `c` nearest `p`, into `near`, and which of its corners that point lies clear of: a corner left out means the point is on the edge opposite it. */
function nearestOnTriangle(p: Vector3): [boolean, boolean, boolean] {
  ab.subVectors(b, a);
  ac.subVectors(c, a);
  ap.subVectors(p, a);
  const d1 = ab.dot(ap);
  const d2 = ac.dot(ap);
  if (d1 <= 0 && d2 <= 0) return [near.copy(a), true, false, false].slice(1) as [boolean, boolean, boolean];
  ap.subVectors(p, b);
  const d3 = ab.dot(ap);
  const d4 = ac.dot(ap);
  if (d3 >= 0 && d4 <= d3) return [near.copy(b), false, true, false].slice(1) as [boolean, boolean, boolean];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return [near.copy(a).addScaledVector(ab, d1 / (d1 - d3)), true, true, false].slice(1) as [boolean, boolean, boolean];
  ap.subVectors(p, c);
  const d5 = ab.dot(ap);
  const d6 = ac.dot(ap);
  if (d6 >= 0 && d5 <= d6) return [near.copy(c), false, false, true].slice(1) as [boolean, boolean, boolean];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return [near.copy(a).addScaledVector(ac, d2 / (d2 - d6)), true, false, true].slice(1) as [boolean, boolean, boolean];
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return [near.copy(b).addScaledVector(normal.subVectors(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6))), false, true, true].slice(1) as [boolean, boolean, boolean];
  const denom = 1 / (va + vb + vc);
  near.copy(a).addScaledVector(ab, vb * denom).addScaledVector(ac, vc * denom);
  return [true, true, true];
}

/**
 * A garment as it lies in a pose, to ask where points are against it: a tube of cloth drawn facing
 * outwards, with the points for which `open` holds round its open ends. `refresh` reads its points
 * again after the pose changes.
 */
interface Gauge {
  refresh(): void;
  /**
   * How far `p` is outside the cloth: more than 0 where cloth lies between it and what the cloth is
   * wrapped round, and 0 where it is inside, or past an open end of the tube, where a limb rightly
   * shows. It asks which side of the nearest cloth the point is on, so the cloth must not cross itself.
   */
  outside(p: Vector3): number;
  /**
   * How many times the cloth is wrapped round `p`: about 1 inside a tube, 0 outside it, and between
   * the two near an open end. It holds where a tube crosses itself, as a sleeve does inside a bent elbow.
   */
  wound(p: Vector3): number;
}

function gauge(garment: BufferGeometry, open: (point: number) => boolean): Gauge {
  const position = garment.getAttribute("position") as BufferAttribute;
  const index = garment.getIndex()!;
  const faces = index.count / 3;
  // For each face, a ball that holds it: its middle and its radius.
  const ball = new Float32Array(faces * 4);
  /** How far the point asked about is from each face's ball. */
  const away = new Float32Array(faces);
  const refresh = () => {
    for (let f = 0; f < faces; f++) {
      a.fromBufferAttribute(position, index.getX(f * 3));
      b.fromBufferAttribute(position, index.getX(f * 3 + 1));
      c.fromBufferAttribute(position, index.getX(f * 3 + 2));
      near.copy(a).add(b).add(c).divideScalar(3);
      ball[f * 4] = near.x;
      ball[f * 4 + 1] = near.y;
      ball[f * 4 + 2] = near.z;
      ball[f * 4 + 3] = Math.max(near.distanceTo(a), near.distanceTo(b), near.distanceTo(c));
    }
  };
  refresh();
  return {
    refresh,
    outside(p) {
      // No face's nearest point is further than the far side of the nearest ball.
      let within = Infinity;
      for (let f = 0; f < faces; f++) {
        const [dx, dy, dz] = [ball[f * 4]! - p.x, ball[f * 4 + 1]! - p.y, ball[f * 4 + 2]! - p.z];
        away[f] = Math.sqrt(dx * dx + dy * dy + dz * dz) - ball[f * 4 + 3]!;
        within = Math.min(within, away[f]! + 2 * ball[f * 4 + 3]!);
      }
      let far = 0;
      let found = Infinity;
      for (let f = 0; f < faces; f++) {
        if (away[f]! > Math.min(within, found)) continue;
        const corners = [index.getX(f * 3), index.getX(f * 3 + 1), index.getX(f * 3 + 2)] as const;
        a.fromBufferAttribute(position, corners[0]);
        b.fromBufferAttribute(position, corners[1]);
        c.fromBufferAttribute(position, corners[2]);
        const on = nearestOnTriangle(p);
        const d = near.distanceTo(p);
        if (d >= found) continue;
        found = d;
        // On an open end where the nearest point is on an edge or a corner, and every corner it lies on is one of the end's points.
        const end = corners.every((corner, k) => !on[k] || open(corner)) && on.filter(Boolean).length < 3;
        normal.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).normalize();
        far = end ? 0 : Math.max(0, normal.dot(ap.subVectors(p, near)));
      }
      return far;
    },
    wound(p) {
      // The solid angle each face fills as seen from the point, added up, as a share of the whole sphere.
      let total = 0;
      for (let f = 0; f < faces; f++) {
        a.fromBufferAttribute(position, index.getX(f * 3)).sub(p);
        b.fromBufferAttribute(position, index.getX(f * 3 + 1)).sub(p);
        c.fromBufferAttribute(position, index.getX(f * 3 + 2)).sub(p);
        const [la, lb, lc] = [a.length(), b.length(), c.length()];
        total += 2 * Math.atan2(a.dot(ab.crossVectors(b, c)), la * lb * lc + a.dot(b) * lc + b.dot(c) * la + c.dot(a) * lb);
      }
      return Math.abs(total) / (4 * Math.PI);
    },
  };
}

/** A skinned garment with its points placed for the pose by `pose`, as the renderer would skin them. */
function posed(mesh: SkinnedMesh, cut: BufferGeometry): { worn: SkinnedMesh; geometry: BufferGeometry; pose(): void } {
  const worn = new SkinnedMesh(cut);
  worn.bind(mesh.skeleton, mesh.bindMatrix);
  const geometry = cut.clone();
  const position = geometry.getAttribute("position") as BufferAttribute;
  const v = new Vector3();
  return {
    worn,
    geometry,
    pose() {
      for (let i = 0; i < position.count; i++) position.setXYZ(i, ...worn.getVertexPosition(i, v).toArray());
    },
  };
}

/** Some of a garment's faces as a geometry of their own, on the garment's points. */
function shellOf(garment: BufferGeometry, faces: number[]): BufferGeometry {
  const shell = new BufferGeometry();
  shell.setAttribute("position", garment.getAttribute("position"));
  shell.setIndex(faces);
  return shell;
}

interface Dressed {
  model: Group;
  mesh: SkinnedMesh;
  plan: Reshape;
  fitted: AnimationClip[];
  /** The nightgown as it is cut for her. */
  pattern: Pattern;
  /** Places all she wears for the pose her bones are in, on a seat if she sits. */
  pose(seat?: SeatDef): void;
  skirt: BufferGeometry;
  /** The skirt as it lies, open at its hem and at its top. */
  cloth: Gauge;
  moved: Float32Array;
  length: Float32Array;
  /** Her boots, and each boot's shaft and foot as it lies: the shaft open at its top. */
  boots: { geometry: BufferGeometry; shells: { side: string; lies: Gauge }[] };
  /** Each sleeve as it lies, and where it runs along her arm in the pose the body is bound in. */
  sleeves: { lies: Gauge; from: Vector3; axis: Vector3; cuff: number; side: string }[];
}

/** A figure in the nightgown, as the game dresses the grown body and a reshaped one. */
function dress(weight: Weight = "fuller", gait: Gait = "hers"): Dressed {
  const { model, mesh, plan, fitted, rest, pattern } = stand(weight, gait);
  const made = wellies(mesh)!;
  const boots = posed(mesh, made.geometry);
  const cloth = skirt(mesh, { pattern, rest, limbs: [...legsOf(mesh, false), ...made.limbs] })!;
  const cut = sleeves(mesh, PAINT.nightgown.wrist)!;
  const arms = posed(mesh, cut.geometry);
  const lies = gauge(cloth.geometry, (point) => point >= (cloth.rings - 1) * AROUND || point < AROUND);
  const shells = made.shells.map(({ side, faces, open }) => ({ side, lies: gauge(shellOf(boots.geometry, faces), (point) => open.has(point)) }));
  const tubes = cut.shells.map(({ faces, open, ...where }) => ({ ...where, lies: gauge(shellOf(arms.geometry, faces), (point) => open.has(point)) }));
  return {
    model,
    mesh,
    plan,
    fitted,
    pattern,
    pose(seat) {
      cloth.hang(seat);
      boots.pose();
      arms.pose();
      for (const worn of [lies, ...shells.map((shell) => shell.lies), ...tubes.map((tube) => tube.lies)]) worn.refresh();
    },
    skirt: cloth.geometry,
    cloth: lies,
    moved: cloth.moved,
    length: cloth.length,
    boots: { geometry: boots.geometry, shells },
    sleeves: tubes,
  };
}

/** The worst of a clip: how many points were through the cloth at once, how far the furthest was, and when. */
interface Worst {
  points: number;
  far: number;
  time: number;
}

/** For each clip, the worst moment of `far`, which gives how far each of the points it looks at is outside what covers it, for the pose. */
function worstOf(model: Group, fitted: readonly AnimationClip[], samples: number, pose: () => void, far: () => number[]): Map<string, Worst> {
  const worst = new Map<string, Worst>();
  through(model, fitted, samples, (clip, time) => {
    pose();
    const out = far();
    const most = Math.max(0, ...out);
    const was = worst.get(clip);
    if (!was || most > was.far) worst.set(clip, { points: out.filter((d) => d > THROUGH).length, far: most, time });
  });
  return worst;
}

/** A point this far outside cloth is through it: a millimetre, in the body's units. */
const THROUGH = 0.001;
/** How far out from her shoulder's joint her armpit reaches, in the pose the body is bound in. */
const ARMPIT = 0.055;
/** How near her boots the part of her feet they hide must stay, in metres on her. */
const HIDDEN_FIT = 0.03;
const told = (worst: Map<string, Worst>) => [...worst].map(([clip, w]) => `${clip}: ${w.points} points, ${(w.far * 100).toFixed(1)} cm at ${w.time.toFixed(2)} s`).join("; ");

/** How far each of her leg's points, and each of her boots', is outside the skirt. Past its hem they rightly show, and count as 0. */
function legsThroughSkirt(she: Dressed): () => number[] {
  const legs = pointsOf(she.mesh, ["thigh_l", "thigh_r", "calf_l", "calf_r"], 2);
  const boots = Array.from({ length: she.boots.geometry.getAttribute("position").count }, (_, i) => i).filter((i) => i % 3 === 0);
  const placed = she.boots.geometry.getAttribute("position") as BufferAttribute;
  const v = new Vector3();
  return () => [...legs.map((point) => she.cloth.outside(she.mesh.getVertexPosition(point, v))), ...boots.map((point) => she.cloth.outside(v.fromBufferAttribute(placed, point)))];
}

const SIX: readonly [Weight, Gait][] = [
  ["fuller", "hers"],
  ["slight", "hers"],
  ["fuller", "kit"],
];

describe("the nightgown's skirt on the six-year-old", () => {
  it.each(SIX)("lets no leg or boot through, in any clip: %s build, %s clips", (weight, gait) => {
    const she = dress(weight, gait);
    const worst = worstOf(she.model, she.fitted, 24, she.pose, legsThroughSkirt(she));
    expect(worst.size).toBe(clips.length);
    for (const [clip, w] of worst) expect(w.far, `${clip}: ${told(worst)}`).toBeLessThan(THROUGH);
  });

  it("is one garment from the foot of her neck to below her knees, and never comes back in under her tummy or her seat", () => {
    for (const weight of ["slight", "fuller"] as const) {
      const { mesh, pattern, rest, plan } = stand(weight);
      const joint = (bone: string) => bindPlace(mesh, boneIndex(mesh, bone)).applyMatrix4(rest(bone)!);
      const [neck, hip, knee, ankle] = ["neck_01", "thigh_l", "calf_l", "foot_l"].map(joint) as [Vector3, Vector3, Vector3, Vector3];
      const trunk = neck.y - hip.y;
      const rings = Array.from({ length: pattern.rings }, (_, r) => {
        const points = Array.from({ length: AROUND }, (_, k) => new Vector3().fromArray(pattern.places, (r * AROUND + k) * 3));
        const of = (get: (p: Vector3) => number) => points.map(get);
        return { y: of((p) => p.y).reduce((sum, y) => sum + y, 0) / AROUND, side: Math.max(...of((p) => p.x)), front: Math.max(...of((p) => p.z)), back: Math.min(...of((p) => p.z)) };
      });
      const [collar, hem] = [rings[0]!, rings[rings.length - 1]!];
      // Its collar is round her neck and no wider than her shoulders, and its hem hangs between her knee and halfway down her shin.
      expect(Math.abs(collar.y - neck.y)).toBeLessThan(0.1 * trunk);
      expect(collar.side).toBeLessThan(Math.abs(joint("upperarm_l").x));
      expect(hem.y).toBeLessThan(knee.y);
      expect(hem.y).toBeGreaterThan((knee.y + ankle.y) / 2);
      // Under her arms it widens all the way: each ring reaches as far each way as the one above, to half a centimetre on her, since its folds are not all alike.
      const fall = rings.filter((ring) => ring.y < hip.y + (CUT.armpit - 0.05) * trunk);
      expect(fall.length).toBeGreaterThan(8);
      fall.slice(1).forEach((ring, k) => {
        const above = fall[k]!;
        const little = 0.005 / plan.scale;
        expect(ring.side).toBeGreaterThan(above.side - little);
        expect(ring.front).toBeGreaterThan(above.front - little);
        expect(ring.back).toBeLessThan(above.back + little);
      });
      // And only a little: a nightgown, not a bell.
      expect(hem.side / fall[0]!.side).toBeGreaterThan(1.2);
      expect(hem.side / fall[0]!.side).toBeLessThan(2);
    }
  });

  it("covers her trunk as she stands, and hangs straight down in front of it", () => {
    const she = dress();
    const { mesh, plan } = she;
    const trunk = pointsOf(mesh, ["pelvis", "spine_01", "spine_02"], 2);
    const position = she.skirt.getAttribute("position") as BufferAttribute;
    const rings = position.count / AROUND;
    const v = new Vector3();
    const idle = she.fitted.filter((clip) => clip.name === CLIPS.idle);
    through(she.model, idle, 6, () => {
      she.pose();
      for (const point of trunk) expect(she.cloth.outside(mesh.getVertexPosition(point, v))).toBeLessThan(THROUGH);
      // Its front, from her chest to its hem: the hem stands no more than 6 cm ahead of the cloth on her chest.
      const front = (r: number) => Math.max(...Array.from({ length: AROUND }, (_, k) => position.getZ(r * AROUND + k)));
      const chest = Math.max(...Array.from({ length: Math.floor(rings / 2) }, (_, r) => front(r)));
      expect((front(rings - 1) - chest) * plan.scale).toBeLessThan(0.06);
    });
  });

  it("comes round over her chest gently, with no edge there, and falls straight from it when she leans forward", () => {
    const she = dress();
    const { pattern, plan } = she;
    const cm = plan.scale * 100;
    // The line down the middle of its front, in centimetres on her: how steeply it slopes from one ring to the next, in degrees from straight down.
    const line = Array.from({ length: pattern.rings }, (_, r) => [pattern.places[r * AROUND * 3 + 1]! * cm, pattern.places[r * AROUND * 3 + 2]! * cm] as const);
    const slopes = line.slice(1).map(([y, z], k) => ({ y: (y + line[k]![0]) / 2, lean: Math.atan2(z - line[k]![1], line[k]![0] - y) * (180 / Math.PI) }));
    expect(slopes[0]!.lean).toBeGreaterThan(35);
    expect(slopes.find(({ y }) => y < slopes[0]!.y - 12)!.lean).toBeLessThan(10);
    // No two places within 2 cm of each other turn from one another by more than this: an edge would turn the whole way.
    for (const one of slopes) for (const other of slopes) if (Math.abs(one.y - other.y) < 2) expect(Math.abs(one.lean - other.lean)).toBeLessThan(25);

    const position = she.skirt.getAttribute("position") as BufferAttribute;
    const leaning = she.fitted.filter((clip) => clip.name !== CLIPS.idle);
    through(she.model, leaning, 12, (clip) => {
      she.pose();
      const z = (r: number) => position.getZ(r * AROUND) * plan.scale;
      const lean = (r: number) => Math.atan2(z(r) - z(r - 1), (position.getY((r - 1) * AROUND) - position.getY(r * AROUND)) * plan.scale) * (180 / Math.PI);
      for (let r = 1; r < pattern.rings; r++) {
        // To 2 mm, and only where no leg has moved the cloth.
        if (she.moved[r * AROUND]! > 0 || she.moved[(r - 1) * AROUND]! > 0) continue;
        expect(z(r - 1) - z(r), clip).toBeLessThan(0.002);
        // Nor is it creased in under her chest: down to 15 cm below its collar it never turns sharply outwards again.
        if (r > 1 && line[r]![0] > line[0]![0] - 15) expect(lean(r) - lean(r - 1), clip).toBeLessThan(10);
      }
    });
  });

  it("is laid as cloth that does not stretch, so no pose can throw it wide, and hangs still while she stands", () => {
    const she = dress();
    const position = she.skirt.getAttribute("position") as BufferAttribute;
    const a = new Vector3();
    const b = new Vector3();
    const most = new Map<string, number>();
    const hem = new Map<string, number>();
    through(she.model, she.fitted, 24, (clip) => {
      she.pose();
      for (let p = AROUND; p < position.count; p++) {
        const long = a.fromBufferAttribute(position, p).distanceTo(b.fromBufferAttribute(position, p - AROUND));
        // A point lies no further from the one above it than the cloth between them reaches, but for the little it is moved to clear a leg.
        expect(long).toBeLessThan(she.length[p]! * (1 + DRAPE.give) + 2 * DRAPE.margin);
        expect(Number.isFinite(long)).toBe(true);
      }
      most.set(clip, Math.max(most.get(clip) ?? 0, ...she.moved));
      hem.set(clip, Math.max(hem.get(clip) ?? 0, ...she.moved.subarray(she.moved.length - AROUND)));
    });
    // The top ring never moves, and no point is ever further from where it hangs than the skirt is long.
    expect(Math.max(...she.moved.subarray(0, AROUND))).toBe(0);
    const long = she.length.reduce((sum, l) => sum + l, 0) / AROUND;
    for (const [clip, far] of most) expect(far, clip).toBeLessThan(long);
    // Standing, her legs are inside it, and its hem is within 2 cm of where it hangs, in metres on her.
    expect(hem.get(CLIPS.idle)! * she.plan.scale).toBeLessThan(0.02);
    const cm = (far: number) => `${(far * she.plan.scale * 100).toFixed(0)} cm`;
    console.log("skirt, on her: the furthest a point is from where it hangs:", [...most].map(([clip, far]) => `${clip} ${cm(far)}`).join(", "), "; and its hem:", [...hem].map(([clip, far]) => `${clip} ${cm(far)}`).join(", "));
  });

  it("is placed with little work, in every pose", () => {
    const she = stand();
    // A limb gives its stations once each time a point is held against its shape, which is nearly all that hanging it costs.
    let looks = 0;
    const limbs = [...legsOf(she.mesh, false), ...wellies(she.mesh)!.limbs].map((limb) => {
      const { stations } = limb;
      return Object.defineProperty(limb, "stations", { get: () => (looks++, stations) });
    });
    const cloth = skirt(she.mesh, { pattern: she.pattern, rest: she.rest, limbs })!;
    const points = cloth.rings * AROUND;
    let most = { clip: "", looks: 0 };
    through(she.model, she.fitted, 20, (clip) => {
      looks = 0;
      cloth.hang();
      if (looks > most.looks) most = { clip, looks };
    });
    console.log(`skirt: at most ${most.looks} looks at a limb for its ${points} points, in ${most.clip}`);
    expect(most.looks).toBeGreaterThan(points);
    // 37,409 as it was written. More of them is a slower frame on every device, so raise this only for something worth that.
    expect(most.looks, most.clip).toBeLessThan(45_000);
  });

  it("comes up into both her hands by its front hem, as a lap that covers her knees, while its back hangs as it did", () => {
    const she = stand();
    const cloth = skirt(she.mesh, { pattern: she.pattern, rest: she.rest, limbs: legsOf(she.mesh, false) })!;
    const mixer = new AnimationMixer(she.model);
    mixer.clipAction(she.fitted.find((c) => c.name === CLIPS.idle)!).play();
    mixer.setTime(0);
    she.model.updateMatrixWorld(true);
    const points = () => Array.from({ length: cloth.rings * AROUND }, (_, p) => new Vector3().fromBufferAttribute(cloth.geometry.getAttribute("position"), p).applyMatrix4(she.mesh.matrixWorld).multiplyScalar(she.plan.scale));
    cloth.hang();
    const hung = points();
    // Her hands before her, as she shows it, in metres on her.
    const [l, r] = [new Vector3(0.12, 0.47, 0.207), new Vector3(-0.12, 0.47, 0.207)];
    const world = (v: Vector3) => v.clone().divideScalar(she.plan.scale);
    const last = (cloth.rings - 1) * AROUND;
    const lifted = (by: number) => (cloth.hang(null, { l: world(l), r: world(r), by }), points());
    expect(lifted(0)).toEqual(hung);
    const up = lifted(1);
    // The hem's front is on the line between her hands, and its back where it hung.
    expect(up[last]!.distanceTo(new Vector3(0, 0.47, 0.207))).toBeLessThan(0.01);
    expect(up[last + AROUND / 2]!.distanceTo(hung[last + AROUND / 2]!)).toBeLessThan(1e-6);
    // It sags between, no lower than it hung, and no cloth is longer than it is.
    const front = Array.from({ length: cloth.rings }, (_, k) => up[k * AROUND]!);
    const least = Math.min(...front.map((p) => p.y));
    expect(least).toBeLessThan(0.4);
    expect(least).toBeGreaterThan(hung[last]!.y);
    // Half-way it is between the two, and it goes back as it was.
    expect(lifted(0.5)[last]!.y).toBeGreaterThan(hung[last]!.y + 0.05);
    cloth.hang();
    expect(points()).toEqual(hung);
  });

  it("hangs the same for the same pose, whatever pose came before", () => {
    const she = dress();
    const mixer = new AnimationMixer(she.model);
    const at = (clip: string, time: number) => {
      mixer.stopAllAction();
      mixer.clipAction(she.fitted.find((c) => c.name === clip)!).play();
      mixer.setTime(time);
      she.model.updateMatrixWorld(true);
      she.pose();
      return Array.from(she.skirt.getAttribute("position").array);
    };
    const first = at(CLIPS.run, 0.3);
    at(CLIPS.jumpLand, 0.1);
    expect(at(CLIPS.run, 0.3)).toEqual(first);
  });

  it("faces outwards, with a normal at every point", () => {
    const she = dress();
    she.pose();
    const position = she.skirt.getAttribute("position") as BufferAttribute;
    const normal = she.skirt.getAttribute("normal") as BufferAttribute;
    const n = new Vector3();
    for (let i = 0; i < position.count; i += 7) {
      n.fromBufferAttribute(normal, i);
      expect(n.length()).toBeCloseTo(1, 3);
      expect(n.x * position.getX(i) + n.z * (position.getZ(i) + 0.03)).toBeGreaterThan(0);
    }
  });
});

describe("Elli on a bench", () => {
  const BENCH = { high: 0.45, thick: 0.05, deep: 0.29, half: 0.86 };
  const seat: SeatDef = { x: 1, y: BENCH.high, z: 2, yaw: 0 };
  /** How far into the bench's plank `p` is, or 0. */
  const into = (p: Vector3) => {
    const behind = seat.z - p.z;
    if (behind <= 0 || behind >= BENCH.deep || Math.abs(p.x - seat.x) >= BENCH.half) return 0;
    return Math.max(0, Math.min(BENCH.high - p.y, p.y - (BENCH.high - BENCH.thick), behind));
  };
  /** Her and what she wears, `down` of the way onto it. */
  function sat(she: Dressed, place: Group, down: number, eating: Eating | null = null): void {
    const feet = beforeSeat(seat);
    place.position.set(feet.x, 0, feet.z);
    const mixer = new AnimationMixer(she.model);
    mixer.clipAction(she.fitted.find((c) => c.name === CLIPS.idle)!).play();
    mixer.setTime(0);
    const bones = new Map(she.mesh.skeleton.bones.map((bone) => [bone.name, bone]));
    const at = { feet: { ...feet, y: 0 }, ahead: new Vector3(0, 0, 1), across: new Vector3(1, 0, 0) };
    // Far enough before her that she comes forward on the bench and leans for it.
    const p = seatedAt(seat, 0, down, eating, { x: seat.x, y: BENCH.high + 0.33, z: seat.z + 0.48 });
    place.updateMatrixWorld(true);
    bodyAtWork(she.model, bones, p, at);
    handsAtWork(bones, p, at);
    place.updateMatrixWorld(true);
    she.pose(seat);
  }
  const seated = (down = 1, eating: Eating | null = null) => {
    const she = dress();
    const place = new Group();
    place.add(she.model);
    she.model.scale.setScalar(she.plan.scale);
    sat(she, place, down, eating);
    const v = new Vector3();
    const bone = (name: string) => she.mesh.skeleton.bones.find((b) => b.name === name)!.getWorldPosition(new Vector3());
    const all = [
      ...pointsOf(she.mesh, she.mesh.skeleton.bones.map((b) => b.name)).map((i) => she.mesh.localToWorld(she.mesh.getVertexPosition(i, v)).clone()),
      ...Array.from({ length: she.boots.geometry.getAttribute("position").count }, (_, i) => she.mesh.localToWorld(v.fromBufferAttribute(she.boots.geometry.getAttribute("position") as BufferAttribute, i)).clone()),
    ];
    const cloth = Array.from({ length: she.skirt.getAttribute("position").count }, (_, i) => she.mesh.localToWorld(v.fromBufferAttribute(she.skirt.getAttribute("position") as BufferAttribute, i)).clone());
    return { she, bone, all, cloth };
  };

  it("has her hips over it, her thighs level, her calves hanging and her back upright", () => {
    const { bone } = seated();
    const [hip, knee, foot, neck, hand] = ["thigh_l", "calf_l", "foot_l", "neck_01", "hand_l"].map(bone) as [Vector3, Vector3, Vector3, Vector3, Vector3];
    expect(hip.z).toBeLessThan(seat.z - 0.08);
    expect(hip.z).toBeGreaterThan(seat.z - BENCH.deep);
    expect(hip.y - BENCH.high).toBeGreaterThan(0.03);
    expect(hip.y - BENCH.high).toBeLessThan(0.09);
    expect(Math.abs(knee.y - hip.y)).toBeLessThan(0.05);
    expect(knee.z).toBeGreaterThan(seat.z + 0.05);
    expect(foot.z).toBeGreaterThan(seat.z + 0.05);
    expect(foot.y).toBeGreaterThan(0.1);
    expect(foot.y).toBeLessThan(knee.y - 0.2);
    expect(Math.abs(neck.z - hip.z)).toBeLessThan(0.08);
    // Her hands lie over her thighs.
    expect(hand.y).toBeGreaterThan(knee.y);
    expect(hand.y - knee.y).toBeLessThan(0.14);
    expect(hand.z).toBeLessThan(knee.z);
  });

  it("goes into it nowhere as she sits, nor does her nightgown, which hangs on over its edge", () => {
    const { all, cloth, she } = seated();
    const deepest = Math.max(...all.map(into));
    const sunk = Math.max(...cloth.map(into));
    console.log(`on the bench: she is ${(deepest * 100).toFixed(1)} cm into it and her nightgown ${(sunk * 100).toFixed(1)} cm`);
    // She rests on it, not over it, though flesh gives a little on a plank.
    expect(deepest).toBeLessThan(0.02);
    const lowest = Math.min(...all.filter((p) => p.z < seat.z - 0.02).map((p) => p.y));
    console.log(`her lowest behind its edge is ${((lowest - BENCH.high) * 100).toFixed(1)} cm over it`);
    expect(lowest - BENCH.high).toBeLessThan(0.015);
    expect(sunk).toBeLessThan(0.005);
    expect(Math.min(...cloth.filter((p) => p.z < seat.z - 0.01 && p.z > seat.z - BENCH.deep).map((p) => p.y))).toBeGreaterThan(BENCH.high - 0.005);
    expect(Math.min(...cloth.map((p) => p.y))).toBeLessThan(BENCH.high - 0.1);
    const out = legsThroughSkirt(she)();
    expect(Math.max(...out) * she.plan.scale).toBeLessThan(0.02);
  });

  it("goes into it no further as she eats from a table, leaning for it, and her nightgown lies on it still", () => {
    for (const u of [0, 0.22, 0.48, 0.72, 0.98]) {
      const { all, cloth, she } = seated(1, { t: EATS.round * u, weight: 1 });
      expect(Math.max(...all.map(into)), `${u}`).toBeLessThan(0.03);
      expect(Math.max(...cloth.map(into)), `${u}`).toBeLessThan(0.005);
      expect(Math.max(...legsThroughSkirt(she)()) * she.plan.scale, `${u}`).toBeLessThan(0.02);
    }
  });

  it("keeps out of it on the way down too, and stands as she did at the beginning", () => {
    for (const down of [0.25, 0.5, 0.75]) expect(Math.max(...seated(down).all.map(into)), `${down}`).toBeLessThan(0.04);
    const { bone } = seated(0);
    expect(bone("foot_l").y).toBeLessThan(0.07);
    expect(bone("pelvis").y).toBeGreaterThan(0.5);
    expect(SIT.before).toBeGreaterThan(0.3);
  });
});

describe("her wellington boots", () => {
  it("come to the height they are cut to, not too high, and hide her leg only inside them", () => {
    const { mesh } = stand();
    const made = wellies(mesh)!;
    const [knee, ankle] = [bindPlace(mesh, boneIndex(mesh, "calf_l")), bindPlace(mesh, boneIndex(mesh, "foot_l"))];
    expect(made.top).toBeCloseTo(ankle.y + WELLIES.height * (knee.y - ankle.y), 6);
    expect(bootTop(mesh)).toBe(made.top);
    expect(WELLIES.height).toBeGreaterThanOrEqual(0.4);
    expect(WELLIES.height).toBeLessThanOrEqual(0.45);
    expect(made.geometry.boundingBox!.max.y).toBeCloseTo(made.top, 6);
    // Her leg is drawn down to a little inside the boot, and that is still above her ankle, where the boot bends.
    expect(made.hidden).toBeLessThan(made.top - 0.03);
    expect(made.hidden).toBeGreaterThan(ankle.y + 0.05);
  });

  it("are skinned to her calves, feet and toes, each point's shares adding up to 1", () => {
    const { mesh } = stand();
    const made = wellies(mesh)!;
    const skinIndex = made.geometry.getAttribute("skinIndex") as BufferAttribute;
    const skinWeight = made.geometry.getAttribute("skinWeight") as BufferAttribute;
    const allowed = ["calf_l", "foot_l", "ball_l", "calf_r", "foot_r", "ball_r"].map((bone) => boneIndex(mesh, bone));
    for (let i = 0; i < skinIndex.count; i++) {
      let total = 0;
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k);
        total += w;
        if (w > 0) expect(allowed).toContain(skinIndex.getComponent(i, k));
      }
      expect(total).toBeCloseTo(1, 5);
    }
  });

  it("are one muted colour, neither red, white nor black, with a darker sole and a dark inside", () => {
    const [r, g, b] = WELLIES.colour;
    const [bright, dull] = [Math.max(r, g, b), Math.min(r, g, b)];
    expect(bright).toBeLessThan(0.6);
    expect(bright).toBeGreaterThan(0.15);
    // Not red: its green is well up with its red. Not white or grey: it has a colour.
    expect(g).toBeGreaterThan(r * 0.5);
    expect(dull).toBeLessThan(bright * 0.5);
    for (const dark of [WELLIES.soleColour, WELLIES.inside]) expect(Math.max(...dark)).toBeLessThan(bright * 0.5);
  });

  /** How far each point of her foot and calf that lies between two heights, in the pose the body is bound in, is outside her boot on that side. */
  const outOfBoots = (she: Dressed, from: number, to: number) => {
    const position = she.mesh.geometry.getAttribute("position") as BufferAttribute;
    const v = new Vector3();
    const sides = (["l", "r"] as const).map((side) => ({
      points: pointsOf(she.mesh, [`calf_${side}`, `foot_${side}`, `ball_${side}`, `ball_leaf_${side}`]).filter((i) => position.getY(i) >= from && position.getY(i) < to),
      shells: she.boots.shells.filter((shell) => shell.side === side),
    }));
    return () =>
      sides.flatMap(({ points, shells }) =>
        points.map((point) => {
          she.mesh.getVertexPosition(point, v);
          // Inside the shaft or inside the foot is inside the boot.
          return Math.min(...shells.map((shell) => shell.lies.outside(v)));
        }),
      );
  };

  it.each(SIX)("keep what is drawn of her leg inside them, in every clip: %s build, %s clips", (weight, gait) => {
    const she = dress(weight, gait);
    const made = wellies(she.mesh)!;
    // From where her leg stops being drawn up to the boot's top, but for the last of it under the rim.
    const worst = worstOf(she.model, she.fitted, 16, she.pose, outOfBoots(she, made.hidden - 0.005, made.top - 0.01));
    expect(worst.size).toBe(clips.length);
    for (const [clip, w] of worst) expect(w.far, `${clip}: ${told(worst)}`).toBeLessThan(THROUGH);
  });

  it.each(SIX)("fit the feet they hide, through the idle, the walk and the run: %s build, %s clips", (weight, gait) => {
    const she = dress(weight, gait);
    const made = wellies(she.mesh)!;
    const gaits = she.fitted.filter((clip) => ([CLIPS.idle, CLIPS.walk, CLIPS.run] as string[]).includes(clip.name));
    const worst = worstOf(she.model, gaits, 16, she.pose, outOfBoots(she, -Infinity, made.hidden));
    // None of this is drawn, so nothing of it can show. That it stays in the boot, or within this of it, in metres on her, says the boot is where her foot is.
    for (const [clip, w] of worst) expect(w.far * she.plan.scale, `${clip}: ${told(worst)}`).toBeLessThan(HIDDEN_FIT);
    console.log(`boots, ${weight} build, ${gait} clips, the hidden foot:`, told(worst));
  });

  it("stand on the ground where her bare feet did, through the idle, the walk and the run", () => {
    for (const weight of ["fuller", "slight"] as const) {
      const she = dress(weight);
      const feet = pointsOf(she.mesh, ["foot_l", "ball_l", "ball_leaf_l", "foot_r", "ball_r", "ball_leaf_r"]);
      const placed = she.boots.geometry.getAttribute("position") as BufferAttribute;
      const gaits = she.fitted.filter((clip) => ([CLIPS.idle, CLIPS.walk, CLIPS.run] as string[]).includes(clip.name));
      const v = new Vector3();
      let apart = 0;
      let stood = 0;
      through(she.model, gaits, 24, () => {
        she.pose();
        const bare = Math.min(...feet.map((point) => she.mesh.getVertexPosition(point, v).y)) * she.plan.scale;
        // Only while a foot is on the ground: in the air between the strides of the run, the longer boot hangs lower and nothing is there to meet.
        if (bare > 0.015) return;
        let boot = Infinity;
        for (let i = 0; i < placed.count; i++) boot = Math.min(boot, placed.getY(i));
        apart = Math.max(apart, Math.abs(boot * she.plan.scale - bare));
        stood++;
      });
      expect(stood).toBeGreaterThan(40);
      // In metres, on her: within a centimetre or so.
      expect(apart, weight).toBeLessThan(0.015);
      console.log(`boots, ${weight} build: the sole is within ${(apart * 1000).toFixed(0)} mm of her bare sole's height while she stands on it`);
    }
  });
});

describe("the nightgown's sleeves", () => {
  it("start inside her shoulder, end at her wrist where the painted sleeve did, and do not follow her hand", () => {
    const { mesh } = stand();
    const cut = sleeves(mesh, PAINT.nightgown.wrist)!;
    const box = cut.geometry.boundingBox!;
    expect(box.max.x).toBeCloseTo(PAINT.nightgown.wrist, 2);
    expect(box.min.x).toBeCloseTo(-PAINT.nightgown.wrist, 2);
    const shoulder = bindPlace(mesh, boneIndex(mesh, "upperarm_l"));
    const position = cut.geometry.getAttribute("position") as BufferAttribute;
    const nearest = Math.min(...Array.from({ length: position.count }, (_, i) => Math.abs(position.getX(i))));
    expect(nearest).toBeLessThan(shoulder.x - 0.02);
    const skinIndex = cut.geometry.getAttribute("skinIndex") as BufferAttribute;
    const skinWeight = cut.geometry.getAttribute("skinWeight") as BufferAttribute;
    for (let i = 0; i < skinIndex.count; i++) {
      let total = 0;
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k);
        total += w;
        if (w > 0) expect(mesh.skeleton.bones[skinIndex.getComponent(i, k)]!.name).not.toMatch(/^(hand|index|middle|pinky|ring|thumb)_/);
      }
      expect(total).toBeCloseTo(1, 5);
    }
  });

  it("are loose: half as wide again as her upper arm, and wider at the cuff", () => {
    const { mesh } = stand();
    const cut = sleeves(mesh, PAINT.nightgown.wrist)!;
    const position = cut.geometry.getAttribute("position") as BufferAttribute;
    const body = mesh.geometry.getAttribute("position") as BufferAttribute;
    const [shoulder, elbow] = [bindPlace(mesh, boneIndex(mesh, "upperarm_l")), bindPlace(mesh, boneIndex(mesh, "lowerarm_l"))];
    // How far points stand from the line of her arm, about a place along it: the mean, for the body and for the sleeve.
    const round = (points: BufferAttribute, of: number[] | null, x: number) => {
      const far: number[] = [];
      for (const i of of ?? Array.from({ length: points.count }, (_, k) => k)) if (Math.abs(points.getX(i) - x) < 0.016) far.push(Math.hypot(points.getY(i) - shoulder.y, points.getZ(i) - shoulder.z));
      return far.reduce((sum, d) => sum + d, 0) / far.length;
    };
    const half = (shoulder.x + elbow.x) / 2;
    const arm = round(body, pointsOf(mesh, ["upperarm_l"]), half);
    const sleeve = round(position, null, half);
    expect(sleeve / arm).toBeGreaterThan(1.35);
    expect(sleeve / arm).toBeLessThan(1.75);
    expect(round(position, null, PAINT.nightgown.wrist - 0.01)).toBeGreaterThan(sleeve * 1.05);
    expect(SLEEVES.cuff).toBeGreaterThan(SLEEVES.loose);
  });

  it.each(SIX)("keep her arms inside them through every clip: %s build, %s clips", (weight, gait) => {
    const she = dress(weight, gait);
    const position = she.mesh.geometry.getAttribute("position") as BufferAttribute;
    const v = new Vector3();
    const arms = she.sleeves.map(({ side, lies, from, axis, cuff }) => ({
      lies,
      // Her arm from outside her armpit to a little short of the cuff. In her armpit the sleeve is
      // pressed into her side, where her body is painted as the gown, so there is nothing to show.
      points: pointsOf(she.mesh, [`upperarm_${side}`, `lowerarm_${side}`]).filter((i) => {
        const along = v.fromBufferAttribute(position, i).sub(from).dot(axis);
        return along > ARMPIT && along < cuff - 0.025;
      }),
    }));
    expect(arms[0]!.points.length).toBeGreaterThan(130);
    const worst = worstOf(she.model, she.fitted, 16, she.pose, () =>
      arms.flatMap(({ lies, points }) =>
        points.map((point) => {
          she.mesh.getVertexPosition(point, v);
          // Inside where the sleeve is wrapped round the point, which holds inside a bent elbow, where the tube crosses itself.
          return lies.wound(v) > 0.5 ? 0 : Math.max(lies.outside(v), 2 * THROUGH);
        }),
      ),
    );
    for (const [clip, w] of worst) expect(w.far, `${clip}: ${told(worst)}`).toBeLessThan(THROUGH);
  });
});
