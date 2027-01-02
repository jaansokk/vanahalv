import { readFileSync } from "node:fs";
import { Box3, Matrix4, Quaternion, Ray, Vector3, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import { ISO_OFFSET, SIDE_OFFSET } from "../controls";
import { PEOPLE, findThing, layersOf, statesOf } from "../made/catalogue";
import type { MadeFigure } from "../made/contract";
import { edgeAt, pulledAt, PULLS, pushedAt, PUSHES } from "../made/doorSwing";
import { placing } from "../made/moving";
import { LIES, LOWERS, RAIL, RAISES } from "../made/railWay";
import { SURFACES } from "../made/surfaces";
import { clothOf } from "./beard";
import { measured, onHead } from "./body";
import { BONES, boneNumber, frameFor, rigFor, sourceOf, type Source } from "./frame";
import type { HangFrom } from "./hang";
import { BRIM_HELD, gatheredIn, takeUp } from "./held";
import { AT_HIS_DOOR, BY_RAIL } from "./houseMoves";
import { Performer, poseAt } from "./performer";
import { makePerson, type Made } from "./person";
import { IN_HAND } from "./posture";
import { GATHERED, HELD, LIFTED_CLOTH, LOAD, POSE, TRAILING, pose, sample } from "./tables";

const read = (name: string) => {
  const bytes = readFileSync(new URL(`../../../assets/elli/${name}`, import.meta.url));
  return new Promise<{ scene: Object3D; animations: AnimationClip[] }>((ok, no) => new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "", ok, no));
};
let source: Source;
let clips: AnimationClip[];
beforeAll(async () => {
  source = sourceOf((await read("elli-body.glb")).scene);
  clips = (await read("elli-clips.glb")).animations;
});

const pace = new Float32Array(POSE);

/** A person standing in a test: its movements, its bones and where the points of its mesh are. */
function standing(figure: MadeFigure, person: Made = makePerson(figure.design, clips, source)) {
  const rig = rigFor(person.design.build, source);
  const net = person.net();
  const held = person.held.map(() => new Matrix4());
  const trail = person.trail?.joints() ?? [];
  const performer = new Performer(person.tables, person.design.moves);
  const from: HangFrom = { bones: rig.bones, inverse: person.inverses[BONES.indexOf("pelvis")]!, legs: person.legs };
  const show = (does: string, at: number) => {
    performer.step(0, { does, speed: 0, at });
    pose(rig, performer.pose);
    net?.hang(from, performer.seated, performer.seat, performer.pose[LIFTED_CLOTH], gatheredIn(rig, performer.pose));
    takeUp(rig, performer, person.held, held);
    person.trail?.lay(rig, performer.pose[TRAILING]!, performer.pose[TRAILING + 1]!, trail);
  };
  const joints = () => [...BONES.map((n) => rig.bones.get(n)!.matrixWorld), ...(net?.joints ?? []), ...held, ...trail].map((m, i) => m.clone().multiply(person.inverses[i]!));
  const points = () => {
    const now = joints();
    const g = person.geometry;
    const [p, si, sw] = ["position", "skinIndex", "skinWeight"].map((n) => g.getAttribute(n)) as [ReturnType<typeof g.getAttribute>, ReturnType<typeof g.getAttribute>, ReturnType<typeof g.getAttribute>];
    const at = new Vector3();
    const v = new Vector3();
    return Array.from({ length: p.count }, (_, i) => {
      const sum = new Vector3();
      at.fromBufferAttribute(p, i);
      for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0) sum.addScaledVector(v.copy(at).applyMatrix4(now[si.getComponent(i, k)]!), sw.getComponent(i, k));
      return sum;
    });
  };
  return { person, performer, show, points, held, trail, rig };
}
/** The numbers of the points that belong to a surface. */
const pointsOf = (person: Made, surface: string): number[] => {
  const g = person.geometry.groups.find((group) => person.surfaces[group.materialIndex!] === surface)!;
  return [...new Set(Array.from(person.geometry.index!.array.slice(g.start, g.start + g.count)))];
};

describe.each(PEOPLE.map((p) => [p.id, p] as const))("%s", (_, figure) => {
  let made: ReturnType<typeof standing>;
  beforeAll(() => {
    made = standing(figure);
  });

  it("is a whole mesh of known surfaces that a phone can draw eight of", () => {
    const { geometry, surfaces, inverses } = made.person;
    expect(geometry.index!.count / 3).toBeLessThan(15_000);
    for (const s of surfaces) expect(s in SURFACES, s).toBe(true);
    for (const n of ["position", "normal", "grain", "skinWeight"]) expect((geometry.getAttribute(n).array as Float32Array).every(Number.isFinite), n).toBe(true);
    // A normal without a direction can make a whole picture black.
    const normal = geometry.getAttribute("normal");
    const without = Array.from({ length: normal.count }, (_, i) => i).filter((i) => Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) < 0.5);
    expect(without, "normals without a direction").toEqual([]);
    expect(Math.max(...(geometry.getAttribute("skinIndex").array as Uint16Array))).toBeLessThan(inverses.length);
  });

  it("can do all it says, `stand` first, and no more", () => {
    expect(Object.keys(figure.moves)[0]).toBe("stand");
    for (const id of Object.keys(figure.moves)) expect(made.person.tables.get(id), id).not.toBeNull();
    expect(Object.keys(figure.moves).sort()).toEqual([...new Set(["stand", "walk", "run", ...Object.keys(figure.design.moves)])].sort());
  });

  it("stands as tall as it says, its feet on the ground and its head above them", () => {
    made.show("stand", 0);
    const points = made.points();
    // Points are in the size of the build, which somebody very small is made much smaller from.
    const tall = figure.height / (figure.design.scale ?? 1);
    // A wooden body has no skin, and bark all over.
    const skin = pointsOf(made.person, made.person.surfaces.includes("skin") ? "skin" : "woodCharred").map((i) => points[i]!.y);
    expect(Math.max(...skin)).toBeGreaterThan(tall * 0.965);
    expect(Math.max(...skin)).toBeLessThan(tall * 1.01);
    const low = Math.min(...points.map((p) => p.y));
    expect(low).toBeGreaterThan(-0.012);
    expect(low).toBeLessThan(0.015);
  });

  it("keeps finite and off the ground's inside in every movement, and comes round where it says it does", () => {
    for (const [id, { loops }] of Object.entries(figure.moves)) {
      const table = made.person.tables.get(id)!;
      expect(table.poses.every(Number.isFinite), id).toBe(true);
      expect(table.loops, id).toBe(loops);
      // Nothing flips over from one pose to the next, a thirtieth of a second later.
      let most = 0;
      let where = "";
      for (let f = POSE; f < table.poses.length; f += POSE) for (let i = f; i < f + BONES.length * 4; i += 4) {
        const by = 2 * Math.acos(Math.min(1, Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + table.poses[i - POSE + k]! * table.poses[i + k]!, 0))));
        if (by > most) [most, where] = [by, `${BONES[(i - f) / 4]} at ${(f / table.poses.length).toFixed(2)}`];
      }
      expect(most, `${id} ${where}`).toBeLessThan(0.75);
      if (loops) {
        const [first, last] = [table.poses.slice(0, POSE), table.poses.slice(-POSE)];
        const off = Math.max(...Array.from({ length: BONES.length }, (_, b) => 1 - Math.abs([0, 1, 2, 3].reduce((s, k) => s + first[b * 4 + k]! * last[b * 4 + k]!, 0))));
        expect(off, id).toBeLessThan(1e-3);
      }
      for (const at of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
        made.show(id, at);
        const points = made.points();
        expect(points.every((p) => Number.isFinite(p.x + p.y + p.z)), `${id} ${at}`).toBe(true);
        // A hat's brim presses into what its wearer lies on, and nothing else does.
        // What digs goes into the ground.
        const index = made.person.geometry.getAttribute("skinIndex");
        const digs = id === "dig" ? BONES.length + (made.person.net()?.joints.length ?? 0) + made.person.held.indexOf("spade") : -1;
        const low = points.reduce((a, p, i) => (p.y < a.y && index.getX(i) !== digs ? { y: p.y, i } : a), { y: 9, i: 0 });
        const by = BONES[index.getX(low.i)] ?? "cloth";
        // Who comes up out of the water begins under it.
        if (id === "rise" && at < 0.8) continue;
        expect(low.y, `${id} ${at} ${by}`).toBeGreaterThan(id === "lie" || id === "get-up" || id === "fall" ? -0.12 : by === "cloth" ? -0.015 : -0.05);
      }
    }
  });

  it("has a body on the ground for what ends there, round most of the person, and for nothing else", () => {
    const index = made.person.geometry.getAttribute("skinIndex");
    const net = made.person.net()?.joints.length ?? 0;
    const tall = figure.height / (figure.design.scale ?? 1);
    for (const [id, { loops, lies }] of Object.entries(figure.moves)) {
      // Who kneels with a palm on the floor is up on his feet again in a moment.
      if (loops || id === "palm-down") continue;
      made.show(id, 1);
      // What fell from the hands isn't the body.
      const points = made.points().filter((_, i) => index.getX(i) < BONES.length + net).map((p) => p.divideScalar(tall));
      const high = points.map((p) => p.y).sort((a, b) => a - b)[Math.floor(points.length * 0.95)]!;
      expect(high < 0.6, `${id} ends ${high.toFixed(2)} of a height up`).toBe(lies !== undefined);
      if (!lies) continue;
      const near = 0.06;
      const within = points.filter((p) => p.x > lies.x[0] - near && p.x < lies.x[1] + near && p.y < lies.y + near && p.z > lies.z[0] - near && p.z < lies.z[1] + near);
      // A king's cloak lies spread out beside him, and is only cloth.
      expect(within.length / points.length, id).toBeGreaterThan(0.65);
      // And it doesn't reach past them.
      for (const k of ["x", "z"] as const) {
        expect(Math.min(...points.map((p) => p[k])), `${id} ${k}`).toBeLessThan(lies[k][0] + near);
        expect(Math.max(...points.map((p) => p[k])), `${id} ${k}`).toBeGreaterThan(lies[k][1] - near);
      }
    }
  });

  it("keeps its legs inside what hangs round them, standing and at the ends of a stride", () => {
    if (!made.person.net()) return;
    const hem = figure.design.hangs!.hem;
    // Through a coat worn open the legs are seen in front.
    const open = figure.design.wears.some((w) => w.piece === "hanging" && w.open);
    // Somebody fresh, with no seat left under them from sitting.
    const one = standing(figure, made.person);
    for (const at of [0, 0.25, 0.5, 0.75]) {
      one.show("walk", at);
      const points = one.points();
      const index = one.person.geometry.getAttribute("skinIndex");
      const weight = one.person.geometry.getAttribute("skinWeight");
      const net = points.filter((_, i) => index.getX(i) >= BONES.length && weight.getX(i) > 0);
      const legs = new Set(["thigh_l", "thigh_r"].map((n) => BONES.indexOf(n)));
      // Seen from the side, no thigh stands out in front of the cloth at its height, or behind it.
      const bad = points.filter((p, i) => {
        if (!legs.has(index.getX(i)) || weight.getX(i) < 0.9 || p.y < hem + 0.08 || p.y > (one.person.design.build.legs * figure.height) / (figure.design.scale ?? 1) - 0.06) return false;
        const near = net.filter((q) => Math.abs(q.y - p.y) < 0.04 && Math.abs(q.x - p.x) < 0.05).map((q) => q.z);
        return near.length > 3 && ((!open && p.z > Math.max(...near) + 0.012) || p.z < Math.min(...near) - 0.012);
      });
      expect(bad.length, `${at}`).toBeLessThan(3);
    }
  });

  it("lets its hands hang outside its clothes", () => {
    made.show("stand", 0);
    const points = made.points();
    const index = made.person.geometry.getAttribute("skinIndex");
    const hand = points.filter((_, i) => index.getX(i) === BONES.indexOf("tips_l"));
    const cloth = points.filter((_, i) => index.getX(i) >= BONES.length);
    for (const h of hand) {
      const beside = cloth.filter((q) => Math.abs(q.y - h.y) < 0.05 && Math.abs(q.z - h.z) < 0.03).map((q) => q.x);
      if (beside.length) expect(h.x).toBeGreaterThan(Math.max(...beside) - 0.005);
    }
  });

  it("goes forward as fast as its feet go back", () => {
    // And who only walks still walks at 1.8, as one that hurries after Elli does: one foot is always down.
    for (const [speed, walks] of [[0.8], [1.3], [2.6], [1.8, true]] as const) {
      const { performer, person } = standing(figure, made.person);
      const rig = rigFor(person.design.build, source);
      performer.step(0, { does: "stand", speed, walks });
      const dt = 1 / 60;
      let gone = 0;
      let slid = 0;
      const last = new Map<string, Vector3>();
      for (let i = 0; i < 240; i++) {
        performer.step(dt, { does: "stand", speed, walks });
        if (walks && i % 10 === 0) {
          // The pose it has is one of its walk's.
          const table = person.tables.get("walk")!;
          const near = Array.from({ length: 240 }, (_, k) => {
            sample(table, k / 240, pace);
            return Math.max(...["thigh_l", "calf_l", "thigh_r", "calf_r"].map((n) => Math.abs(1 - Math.abs([0, 1, 2, 3].reduce((sum, c) => sum + pace[poseAt(n) + c]! * performer.pose[poseAt(n) + c]!, 0)))));
          });
          expect(Math.min(...near)).toBeLessThan(2e-3);
        }
        pose(rig, performer.pose);
        const now = ["ball_l", "ball_r"].map((n) => [n, rig.bones.get(n)!.getWorldPosition(new Vector3())] as const);
        const [name, planted] = now.reduce((a, b) => (a[1].y < b[1].y ? a : b));
        const was = last.get(name);
        if (i > 60 && was) {
          gone += speed * dt;
          slid += planted.z - was.z + speed * dt;
        }
        for (const [n, v] of now) last.set(n, v);
      }
      expect(Math.abs(slid) / gone, `${speed}`).toBeLessThan(0.12);
    }
  });
});

describe("going from one movement to the next", () => {
  it("has no jumps: from standing to walking, sitting down, and up again", () => {
    for (const figure of PEOPLE) {
      const { performer } = standing(figure);
      const dt = 1 / 60;
      const last = new Float32Array(POSE);
      let most = 0;
      for (let i = 0; i < 480; i++) {
        performer.step(dt, { does: i > 200 && i < 380 ? "sit" : "stand", speed: i > 60 && i <= 200 ? 1.2 : 0 });
        if (i > 0) for (let b = 0; b < BONES.length; b++) {
          const same = Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + last[b * 4 + k]! * performer.pose[b * 4 + k]!, 0));
          most = Math.max(most, 2 * Math.acos(Math.min(1, same)));
        }
        last.set(performer.pose.subarray(0, POSE));
      }
      // No bone turns more than about 20 degrees in a sixtieth of a second.
      expect(most, figure.id).toBeLessThan(0.35);
    }
  });

  it("has no jumps as they take up a load on the way, and put it down", () => {
    const bearers = PEOPLE.filter((p) => Object.values(p.design.moves).some((m) => m.arms));
    expect(bearers.length).toBeGreaterThan(5);
    for (const figure of bearers) {
      const load = Object.keys(figure.design.moves).find((m) => figure.design.moves[m]!.arms)!;
      const { performer } = standing(figure);
      const last = new Float32Array(POSE);
      let most = 0;
      for (let i = 0; i < 300; i++) {
        performer.step(1 / 60, { does: i > 100 && i < 200 ? load : "stand", speed: 1.2 });
        if (i > 0) for (let b = 0; b < BONES.length; b++) {
          const same = Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + last[b * 4 + k]! * performer.pose[b * 4 + k]!, 0));
          most = Math.max(most, 2 * Math.acos(Math.min(1, same)));
        }
        last.set(performer.pose.subarray(0, POSE));
      }
      expect(most, figure.id).toBeLessThan(0.35);
    }
  });
});

describe("the people beside one another", () => {
  it("walk differently: no two take the same step", () => {
    const strides = PEOPLE.filter((p) => p.id !== "man-bareheaded").map((p) => makePerson(p.design, clips, source).tables.stride.walk.toFixed(2));
    // To the centimetre, and a few may come that close.
    expect(new Set(strides).size).toBeGreaterThan(strides.length - 3);
  });
});

const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
const at = (rig: ReturnType<typeof rigFor>, bone: string) => rig.bones.get(bone)!.getWorldPosition(new Vector3());

describe.each(PEOPLE.filter((p) => p.design.stick).map((p) => [p.id, p] as const))("the stick of %s", (_, figure) => {
  const { long } = figure.design.stick!;

  it("stands on the ground and never goes under it, and the hand is on it", () => {
    const { performer, show, held, rig, person: made } = standing(figure);
    const joint = held[made.held.indexOf("stick")]!;
    for (const does of ["stand", "walk", "run", "sit"]) {
      let low = 9;
      for (const t of steps(30)) {
        show(does, t);
        expect(performer.holds, does).toBe("stick");
        const foot = new Vector3().setFromMatrixPosition(joint);
        expect(foot.y, `${does} ${t}`).toBeGreaterThan(-0.004);
        low = Math.min(low, foot.y);
        // The fist closes round the line from its foot up, below its top. The wrist may be over a short cane's knob.
        const up = new Vector3().setFromMatrixColumn(joint, 1);
        const hand = at(rig, "hand_r").lerp(at(rig, "fingers_r"), IN_HAND[0]).sub(foot);
        const high = hand.dot(up);
        expect(high, `${does} ${t}`).toBeLessThan(long);
        expect(hand.addScaledVector(up, -high).length(), `${does} ${t}`).toBeLessThan(0.09);
      }
      expect(low, does).toBeLessThan(0.004);
    }
  });

  it("is held with a wrist that bends no more than one can", () => {
    const { show, rig } = standing(figure);
    // How far the hand turns up towards its thumb, along the stick, from where the forearm goes.
    const toThumb = () => {
      const [elbow, wrist, knuckles] = ["lowerarm_r", "hand_r", "fingers_r"].map((n) => at(rig, n)) as [Vector3, Vector3, Vector3];
      const up = (v: Vector3) => (Math.asin(v.normalize().y) * 180) / Math.PI;
      return up(knuckles.sub(wrist)) - up(wrist.clone().sub(elbow));
    };
    show("stand", 0);
    expect(toThumb()).toBeLessThan(20);
    for (const does of ["walk", "sit"]) for (const t of steps(12)) {
      show(does, t);
      expect(toThumb(), `${does} ${t}`).toBeLessThan(40);
    }
  });

  it("stays where it is planted as they walk past it, and is lifted forward between", () => {
    const { performer, show, person: made } = standing(figure);
    const n = 60;
    const feet = steps(n).map((t) => {
      show("walk", t);
      return Array.from(performer.pose.subarray(HELD, HELD + 3)) as [number, number, number];
    });
    const stride = made.tables.stride.walk;
    let planted = 0;
    for (let i = 1; i <= n; i++) {
      const [a, b] = [feet[i - 1]!, feet[i]!];
      if (a[1] > 0.002 || b[1] > 0.002) continue;
      planted++;
      expect(Math.abs(b[2] - a[2] + stride / n), `${i}`).toBeLessThan((stride / n) * 0.25);
    }
    expect(planted).toBeGreaterThan(n * 0.4);
    expect(Math.max(...feet.map((f) => f[1]))).toBeGreaterThan(0.03);
  });

  it("is put away for what needs both hands", () => {
    const { performer, show } = standing(figure);
    for (const id of Object.keys(figure.design.moves)) {
      show(id, 0.5);
      const both = ["carry", "shovel", "lie", "get-up", "bite", "scoop", "hold-shovel", "raise-shovel", "tip-shovel", "shovel-rest", "bank-fire", "warm-hands", "hold-corners", "sit-down", "stamp"].includes(id);
      expect(performer.holds === "stick", id).toBe(!both);
    }
  });
});

describe("a stick that is put down", () => {
  it("is out of the hand in all they do, and both arms swing", () => {
    const figure = person("witch");
    const { person: made, performer, show, rig } = standing(figure);
    const swing = (s: "l" | "r") => {
      const z = steps(12).map((t) => (show("walk", t), at(rig, `hand_${s}`).z));
      return Math.max(...z) - Math.min(...z);
    };
    show("walk", 0.3);
    expect(performer.holds).toBe("stick");
    performer.takes(made.handsFree(), true);
    for (const does of ["stand", "walk", "run", "sit", ...Object.keys(figure.design.moves)]) {
      show(does, 0.5);
      expect(performer.holds, does).not.toBe("stick");
    }
    expect(swing("r")).toBeGreaterThan(swing("l") * 0.8);
    // And in it again once taken up.
    performer.takes(made.tables, false);
    show("walk", 0.3);
    expect(performer.holds).toBe("stick");
  });

  it("goes over from arm to arm without a jump", () => {
    const { person: made, performer } = standing(person("witch"));
    // The furthest that any of the bones turns in a frame, in degrees.
    const turnOf = (pose: Float32Array, i: number) => new Quaternion().fromArray(pose, i * 4);
    const moves = (dt: number) => {
      const was = Float32Array.from(performer.pose);
      performer.step(dt, { does: "stand", speed: 1 });
      return (Math.max(...BONES.map((_, i) => turnOf(performer.pose, i).angleTo(turnOf(was, i)))) * 180) / Math.PI;
    };
    for (let i = 0; i < 90; i++) moves(1 / 60);
    performer.takes(made.handsFree(), true);
    for (let i = 0; i < 60; i++) expect(moves(1 / 60)).toBeLessThan(12);
  });

  it("changes nothing for somebody who has none", () => {
    const { person: made } = standing(person("boy"));
    expect(made.handsFree()).toBe(made.tables);
  });
});

describe("a hat that comes off", () => {
  const made = (id: string) => {
    const { design } = PEOPLE.find((p) => p.id === id)!;
    return makePerson(design, clips, source);
  };

  it("is all that goes, with the boy's hair under it, and not the hat he holds", () => {
    const boy = made("boy");
    const bare = boy.bareheaded()!;
    const [hat, hair] = ["woolGrey", "hairBrown"].map((s) => boy.surfaces.indexOf(s as never));
    const others = (g: typeof bare) => g.groups.filter((group) => group.materialIndex !== hat).map((group) => [group.materialIndex, group.count]);
    expect(hat).toBeGreaterThanOrEqual(0);
    expect(others(bare)).toEqual(others(boy.geometry));
    expect(bare.groups.some((g) => g.materialIndex === hair)).toBe(true);
    // Of the hats only the one in his hands is left, whole.
    const joint = BONES.length + boy.net()!.joints.length + boy.held.indexOf("hat");
    const bones = boy.geometry.getAttribute("skinIndex");
    const felt = (g: typeof bare) => g.groups.filter((group) => group.materialIndex === hat).flatMap((group) => Array.from({ length: group.count }, (_, i) => bones.getX(g.index!.getX(group.start + i))));
    expect(new Set(felt(bare))).toEqual(new Set([joint]));
    expect(felt(bare).length).toBe(felt(boy.geometry).filter((bone) => bone === joint).length);
    // The points are the same ones, so it stands as he does.
    expect(bare.getAttribute("position")).toBe(boy.geometry.getAttribute("position"));
    expect(boy.bareheaded()).toBe(bare);
  });

  it("is none of somebody who has no hat", () => {
    expect(made("woman-old").bareheaded()).toBeNull();
  });
});

describe("the boy who eats, and brings gold home in his hat", () => {
  const boy = person("boy");
  /** Where the points of each hand are. */
  const handsOf = (one: ReturnType<typeof standing>) => {
    const index = one.person.geometry.getAttribute("skinIndex");
    const points = one.points();
    return (["l", "r"] as const).map((s) => points.filter((_, i) => new RegExp(`^(hand|fingers|tips|thumb)_${s}$`).test(BONES[index.getX(i)] ?? "")));
  };
  /** Takes a point to the head as it is built, in heads from its middle. */
  const inHead = (one: ReturnType<typeof standing>) => {
    const { head, at } = frameFor(boy.design.build, source);
    const back = one.rig.bones.get("Head")!.matrixWorld.clone().multiply(one.person.inverses[boneNumber("Head")]!).invert();
    return (p: Vector3) => p.clone().applyMatrix4(back).sub(at("Head")).divideScalar(head).sub(new Vector3(0, 0.435, 0.02));
  };
  const MOUTH = onHead(-0.26, 0);

  it.each([["eat", 0.45], ["eat-sitting", 0.4]] as const)("brings each hand from %s ahead to his mouth, and none of them into his face", (does, ahead) => {
    const one = standing(boy);
    const seen = steps(84).map((t) => {
      one.show(does, t);
      const own = inHead(one);
      return handsOf(one).map((points) => {
        const near = points.map(own);
        // How far off the skin of his head the nearest of it is.
        const off = near.filter((p) => p.y > -0.44 && p.y < 0.48).map((p) => {
          const skin = onHead(p.y, Math.atan2(p.x, p.z));
          return Math.hypot(p.x, p.z) - Math.hypot(skin.x, skin.z);
        });
        return { mouth: Math.min(...near.map((p) => p.distanceTo(MOUTH))), off: Math.min(9, ...off), ahead: Math.max(...points.map((p) => p.z)), up: points.reduce((sum, p) => sum + p.y / points.length, 0), low: Math.min(9, ...points.filter((p) => p.z > 0.17).map((p) => p.y)) };
      });
    });
    for (const hand of [0, 1]) {
      const all = seen.map((s) => s[hand]!);
      expect(Math.min(...all.map((s) => s.mouth)), `${hand}`).toBeLessThan(0.17);
      expect(Math.min(...all.map((s) => s.off)), `${hand}`).toBeGreaterThan(-0.03);
      // Clearly away from it again, at the wall's hole or over the table.
      const there = all.filter((s) => s.ahead > ahead);
      expect(there.length, `${hand}`).toBeGreaterThan(3);
      for (const { mouth, up } of there) {
        expect(mouth, `${hand}`).toBeGreaterThan(0.7);
        expect(up, `${hand}`).toBeGreaterThan(0.77);
        expect(up, `${hand}`).toBeLessThan(1);
      }
    }
    // The table's top is 0.75 m up, and its edge no nearer than 0.17 m ahead of his place.
    if (does === "eat-sitting") expect(Math.min(...seen.flatMap((s) => s.map(({ low }) => low)))).toBeGreaterThan(0.745);
    // One hand or the other is at his mouth for a good part of the time.
    expect(seen.filter((s) => s.some(({ mouth }) => mouth < 0.3)).length / seen.length).toBeGreaterThan(0.25);
  });

  it("begins and ends eating at a table as he sits, and stays on his seat between", () => {
    const [sit, eat] = [standing(boy), standing(boy)];
    sit.show("sit", 1);
    for (const t of [0, 1]) {
      eat.show("eat-sitting", t);
      expect(Math.max(...eat.performer.pose.map((n, i) => Math.abs(n - sit.performer.pose[i]!)))).toBeLessThan(1e-4);
    }
    for (const t of steps(20)) {
      eat.show("eat-sitting", t);
      expect(at(eat.rig, "pelvis").distanceTo(at(sit.rig, "pelvis"))).toBeLessThan(0.03);
      for (const s of ["l", "r"]) expect(at(eat.rig, `foot_${s}`).distanceTo(at(sit.rig, `foot_${s}`)), s).toBeLessThan(0.01);
    }
  });

  it("goes from sitting to eating and back with nobody seen to sit down or stand up again", () => {
    const { performer } = standing(boy);
    const rig = rigFor(boy.design.build, source);
    const dt = 1 / 60;
    const hips = new Vector3();
    for (let i = 0; i < 900; i++) {
      performer.step(dt, { does: i >= 120 && i < 700 ? "eat-sitting" : "sit", speed: 0 });
      if (i < 119) continue;
      pose(rig, performer.pose);
      if (i === 119) hips.copy(at(rig, "pelvis"));
      // The seat is under his clothes all along.
      expect(performer.seated, `${i}`).toBe(1);
      expect(performer.seat).toBe(0.45);
      expect(at(rig, "pelvis").distanceTo(hips), `${i}`).toBeLessThan(0.03);
    }
    // Up from it, he sits down again as at first.
    for (let i = 0; i < 60; i++) performer.step(dt, { does: "stand", speed: 0 });
    expect(performer.seated).toBe(0);
    performer.step(dt, { does: "sit", speed: 0 });
    expect(performer.seconds).toBe(0);
    expect(performer.seated).toBe(0);
    // Asked to eat with no sitting down before it, he has the seat under him as he comes to sit on it.
    const { performer: other } = standing(boy);
    other.step(dt, { does: "stand", speed: 0 });
    for (let i = 0; i < 70; i++) other.step(dt, { does: "eat-sitting", speed: 0 });
    expect(other.seated).toBe(1);
  });

  /** Where the hat is, which way it is open, and how far each hand is from its own side of the brim. */
  const hatIn = (one: ReturnType<typeof standing>) => {
    const joint = one.held[one.person.held.indexOf("hat")]!;
    const hands = handsOf(one);
    return { up: new Vector3().setFromMatrixColumn(joint, 1), middle: new Vector3().setFromMatrixPosition(joint), off: ([1, -1] as const).map((side, i) => Math.min(...hands[i]!.map((p) => p.distanceTo(new Vector3(side * BRIM_HELD, 0, 0).applyMatrix4(joint))))) };
  };

  it("holds the hat upright in both hands as he stands with it, walks and runs", () => {
    const one = standing(boy);
    for (const speed of [0, 0.8, 1.3, 3]) for (let i = 0; i < 90; i++) {
      one.performer.step(1 / 30, { does: "bring", speed });
      expect(one.performer.holds, `${speed}`).toBe("hat");
      // He has it once his hands have come up to it.
      if (i < 15) continue;
      pose(one.rig, one.performer.pose);
      takeUp(one.rig, one.performer, one.person.held, one.held);
      const { up, middle, off } = hatIn(one);
      expect(up.y, `${speed} ${i}`).toBeGreaterThan(0.999);
      for (const far of off) expect(far, `${speed} ${i}`).toBeLessThan(0.035);
      // Before his belly.
      expect(middle.z, `${speed} ${i}`).toBeGreaterThan(0.17);
      expect(middle.y, `${speed} ${i}`).toBeGreaterThan(0.5);
      expect(middle.y, `${speed} ${i}`).toBeLessThan(0.85);
    }
  });

  it("has the hat in his left hand as he fills it, and goes from the gold to over it and back", () => {
    const one = standing(boy);
    const seen = steps(66).map((t) => {
      one.show("fill", t);
      const { up, middle, off } = hatIn(one);
      expect(up.y, `${t}`).toBeGreaterThan(0.999);
      expect(off[0], `${t}`).toBeLessThan(0.02);
      const hand = at(one.rig, "fingers_r");
      const points = handsOf(one)[1]!;
      return { deep: Math.max(...points.map((p) => p.z)) > 0.5 && Math.min(...points.map((p) => p.y)) < 0.33, over: Math.hypot(hand.x - middle.x, hand.z - middle.z) < 0.12 && hand.y > middle.y };
    });
    // Twice a round: low into the heap, whose foot is 0.4 m ahead, and over the hat.
    const times = (which: (s: (typeof seen)[number]) => boolean) => seen.filter((s, i) => which(s) && !which(seen[(i + seen.length - 1) % seen.length]!)).length;
    expect(times((s) => s.deep)).toBe(2);
    expect(times((s) => s.over)).toBe(2);
  });

  const BERRIES = { by: "bring-light", full: "berries" } as const;
  /** Plays on for `seconds`, and tells `each` how he stands, frame by frame. */
  const plays = (one: ReturnType<typeof standing>, seconds: number, asked: Parameters<Performer["step"]>[1], each?: (i: number) => void) => {
    for (let i = 0; i < seconds * 60; i++) {
      one.performer.step(1 / 60, asked);
      pose(one.rig, one.performer.pose);
      takeUp(one.rig, one.performer, one.person.held, one.held);
      each?.(i);
    }
  };

  it("has in his hat what he is said to have in it, and else what he does it with", () => {
    const one = standing(boy);
    const shown = () => one.person.held.filter((_, i) => one.held[i]!.determinant() > 1e-6);
    const has = (asked: Parameters<Performer["step"]>[1]) => {
      plays(one, 1 / 60, asked);
      return shown();
    };
    for (const full of ["gold", "berries"] as const) for (const does of ["stand", "bring", "fill", "pick", "eat"]) {
      expect(has({ does, speed: 0, hat: { by: "bring", full } }).sort(), `${does} ${full}`).toEqual(["hat", full].sort());
      expect(has({ does, speed: 1.2, hat: { by: "bring-light", full } }).sort(), `${does} ${full}`).toEqual(["hat", full].sort());
    }
    expect(has({ does: "bring", speed: 0 }).sort()).toEqual(["gold", "hat"]);
    expect(has({ does: "fill", speed: 0 }).sort()).toEqual(["gold", "hat"]);
    expect(has({ does: "pick", speed: 0 }).sort()).toEqual(["berries", "hat"]);
    expect(has({ does: "stand", speed: 0, hat: { by: "bring" } }).sort()).toEqual(["gold", "hat"]);
    // Without a hat in his hands there is nothing in them.
    for (const does of ["stand", "eat", "sit"]) expect(has({ does, speed: 0 }), does).toEqual([]);
    expect(has({ does: "stand", speed: 1.2 })).toEqual([]);
  });

  it("has the hat of berries level at his left side as he stands, walks and runs, the right arm free", () => {
    const one = standing(boy);
    for (const speed of [0, 0.8, 1.3, 3]) {
      const swings: number[] = [];
      plays(one, 0.5, { does: "stand", speed, hat: BERRIES });
      plays(one, 3, { does: "stand", speed, hat: BERRIES }, (i) => {
        const joint = one.held[one.person.held.indexOf("hat")]!;
        const [up, middle] = [new Vector3().setFromMatrixColumn(joint, 1), new Vector3().setFromMatrixPosition(joint)];
        expect(up.y, `${speed} ${i}`).toBeGreaterThan(0.999);
        // On the left, no lower than his seat and no higher than his ribs.
        expect(middle.x, `${speed} ${i}`).toBeGreaterThan(0.1);
        expect(middle.y, `${speed} ${i}`).toBeGreaterThan(0.45);
        expect(middle.y, `${speed} ${i}`).toBeLessThan(0.85);
        swings.push(at(one.rig, "hand_r").z);
      });
      const swing = Math.max(...swings) - Math.min(...swings);
      if (speed) expect(swing, `${speed}`).toBeGreaterThan(0.1);
      else expect(swing).toBeLessThan(0.05);
    }
  });

  /** How far the left hand is from the edge of the brim, wherever round it that is. */
  const onBrim = (one: ReturnType<typeof standing>, middle: Vector3) => Math.min(...handsOf(one)[0]!.map((p) => Math.hypot(Math.hypot(p.x - middle.x, p.z - middle.z) - BRIM_HELD, p.y - middle.y)));

  it("picks among the leaves of a low shrub, a handful into the hat and the next into his mouth", () => {
    const one = standing(boy);
    const felt = one.person.held.indexOf("hat");
    const seen = steps(100).map((t) => {
      one.show("pick", t);
      const { up, middle } = hatIn(one);
      expect(up.y, `${t}`).toBeGreaterThan(0.999);
      // Its crown is 0.105 m deep under the brim, and clear of the ground.
      expect(middle.y, `${t}`).toBeGreaterThan(0.3);
      expect(one.held[felt]!.determinant(), `${t}`).toBeGreaterThan(0.5);
      // The left hand has it by the brim, wherever round it that is.
      expect(onBrim(one, middle), `${t}`).toBeLessThan(0.03);
      const points = handsOf(one)[1]!;
      const own = points.map(inHead(one));
      const hand = at(one.rig, "fingers_r");
      expect(Math.min(...points.map((p) => p.y)), `${t}`).toBeGreaterThan(0.1);
      return {
        // The middle of the tuft is 0.8 m before him, and it is 0.2 to 0.35 m high.
        leaves: Math.max(...points.map((p) => p.z)) > 0.58 && Math.min(...points.map((p) => p.y)) < 0.27,
        over: Math.hypot(hand.x - middle.x, hand.z - middle.z) < 0.17 && hand.y > middle.y,
        mouth: Math.min(...own.map((p) => p.distanceTo(MOUTH))) < 0.25,
      };
    });
    // Each of the three as often as it comes round, one after the other. The round begins among the leaves, where it ends.
    const what = seen.map((s) => (s.leaves ? "leaves" : s.mouth ? "mouth" : s.over ? "hat" : "")).filter(Boolean);
    const turns = what.filter((w, i) => w !== what[(i + what.length - 1) % what.length]);
    expect(turns.join(" ")).toBe("hat leaves mouth leaves");
  });

  it("eats with the right hand alone while the hat is in the left, and with both when it isn't", () => {
    const one = standing(boy);
    const nearest = (asked: Parameters<Performer["step"]>[1]) => {
      const near = [9, 9];
      plays(one, 1, asked);
      plays(one, 6.5, asked, (i) => {
        if (i % 4) return;
        const own = inHead(one);
        handsOf(one).forEach((points, k) => (near[k] = Math.min(near[k]!, ...points.map((p) => own(p).distanceTo(MOUTH)))));
      });
      return near;
    };
    const [left, right] = nearest({ does: "eat", speed: 0, hat: BERRIES }) as [number, number];
    expect(one.performer.doing).toBe("eat-one-handed");
    expect(right).toBeLessThan(0.17);
    expect(left).toBeGreaterThan(1);
    for (const near of nearest({ does: "eat", speed: 0 })) expect(near).toBeLessThan(0.17);
    expect(one.performer.doing).toBe("eat");
  }, 30_000);

  it("gets down to pick and up again wherever he is in it, never without the hat, and neither jumps nor sinks into the ground", () => {
    for (const leaves of [2, 3.1, 4.6, 5.7, 6.4]) {
      const one = standing(boy);
      const joint = one.held[one.person.held.indexOf("hat")]!;
      const last = new Float32Array(POSE);
      const [was, now] = [new Vector3(), new Vector3()];
      let [most, moved, low, first] = [0, 0, 9, true];
      const looks = () => {
        expect(one.performer.holds).toBe("hat");
        now.setFromMatrixPosition(joint);
        if (!first) {
          moved = Math.max(moved, now.distanceTo(was));
          for (let b = 0; b < BONES.length; b++) most = Math.max(most, 2 * Math.acos(Math.min(1, Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + last[b * 4 + k]! * one.performer.pose[b * 4 + k]!, 0)))));
        }
        low = Math.min(low, one.person.tables.lowest(one.performer.pose));
        first = false;
        was.copy(now);
        last.set(one.performer.pose.subarray(0, POSE));
      };
      plays(one, 1, { does: "pick", speed: 1.3, hat: BERRIES });
      const walks = one.person.tables.lowest(one.performer.pose);
      plays(one, leaves, { does: "pick", speed: 0, hat: BERRIES }, looks);
      plays(one, 1, { does: "pick", speed: 1.3, hat: BERRIES }, looks);
      expect(most, `${leaves}`).toBeLessThan(0.4);
      expect(moved, `${leaves}`).toBeLessThan(0.03);
      expect(low, `${leaves}`).toBeGreaterThan(Math.min(0, walks) - 0.05);
    }
  });
});

describe("a shirt that coals are carried in", () => {
  const CARRIED = ["gather-shirt", "bear-shirt", "arms-length", "coals-roll", "tip-out"];
  const men = ["man-poor", "man-rich"].map((id) => PEOPLE.find((p) => p.id === id)!);
  /** Where his shirt's cloth is that hangs below the belt, and his palms. */
  const cloth = (s: ReturnType<typeof standing>, does: string, at: number) => {
    s.show(does, at);
    const { palms } = gatheredIn(s.rig, s.performer.pose)!;
    const by = s.person.geometry.getAttribute("skinIndex");
    const hangs = (i: number) => by.getX(i) >= BONES.length && by.getX(i) < BONES.length + s.person.net()!.joints.length;
    return { points: s.points().filter((_, i) => hangs(i)), ...palms };
  };

  it.each(men.map((m) => [m.id, m] as const))("%s has it in both hands, and the coals lie in it on the cloth", (_, man) => {
    const it = standing(man);
    const coals = findThing("coals-in-shirt")!;
    // The coals alone, without the light that shines through the cloth below them.
    const lie = layersOf(coals).filter((l) => l.surface !== "clothGlow").flatMap((l) => Array.from({ length: l.geometry.getAttribute("position").count }, (_, i) => new Vector3().fromBufferAttribute(l.geometry.getAttribute("position"), i)));
    for (const at of [0, 0.3, 0.55, 0.8]) {
      const { points, l, r } = cloth(it, "bear-shirt", at);
      for (const palm of [l, r]) expect(Math.min(...points.map((p) => p.distanceTo(palm)))).toBeLessThan(0.03);
      expect(Math.abs(l.x - r.x - (coals.hands!.l[0] - coals.hands!.r[0]))).toBeLessThan(0.05);
      // Where the coals are when what is borne hangs between his palms.
      const to = l.clone().add(r).sub(new Vector3(...coals.hands!.l)).sub(new Vector3(...coals.hands!.r)).multiplyScalar(0.5);
      const under = points.filter((p) => Math.abs(p.x - to.x) < 0.09 && Math.abs(p.z - to.z - 0.04) < 0.03);
      const floor = Math.min(...under.map((p) => p.y));
      const low = Math.min(...lie.map((p) => p.y)) + to.y;
      expect(low - floor, "the coals over the cloth").toBeGreaterThan(-0.01);
      expect(low - floor, "the coals over the cloth").toBeLessThan(0.05);
      expect(Math.max(...lie.map((p) => p.y)) + to.y).toBeLessThan(l.y + 0.03);
      // None of the front hangs down behind it.
      expect(Math.min(...points.filter((p) => p.z > to.z - 0.02).map((p) => p.y))).toBeGreaterThan(l.y - 0.24);
    }
  });

  it.each(men.map((m) => [m.id, m] as const))("%s goes from one of these to the next with nothing out of place", (_, man) => {
    const s = standing(man);
    const [from, to] = [new Vector3(), new Vector3()];
    const ends = (does: string, at: number) => (s.show(does, at), ["Head", "hand_l", "hand_r", "pelvis"].map((n) => s.rig.bones.get(n)!.getWorldPosition(new Vector3())));
    CARRIED.slice(1).forEach((next, i) => {
      const a = ends(CARRIED[i]!, 1);
      ends(next, 0).forEach((p, k) => expect(from.copy(p).distanceTo(to.copy(a[k]!)), `${CARRIED[i]} to ${next}`).toBeLessThan(0.04));
    });
  });

  it("is empty again when they are tipped out, and hangs as it did", () => {
    const s = standing(men[0]!);
    const low = Math.min(...cloth(s, "tip-out", 0.4).points.map((p) => p.y));
    expect(low).toBeLessThan(0.6);
    s.show("tip-out", 1);
    expect(gatheredIn(s.rig, s.performer.pose)).toBeNull();
  });
});

describe("what the two brothers do one after another", () => {
  const brother = (id: string) => standing(PEOPLE.find((p) => p.id === id)!);
  const ORDERS: Readonly<Record<string, readonly (readonly string[])[]>> = {
    "man-poor": [["sleep-cold", "turn-over", "sleep-cold", "wake-up", "turn-bowl", "stand", "warm-hands"], ["ask-fire", "stand", "raise-rail", "leave-rail", "stand", "lower-rail", "stand"], ["one-finger", "spare-shirt", "gather-shirt", "bear-shirt", "arms-length", "coals-roll", "tip-out", "warm-hands", "draw-back", "palm-down", "watch", "set-down", "take-up", "offer-bowl", "set-down", "sit", "spoon"], ["whisper", "show-fold", "stand", "tear-bread", "bring-bread", "give-bread", "stand"]],
    "man-rich": [["open-latch", "hide-bread", "pull-shut"], ["stand", "raise-rail", "hold-rail", "leave-rail", "lower-rail", "stamp", "try-fold", "bear-shirt", "empty-palm", "ask-fire", "gather-shirt", "elbow-latch", "tip-out", "stand"], ["sit", "bowl-up", "bowl-down", "take-bread", "spoon"]],
  };

  it.each(Object.keys(ORDERS))("%s goes from each to the next without a jump", (id) => {
    for (const order of ORDERS[id]!) {
      const { performer, person } = brother(id);
      const last = new Float32Array(POSE);
      let [most, where] = [0, ""];
      order.forEach((does, n) => {
        for (let i = 0; i < (person.design.moves[does]?.seconds ?? 1) * 60 + 40; i++) {
          performer.step(1 / 60, { does, speed: 0 });
          if (n || i) for (let b = 0; b < BONES.length; b++) {
            const by = 2 * Math.acos(Math.min(1, Math.abs([0, 1, 2, 3].reduce((sum, k) => sum + last[b * 4 + k]! * performer.pose[b * 4 + k]!, 0))));
            if (by > most) [most, where] = [by, `${does} at ${(i / 60).toFixed(2)}: ${BONES[b]}`];
          }
          last.set(performer.pose.subarray(0, POSE));
        }
      });
      expect(most, where).toBeLessThan(0.4);
    }
  });

  it("lies asleep from the first where nobody saw him before, and gets up from there", () => {
    const { performer } = brother("man-poor");
    const still = brother("man-poor");
    still.show("sleep-cold", 0);
    const off = () => Math.max(...BONES.map((_, b) => 1 - Math.abs([0, 1, 2, 3].reduce((s, k) => s + performer.pose[b * 4 + k]! * still.performer.pose[b * 4 + k]!, 0))));
    performer.step(0, { does: "stand", speed: 0 });
    performer.step(1 / 60, { does: "sleep-cold", speed: 0 });
    expect(off()).toBeGreaterThan(0.1);
    performer.unseen();
    performer.step(1 / 60, { does: "sleep-cold", speed: 0 });
    expect(off()).toBeLessThan(0.01);
    expect(performer.seated).toBe(1);
  });

  it("the shirt lies over his thighs as he sits, and falls beside them", () => {
    for (const [id, does] of [["man-poor", "wake-up"], ["man-poor", "sit"], ["man-rich", "sit"]] as const) {
      const s = brother(id);
      s.show(does, 1);
      const by = s.person.geometry.getAttribute("skinIndex");
      const net = s.person.net()!.joints.length;
      const cloth = s.points().filter((_, i) => by.getX(i) >= BONES.length && by.getX(i) < BONES.length + net);
      const knee = s.rig.bones.get("calf_l")!.getWorldPosition(new Vector3());
      // Ahead of the seat, and no further out than a hand's breadth past the middle of the knee and what is round it.
      const aside = Math.max(...cloth.filter((p) => p.z > 0).map((p) => Math.abs(p.x)));
      expect(aside - Math.abs(knee.x), `${id} ${does}`).toBeLessThan(0.16);
      expect(Math.min(...cloth.filter((p) => p.z > 0).map((p) => p.y)), `${id} ${does}`).toBeGreaterThan(0.25);
    }
  });

  it("the cloth stays in his hands from the gathering up to the tipping out", () => {
    const { performer } = brother("man-poor");
    for (let i = 0; i < 120; i++) performer.step(1 / 60, { does: "gather-shirt", speed: 0 });
    for (const [does, speed] of [["bear-shirt", 0], ["bear-shirt", 1.1], ["arms-length", 0], ["coals-roll", 0]] as const) for (let i = 0; i < 60; i++) {
      performer.step(1 / 60, { does, speed });
      expect(performer.pose[GATHERED], does).toBeCloseTo(1);
    }
  });

  it("has the bread only once it is given him, as high as the other holds it out", () => {
    const [rich, poor] = [brother("man-rich"), brother("man-poor")];
    const bread = (s: typeof rich) => new Vector3().setFromMatrixPosition(s.held[s.person.held.indexOf("bread")]!);
    rich.show("take-bread", 0.45);
    expect(rich.performer.holds).toBeNull();
    rich.show("take-bread", 0.52);
    expect(rich.performer.holds).toBe("bread");
    poor.show("give-bread", 1);
    expect(Math.abs(bread(rich).y - bread(poor).y)).toBeLessThan(0.05);
  });

  /** The rail with `u` of the time gone that its state takes from `was`, `from` metres along from its pin: its middle there, up and out from the posts. */
  const railAt = (state: string, was: string, u: number, from: number) => {
    const rail = findThing("lane-rail")!;
    const { at, turn } = placing(statesOf(rail)[state]!.goes!.rail!(u, was));
    const [pin, low] = [new Vector3(1.15, RAIL.pin, RAIL.before), Math.atan((RAIL.pin - LIES.low.y) / RAIL.long)];
    return new Vector3(pin.x - Math.cos(low) * from, pin.y - Math.sin(low) * from, pin.z).applyQuaternion(turn).add(at);
  };
  it.each([
    ["man-poor", "raise-rail", "raised", "low", RAISES, 1],
    ["man-poor", "lower-rail", "lowered", "high", LOWERS, -1],
    ["man-rich", "raise-rail", "raised", "low", RAISES, -1],
    ["man-rich", "lower-rail", "lowered", "high", LOWERS, 1],
  ] as const)("%s has the rail in both hands all the way as he does %s", (id, does, state, was, takes, side) => {
    const s = brother(id);
    const { from, ahead: far } = BY_RAIL[id === "man-poor" ? "poor" : "rich"][does === "raise-rail" ? "raises" : "lowers"];
    for (let u = takes.has; u <= takes.lies; u += 0.02) {
      s.show(does, u);
      const palms = (["l", "r"] as const).map((x) => s.rig.bones.get(`hand_${x}`)!.getWorldPosition(new Vector3()).lerp(s.rig.bones.get(`fingers_${x}`)!.getWorldPosition(new Vector3()), IN_HAND[0]));
      for (const palm of palms) {
        // Before it he faces the posts, and behind them the other way.
        const rail = railAt(state, was, u, from + side * palm.x);
        const [up, ahead] = [rail.y - palm.y, far + side * (RAIL.before - rail.z) - palm.z];
        // Its underside lies on them.
        expect(Math.hypot(up - RAIL.r - 0.02, ahead), `${u.toFixed(2)}: ${up.toFixed(3)} under it, ${ahead.toFixed(3)} short of it`).toBeLessThan(0.085);
      }
    }
  });

  it.each([
    ["open-latch", PULLS, pulledAt],
    ["pull-shut", PUSHES, pushedAt],
  ] as const)("the rich one has his right hand on the door's edge as it swings and he does %s", (does, { from, to }, way) => {
    const s = brother("man-rich");
    for (let u = from; u <= to; u += 0.02) {
      // Behind it, all but shut, nobody sees him.
      if (way(u) < 0.32) continue;
      s.show(does, u);
      const at = s.rig.bones.get("hand_r")!.getWorldPosition(new Vector3()).lerp(s.rig.bones.get("fingers_r")!.getWorldPosition(new Vector3()), IN_HAND[0]);
      // He faces out of the doorway, so his left is its left side.
      const edge = edgeAt(way(u));
      const [dx, dz] = [AT_HIS_DOOR.x + at.x - edge.x, AT_HIS_DOOR.z + at.z - edge.z];
      expect(Math.hypot(dx, dz), `${u.toFixed(2)}: ${dx.toFixed(3)} ${dz.toFixed(3)}`).toBeLessThan(0.08);
      expect(at.y).toBeGreaterThan(0.95);
    }
  });

  it("they let go of the rail with their arms before them, and not out wide", () => {
    for (const id of ["man-poor", "man-rich"]) {
      const s = brother(id);
      for (const [does, seconds] of [["raise-rail", RAISES.seconds], ["leave-rail", 1.1], ["stand", 1], ["lower-rail", LOWERS.seconds], ["stand", 1]] as const) for (let i = 0; i < seconds * 60; i++) {
        s.performer.step(1 / 60, { does, speed: 0 });
        pose(s.rig, s.performer.pose);
        for (const side of ["l", "r"] as const) expect(Math.abs(s.rig.bones.get(`hand_${side}`)!.getWorldPosition(new Vector3()).x), `${id} ${does} ${(i / 60).toFixed(2)}`).toBeLessThan(0.42);
      }
    }
  });
});

describe("the shovel of coals", () => {
  const tall = PEOPLE.find((p) => p.id === "traveller-tall")!;
  /** Where the middle of its pan is, and how much lies on it. */
  const pan = (s: ReturnType<typeof standing>, does: string, at: number) => {
    s.show(does, at);
    return { at: new Vector3(0, -1.04, 0).applyMatrix4(s.held[s.person.held.indexOf("shovel")]!), full: s.performer.pose[LOAD]! };
  };

  it("goes in low and empty, comes up full at the waist, and is turned over before him", () => {
    const s = standing(tall);
    const [low, up, over, out] = [pan(s, "scoop", 0.34), pan(s, "scoop", 1), pan(s, "tip-shovel", 0.45), pan(s, "tip-shovel", 0.7)];
    expect([low.full, up.full, out.full].map(Math.round)).toEqual([0, 1, 0]);
    expect(low.at.y).toBeLessThan(0.15);
    expect(up.at.y).toBeGreaterThan(0.9);
    // Over the fold that somebody holds out to him, about a metre from the ground.
    for (const { at } of [over, out]) {
      expect(at.y).toBeGreaterThan(1);
      expect(at.y).toBeLessThan(1.25);
      expect(at.z).toBeGreaterThan(0.8);
    }
  });
});

describe("the devils", () => {
  /** Where each head's hollow is, which is made of the same number of points in every one. */
  const heads = (id: string) => {
    const one = standing(person(id));
    const stalks = person(id).design.wears.filter((w) => w.piece === "stalk").length;
    return (does: string, t: number) => {
      one.show(does, t);
      const points = one.points();
      const hollow = pointsOf(one.person, "soot").sort((a, b) => a - b).map((i) => points[i]!);
      const each = hollow.length / stalks;
      return Array.from({ length: stalks }, (_, i) => hollow.slice(i * each, (i + 1) * each).reduce((sum, p) => sum.addScaledVector(p, 1 / each), new Vector3()));
    };
  };

  it.each([["devil", 1], ["devil-three", 3], ["devil-six", 6], ["devil-twelve", 12]] as const)("%s has %i heads, which can be counted from both of the game's cameras", (id, n) => {
    const all = heads(id);
    for (const [does, t] of [["stand", 0], ["walk", 0.2], ["walk", 0.7]] as const) {
      const at = all(does, t);
      expect(at.length).toBe(n);
      for (const offset of [ISO_OFFSET, SIDE_OFFSET]) {
        const camera = new Vector3(offset.x, offset.y, offset.z);
        const seen = at.map((p) => p.clone().sub(camera).normalize());
        // No two are nearer each other than a head and a bit is high.
        for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) expect(seen[i]!.angleTo(seen[j]!) * camera.distanceTo(at[i]!), `${does} ${i} ${j} ${offset.x}`).toBeGreaterThan(0.24);
      }
    }
  });

  it("is hard: each plate of his bark turns whole with the bone it is on", () => {
    const { geometry } = standing(person("devil")).person;
    const weight = geometry.getAttribute("skinWeight");
    const index = geometry.getAttribute("skinIndex");
    const limbs = new Set(["upperarm_l", "lowerarm_l", "thigh_r", "calf_r"].map((b) => BONES.indexOf(b)));
    const [soft, all] = Array.from({ length: weight.count }, (_, i) => i).filter((i) => limbs.has(index.getX(i))).reduce(([a, b], i) => [a! + (weight.getX(i) < 0.999 ? 1 : 0), b! + 1], [0, 0]) as [number, number];
    // Only the burls over the joints are between two bones.
    expect(soft / all).toBeLessThan(0.15);
  });

  it("comes up out of the water from right under it, and never sinks again", () => {
    const one = standing(person("devil"));
    const top = steps(20).map((t) => {
      one.show("rise", t);
      return Math.max(...one.points().map((p) => p.y));
    });
    expect(top[0]!).toBeLessThan(-0.05);
    for (let i = 1; i < top.length; i++) expect(top[i]!).toBeGreaterThan(top[i - 1]! - 0.005);
    expect(at(one.rig, "foot_l").y).toBeGreaterThan(0);
  });

  it("sleeps as a stump, less than two thirds as high as he stands", () => {
    const one = standing(person("devil"));
    one.show("sleep", 1);
    expect(at(one.rig, "neck_01").y).toBeLessThan(person("devil").height * 0.55);
    expect(at(one.rig, "Head").y).toBeLessThan(at(one.rig, "neck_01").y + 0.1);
  });
});

describe("the stepmother and the devil in her clothes", () => {
  it("wear the same clothes in the same colours, so that one can stand where the other stood", () => {
    const clothes = (id: string) => person(id).design.wears.filter((w) => ["bodice", "sleeves", "hanging", "belt", "headscarf"].includes(w.piece)).map((w) => (w.piece === "sleeves" ? { ...w, to: 1 } : w));
    expect(clothes("stepmother-devil")).toEqual(clothes("stepmother"));
    expect(clothes("stepmother").length).toBeGreaterThan(5);
    const middle = (id: string) => {
      const one = standing(person(id));
      one.show("stand", 0);
      return new Box3().setFromPoints(["foot_l", "foot_r"].map((b) => at(one.rig, b))).getCenter(new Vector3());
    };
    const [her, him] = [middle("stepmother"), middle("stepmother-devil")];
    expect(Math.hypot(her.x - him.x, her.z - him.z)).toBeLessThan(0.05);
  });

  it("he has arms past his knees, and a head that hangs", () => {
    const one = standing(person("stepmother-devil"));
    one.show("stand", 0);
    for (const s of ["l", "r"]) expect(at(one.rig, `tips_${s}`).y).toBeLessThan(at(one.rig, `calf_${s}`).y);
    const looks = new Vector3(0, 0, 1).applyQuaternion(one.rig.bones.get("Head")!.getWorldQuaternion(new Quaternion()).multiply(one.rig.world.get("Head")!.clone().invert()));
    expect((Math.asin(-looks.y) * 180) / Math.PI).toBeGreaterThan(30);
  });

  it("she reaches a hand out to where a child of six has its face", () => {
    const one = standing(person("stepmother"));
    one.show("reach", 1);
    const hand = at(one.rig, "hand_r");
    expect(hand.y).toBeGreaterThan(0.75);
    expect(hand.y).toBeLessThan(1.15);
    expect(hand.z).toBeGreaterThan(0.55);
  });
});

describe("the old", () => {
  it.each(["man-old", "woman-old", "witch", "witch-humped", "traveller-bent"])("%s is bent in a curve, and looks ahead", (id) => {
    const { show, rig } = standing(person(id));
    show("stand", 0);
    const pitch = (a: string, b: string) => {
      const up = at(rig, b).sub(at(rig, a));
      return (Math.atan2(up.z, up.y) * 180) / Math.PI;
    };
    const back = [pitch("spine_01", "spine_02"), pitch("spine_02", "spine_03"), pitch("spine_03", "neck_01")];
    expect(back[2]!).toBeGreaterThan(back[0]! + 6);
    // No joint of it takes the whole bend.
    for (let i = 1; i < back.length; i++) expect(back[i]! - back[i - 1]!, `${i}`).toBeLessThan((back[2]! - back[0]!) * 0.85 + 12);
    const ahead = new Vector3(0, 0, 1).applyQuaternion(rig.bones.get("Head")!.getWorldQuaternion(new Quaternion()).multiply(rig.world.get("Head")!.clone().invert()));
    expect(Math.abs((Math.asin(ahead.y) * 180) / Math.PI)).toBeLessThan(24);
  });

  it("the humped witch's hump shows behind her head from the side, and stays below the crown of it as she stands and walks", () => {
    const one = standing(person("witch-humped"));
    const index = one.person.geometry.getAttribute("skinIndex");
    const weight = one.person.geometry.getAttribute("skinWeight");
    const [head, back] = [["Head"], ["spine_02", "spine_03"]].map((names) => names.map((n) => BONES.indexOf(n as (typeof BONES)[number])));
    const follows = (bones: number[]) => Array.from({ length: index.count }, (_, i) => i).filter((i) => weight.getX(i) > 0.9 && bones.includes(index.getX(i)));
    const [crown, hump] = [follows(head!), follows(back!)];
    for (const [does, times] of [["stand", [0]], ["walk", steps(8)]] as const) for (const t of times) {
      one.show(does, t);
      const points = one.points();
      const [a, b] = [hump, crown].map((of) => of.reduce((top, i) => (points[i]!.y > top.y ? points[i]! : top), new Vector3(0, -1, 0))) as [Vector3, Vector3];
      expect(b.y - a.y, `${does} ${t}`).toBeGreaterThan(0);
      expect(b.y - a.y, `${does} ${t}`).toBeLessThan(0.12);
      // Her head hangs before it.
      expect(b.z - a.z, `${does} ${t}`).toBeGreaterThan(0.15);
    }
  });

  it("the humped witch's nose and chin stand clear of her headscarf and of each other from the side", () => {
    const { person: made, rig } = standing(person("witch-humped"));
    const at = made.geometry.getAttribute("position");
    const index = made.geometry.getAttribute("skinIndex");
    const joint = rig.place.get("Head")!;
    // Points of the head as it rests, from its joint.
    const [face, scarf] = ["skin", "woolDark"].map((of) => pointsOf(made, of).filter((i) => BONES[index.getX(i)] === "Head").map((i) => new Vector3().fromBufferAttribute(at, i).sub(joint)));
    const front = (points: Vector3[], low: number, high: number) => Math.max(...points.filter((p) => p.y > low && p.y < high).map((p) => p.z));
    const [nose, mouth, chin] = [front(face!, 0.02, 0.07), front(face!, 0.018, 0.03), front(face!, -0.04, 0)];
    expect(nose - front(scarf!, -0.02, 0.3)).toBeGreaterThan(0.04);
    expect(chin - front(scarf!, -0.04, 0.02)).toBeGreaterThan(0.03);
    expect(Math.min(nose, chin) - mouth).toBeGreaterThan(0.015);
  });

  it("the humped witch's headscarf lies smooth from her head over to her back, with no fold through itself and no chin through it", () => {
    const one = standing(person("witch-humped"));
    const { geometry, surfaces } = one.person;
    const [bones, weights, corners] = [geometry.getAttribute("skinIndex"), geometry.getAttribute("skinWeight"), geometry.index!];
    const shares = (i: number) => new Map([0, 1, 2, 3].map((k) => [BONES[bones.getComponent(i, k)], weights.getComponent(i, k)] as const).filter(([, w]) => w > 0));
    const triangles = (surface: string, keep: (t: readonly number[]) => boolean) => geometry.groups.filter((g) => surfaces[g.materialIndex!] === surface).flatMap((g) => Array.from({ length: g.count / 3 }, (_, n) => [0, 1, 2].map((k) => corners.getX(g.start + n * 3 + k)))).filter(keep);
    // What follows her head and her back only is the scarf, and its knot and the turned edge follow the head alone.
    const cloth = triangles("woolDark", (t) => t.every((i) => [...shares(i).keys()].every((b) => b === "Head" || b === "spine_03")) && t.some((i) => shares(i).has("spine_03")));
    const skin = triangles("skin", (t) => t.every((i) => shares(i).get("Head") === 1));
    expect(cloth.length).toBeGreaterThan(700);
    for (const [does, times] of [["stand", [0]], ["walk", steps(4)], ["bite", [0.42, 0.66]], ["beckon", [0.42]]] as const) for (const t of times) {
      one.show(does, t);
      const points = one.points();
      const placed = (of: number[][]) => of.map((c) => c.map((i) => points[i]!)).map((at) => ({ at, box: new Box3().setFromPoints(at) }));
      const goes = (a: Vector3[], b: Vector3[]) => [0, 1, 2].some((k) => {
        const [from, to] = [a[k]!, a[(k + 1) % 3]!];
        const met = new Ray(from, to.clone().sub(from).normalize()).intersectTriangle(b[0]!, b[1]!, b[2]!, false, new Vector3());
        return met !== null && met.distanceTo(from) < from.distanceTo(to);
      });
      const [scarf, face] = [placed(cloth), placed(skin)];
      const touch = (a: Vector3[], b: Vector3[]) => a.some((p) => b.some((q) => p.distanceTo(q) < 1e-4));
      const through = (a: (typeof scarf)[number], b: (typeof scarf)[number]) => a.box.intersectsBox(b.box) && !touch(a.at, b.at) && (goes(a.at, b.at) || goes(b.at, a.at));
      expect(scarf.filter((a, n) => scarf.slice(n + 1).some((b) => through(a, b))).length, `itself, ${does} ${t}`).toBe(0);
      expect(scarf.filter((a) => face.some((b) => through(a, b))).length, `skin, ${does} ${t}`).toBe(0);
    }
  });

  it("hurry on foot, one foot always on the ground", () => {
    for (const id of ["man-old", "woman-old", "witch", "witch-humped", "traveller-tall", "traveller-bent"]) {
      const { show, rig } = standing(person(id));
      show("stand", 0);
      const rests = at(rig, "ball_l").y;
      for (const t of steps(24)) {
        show("run", t);
        expect(Math.min(at(rig, "ball_l").y, at(rig, "ball_r").y), `${id} ${t}`).toBeLessThan(rests + 0.02);
      }
    }
  });
});

describe("what one of them does", () => {
  /** How far a person's body reaches, without cloth that hangs loose or what they hold. */
  const reaches = (one: ReturnType<typeof standing>) => {
    const index = one.person.geometry.getAttribute("skinIndex");
    return new Box3().setFromPoints(one.points().filter((_, i) => index.getX(i) < BONES.length)).getSize(new Vector3());
  };

  it.each(["boy", "girl"])("%s curls up on the side, much smaller than lying straight", (id) => {
    const one = standing(person(id));
    one.show("lie", 1);
    const lying = reaches(one);
    one.show("curl", 1);
    expect(reaches(one).z).toBeLessThan(lying.z * 0.72);
    expect(at(one.rig, "upperarm_r").y - at(one.rig, "upperarm_l").y).toBeGreaterThan(0.12);
  });

  it.each(["witch", "witch-humped"])("the %s lies straight on a board half a metre wide", (id) => {
    const one = standing(person(id));
    one.show("lie", 1);
    const size = reaches(one);
    expect(size.x).toBeLessThan(0.5);
    expect(size.z).toBeGreaterThan(person(id).design.build.height * 0.95);
  });

  it.each(["witch", "witch-humped"])("the %s puts the twig to her mouth, and shakes her head", (id) => {
    const one = standing(person(id));
    const joint = one.held[one.person.held.indexOf("twig")]!;
    one.show("bite", 0.36);
    // Her mouth is before the head's joint and a little above it.
    const mouth = new Vector3(0, 0.035, 0.087).applyQuaternion(one.rig.bones.get("Head")!.getWorldQuaternion(new Quaternion()).multiply(one.rig.world.get("Head")!.clone().invert())).add(at(one.rig, "Head"));
    const along = [0.03, 0.06, 0.09, 0.12, 0.15].map((y) => new Vector3(0, y, 0).applyMatrix4(joint).distanceTo(mouth));
    expect(Math.min(...along)).toBeLessThan(0.05);
    const turned = [0.66, 0.74].map((t) => {
      one.show("bite", t);
      return new Vector3(0, 0, 1).applyQuaternion(one.rig.bones.get("Head")!.getWorldQuaternion(new Quaternion()).multiply(one.rig.world.get("Head")!.clone().invert())).x;
    });
    expect(turned[0]! * turned[1]!).toBeLessThan(0);
  });

  it.each([["king", "fall", "stick"], ["gentleman", "plead", "stick"], ["soldier", "fall", "rifle"]] as const)("%s has let go of what he holds at the end of %s, and it lies on the ground beside him", (id, does, what) => {
    const one = standing(person(id));
    one.show(does, 1);
    const joint = one.held[one.person.held.indexOf(what)]!;
    // A stick's joint is at its foot, and a rifle's where its trigger is.
    const [a, b] = (what === "rifle" ? [0.36, -0.94] : [0, person(id).design.stick!.long]).map((y) => new Vector3(0, y, 0).applyMatrix4(joint)) as [Vector3, Vector3];
    for (const end of [a, b]) {
      expect(end.y).toBeGreaterThan(-0.005);
      expect(end.y).toBeLessThan(0.08);
    }
    expect(Math.min(...[a, b].map((p) => p.distanceTo(at(one.rig, "hand_r"))))).toBeGreaterThan(0.15);
  });

  it("the soldier stands guard with the rifle upright on its butt in his hand, and has it on his shoulder as he walks", () => {
    const one = standing(person("soldier"));
    const [rifle, slung] = (["rifle", "slung"] as const).map((n) => one.held[one.person.held.indexOf(n)]!) as [Matrix4, Matrix4];
    one.show("guard", 0.5);
    const butt = new Vector3(0, 0.36, 0).applyMatrix4(rifle);
    expect(Math.abs(butt.y)).toBeLessThan(0.03);
    const up = new Vector3(0, -0.94, 0).applyMatrix4(rifle).sub(butt).normalize();
    expect(up.y).toBeGreaterThan(0.97);
    const hand = at(one.rig, "hand_r").sub(butt);
    expect(hand.addScaledVector(up, -hand.dot(up)).length()).toBeLessThan(0.1);
    expect(slung.determinant()).toBe(0);
    one.show("walk", 0.3);
    expect(rifle.determinant()).toBe(0);
    const onBack = BONES.length + (one.person.net()?.joints.length ?? 0) + one.person.held.indexOf("slung");
    const index = one.person.geometry.getAttribute("skinIndex");
    expect(Math.max(...one.points().filter((_, i) => index.getX(i) === onBack).map((p) => p.y))).toBeGreaterThan(person("soldier").height + 0.2);
  });

  it("the priest runs with his cassock gathered up off his feet, where he stands and as he goes", () => {
    const one = standing(person("priest"));
    const hem = () => {
      const index = one.person.geometry.getAttribute("skinIndex");
      const net = BONES.length + one.person.net()!.joints.length;
      return Math.min(...one.points().filter((_, i) => index.getX(i) >= BONES.length && index.getX(i) < net).map((p) => p.y));
    };
    one.show("stand", 0);
    expect(hem()).toBeLessThan(0.08);
    one.show("run-load", 0.4);
    expect(hem()).toBeGreaterThan(0.15);
    const { performer } = one;
    performer.step(0.02, { does: "run-load", speed: 2 });
    expect(performer.holds).toBe("sack");
  });

  it("the strong man digs into the ground, bends under a load as he walks, and holds one over his head", () => {
    const one = standing(person("strongman"));
    const joint = one.held[one.person.held.indexOf("spade")]!;
    const tip = steps(40).map((t) => {
      one.show("dig", t);
      return new Vector3(0, -1.2, 0).applyMatrix4(joint).y;
    });
    expect(Math.min(...tip)).toBeLessThan(-0.12);
    expect(Math.max(...tip)).toBeGreaterThan(0.75);
    one.show("lift", 1);
    for (const s of ["l", "r"]) expect(at(one.rig, `hand_${s}`).y).toBeGreaterThan(at(one.rig, "Head").y + 0.25);
    const { performer, rig } = one;
    for (let i = 0; i < 90; i++) performer.step(1 / 30, { does: "back", speed: 0.8 });
    pose(rig, performer.pose);
    const back = at(rig, "neck_01").sub(at(rig, "pelvis"));
    expect(Math.atan2(back.z, back.y)).toBeGreaterThan(0.6);
  });

  const bearded = PEOPLE.filter((p) => !p.design.trail && p.design.wears.some((w) => w.piece === "fullBeard"));
  it.each(bearded.map((p) => [p.id, p] as const))("the beard of %s lies on the chest and never goes into it", (_, figure) => {
    const one = standing(figure);
    const worn = figure.design.wears.find((w) => w.piece === "fullBeard")!;
    const t = measured(frameFor(figure.design.build, source));
    const front = clothOf(t, worn.off!);
    const rest = one.person.geometry.getAttribute("position");
    const off = (p: Vector3) => p.z - front(p.x, p.y);
    // What is behind may touch the clothes, or be hidden in them.
    const shows = pointsOf(one.person, worn.of).filter((i) => off(new Vector3().fromBufferAttribute(rest, i)) > 0.012);
    const [upper, lower] = (["spine_03", "spine_02"] as const).map((n) => ({ n, inverse: one.person.inverses[boneNumber(n)]! })) as [{ n: string; inverse: Matrix4 }, { n: string; inverse: Matrix4 }];
    const from = ({ n, inverse }: typeof upper) => one.rig.bones.get(n)!.matrixWorld.clone().multiply(inverse).invert();
    for (const does of Object.keys(figure.moves)) {
      let inside = 0;
      for (const at of steps(20)) {
        one.show(does, at);
        const points = one.points();
        const [chest, waist] = [from(upper), from(lower)];
        inside += shows.filter((i) => {
          const p = points[i]!.clone().applyMatrix4(chest);
          return off(p.y < t.y.chest ? points[i]!.clone().applyMatrix4(waist) : p) < -0.005 && front(p.x, p.y) > -1;
        }).length;
      }
      expect(inside / (shows.length * 21), does).toBeLessThan(0.01);
    }
  });

  it("a beard hangs straight down from the chin of a man who bends", () => {
    for (const id of ["traveller-tall", "traveller-bent"]) {
      const one = standing(person(id));
      // The lowest he bends as he shovels.
      const down = steps(20).map((t) => {
        one.show("shovel", t);
        const [chin, end] = [one.trail[0]!, one.trail.at(-1)!].map((m) => new Vector3().setFromMatrixPosition(m)) as [Vector3, Vector3];
        return { head: at(one.rig, "Head").y, slant: chin.clone().sub(end).normalize().y };
      });
      expect(down.sort((a, b) => a.head - b.head)[0]!.slant, id).toBeGreaterThan(0.95);
    }
  });

  it("the thumb-sized man's beard keeps its length, trails behind him, and holds him up when it is caught", () => {
    const one = standing(person("thumb-man"));
    const { long } = person("thumb-man").design.trail!;
    const line = () => one.trail.map((m) => new Vector3().setFromMatrixPosition(m));
    for (const [does, t] of [["stand", 0], ["walk", 0.3], ["run", 0.6], ["jump", 0.55], ["hang", 0.2], ["lift", 1]] as const) {
      one.show(does, t);
      const points = line();
      const whole = points.slice(1).reduce((sum, p, i) => sum + p.distanceTo(points[i]!), 0);
      expect(Math.abs(whole / long - 1), does).toBeLessThan(0.08);
      if (does !== "hang") expect(points.at(-1)!.z, does).toBeLessThan(-2.5);
      else {
        expect(Math.max(...points.map((p) => p.y))).toBeGreaterThan(at(one.rig, "Head").y + 0.5);
        for (const s of ["l", "r"]) expect(at(one.rig, `foot_${s}`).y).toBeGreaterThan(0.4);
      }
    }
  });

  it("the old woman puts a fingertip to what is at the height of her chest, an arm's length ahead of her", () => {
    const one = standing(person("woman-old"));
    one.show("point", 1);
    const joint = one.held[one.person.held.indexOf("finger")]!;
    const tip = new Vector3(0, 0.1, 0).applyMatrix4(joint);
    expect(Math.abs(tip.x)).toBeLessThan(0.08);
    expect(Math.abs(tip.y - 0.98)).toBeLessThan(0.05);
    expect(Math.abs(tip.z - 0.75)).toBeLessThan(0.06);
    expect(new Vector3().setFromMatrixColumn(joint, 1).z).toBeGreaterThan(0.9);
  });

  it.each([["finger-or-hat", -1], ["finger-or-plate", 0]] as const)("the boy sits and looks from his finger to what lies there, and to who sits at his left (%s)", (does, aside) => {
    const one = standing(person("boy"));
    /** Where his face is turned: to his left, and up. */
    const looks = (t: number) => {
      one.show(does, t);
      const head = one.rig.bones.get("Head")!.matrixWorld.clone().multiply(one.person.inverses[boneNumber("Head")]!);
      return new Vector3(0, 0, 1).transformDirection(head);
    };
    looks(0.23);
    const joint = one.held[one.person.held.indexOf("finger")]!;
    const [tip, head] = [new Vector3(0, 0.1, 0).applyMatrix4(joint), at(one.rig, "Head")];
    // Up beside his face, clear of it, and he looks at it.
    expect(new Vector3().setFromMatrixColumn(joint, 1).y).toBeGreaterThan(0.8);
    expect(tip.y - head.y).toBeGreaterThan(0);
    expect(tip.x - head.x).toBeGreaterThan(0.17);
    expect(looks(0.23).angleTo(tip.clone().sub(head).setY(0).normalize())).toBeLessThan(0.45);
    const [there, her] = [looks(0.5), looks(0.75)];
    expect(there.y).toBeLessThan(-0.3);
    if (aside) expect(there.x).toBeLessThan(-0.3);
    else expect(Math.abs(there.x)).toBeLessThan(0.25);
    expect(her.x).toBeGreaterThan(0.5);
    expect(her.y).toBeGreaterThan(there.y + 0.2);
  });

  it("the old woman's hand reaches the ground, and comes up before her face", () => {
    const one = standing(person("woman-old"));
    one.show("lift", 0.47);
    expect(at(one.rig, "tips_r").y).toBeLessThan(0.14);
    one.show("lift", 1);
    expect(at(one.rig, "Head").y - at(one.rig, "hand_r").y).toBeLessThan(0.4);
  });

  it.each(PEOPLE.filter((p) => "chop" in p.moves).map((p) => p.id))("%s swings the axe before him in one upright plane, its edge first", (id) => {
    const one = standing(person(id));
    const joint = one.held[one.person.held.indexOf("axe")]!;
    const swung = steps(60).map((t) => {
      one.show("chop", Math.min(t, 0.999));
      return { t, along: new Vector3().setFromMatrixColumn(joint, 1), edge: new Vector3().setFromMatrixColumn(joint, 2), head: new Vector3(0, 0.325, 0).applyMatrix4(joint), elbow: at(one.rig, "lowerarm_r"), hands: at(one.rig, "hand_l").y - at(one.rig, "Head").y };
    });
    for (const { t, along, head } of swung) {
      expect(Math.abs(along.x), `${t}`).toBeLessThan(0.05);
      expect(Math.abs(head.x), `${t}`).toBeLessThan(0.05);
    }
    // From over his head and behind it to low before him, by the way its edge faces.
    const down = swung.filter(({ t }) => t >= 0.75);
    expect(down[0]!.hands).toBeGreaterThan(0.1);
    expect(down[0]!.head.z).toBeLessThan(0);
    expect(down.at(-1)!.head.y).toBeLessThan(0.7);
    expect(down.at(-1)!.along.z).toBeGreaterThan(0.95);
    down.slice(1).forEach(({ t, edge, head }, i) => expect(head.clone().sub(down[i]!.head).normalize().dot(edge), `${t}`).toBeGreaterThan(t > 0.85 ? 0.8 : 0.4));
    // His elbow doesn't jump from one side to the other on the way.
    swung.slice(1).forEach(({ t, elbow }, i) => expect(elbow.distanceTo(swung[i]!.elbow), `${t}`).toBeLessThan(0.16));
  });

  it.each(["traveller-tall", "traveller-bent"])("%s shovels from the ground to the side at the waist, and has the shovel for nothing else", (id) => {
    const one = standing(person(id));
    const joint = one.held[one.person.held.indexOf("shovel")]!;
    const pan = (t: number) => {
      one.show("shovel", t);
      return new Vector3(0, -1.2, 0).applyMatrix4(joint);
    };
    const low = Math.min(...steps(40).map((t) => pan(t).y));
    expect(low).toBeGreaterThan(-0.045);
    expect(low).toBeLessThan(0.03);
    const tips = pan(0.66);
    expect(tips.x).toBeGreaterThan(0.7);
    expect(tips.y).toBeGreaterThan(0.75);
    for (const does of ["stand", "walk", "run", "sit"]) {
      one.show(does, 0.5);
      expect(joint.determinant(), does).toBe(0);
    }
  });
});
