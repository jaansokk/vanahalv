import { readFileSync } from "node:fs";
import { Box3, Matrix4, Quaternion, Vector3, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import { PEOPLE } from "../made/catalogue";
import type { MadeFigure } from "../made/contract";
import { SURFACES } from "../made/surfaces";
import { BONES, rigFor, sourceOf, type Source } from "./frame";
import type { HangFrom } from "./hang";
import { takeUp } from "./held";
import { Performer } from "./performer";
import { makePerson, type Made } from "./person";
import { HELD, POSE, pose } from "./tables";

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

/** A person standing in a test: its movements, its bones and where the points of its mesh are. */
function standing(figure: MadeFigure, person: Made = makePerson(figure.design, clips, source)) {
  const rig = rigFor(person.design.build, source);
  const net = person.net();
  const held = person.held.map(() => new Matrix4());
  const performer = new Performer(person.tables, person.design.moves);
  const from: HangFrom = { bones: rig.bones, inverse: person.inverses[BONES.indexOf("pelvis")]!, legs: person.legs };
  const show = (does: string, at: number) => {
    performer.step(0, { does, speed: 0, at });
    pose(rig, performer.pose);
    net?.hang(from, performer.seated, performer.seat);
    takeUp(rig, performer, person.held, held);
  };
  const joints = () => [...BONES.map((n) => rig.bones.get(n)!.matrixWorld), ...(net?.joints ?? []), ...held].map((m, i) => m.clone().multiply(person.inverses[i]!));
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
  return { person, performer, show, points, held, rig };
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
    const skin = pointsOf(made.person, "skin").map((i) => points[i]!.y);
    expect(Math.max(...skin)).toBeGreaterThan(figure.height * 0.965);
    expect(Math.max(...skin)).toBeLessThan(figure.height * 1.01);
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
        const low = points.reduce((a, p, i) => (p.y < a.y ? { y: p.y, i } : a), { y: 9, i: 0 });
        const by = BONES[made.person.geometry.getAttribute("skinIndex").getX(low.i)] ?? "cloth";
        expect(low.y, `${id} ${at} ${by}`).toBeGreaterThan(id === "lie" || id === "fall" ? -0.12 : by === "cloth" ? -0.015 : -0.05);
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
        if (!legs.has(index.getX(i)) || weight.getX(i) < 0.9 || p.y < hem + 0.08 || p.y > one.person.design.build.legs * figure.height - 0.06) return false;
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
    for (const speed of [0.8, 1.3, 2.6]) {
      const { performer, person } = standing(figure, made.person);
      const rig = rigFor(person.design.build, source);
      performer.step(0, { does: "stand", speed });
      const dt = 1 / 60;
      let gone = 0;
      let slid = 0;
      const last = new Map<string, Vector3>();
      for (let i = 0; i < 240; i++) {
        performer.step(dt, { does: "stand", speed });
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
});

describe("the people beside one another", () => {
  it("walk differently: no two take the same step", () => {
    const strides = PEOPLE.filter((p) => p.id !== "man-bareheaded").map((p) => makePerson(p.design, clips, source).tables.stride.walk.toFixed(2));
    expect(new Set(strides).size).toBeGreaterThan(strides.length - 2);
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
        // The hand closes round the line from its foot up, below its top.
        const up = new Vector3().setFromMatrixColumn(joint, 1);
        const hand = at(rig, "hand_r").sub(foot);
        const high = hand.dot(up);
        expect(high, `${does} ${t}`).toBeLessThan(long);
        expect(hand.addScaledVector(up, -high).length(), `${does} ${t}`).toBeLessThan(0.09);
      }
      expect(low, does).toBeLessThan(0.004);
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
      const both = ["carry", "shovel", "lie", "bite"].includes(id);
      expect(performer.holds === "stick", id).toBe(!both);
    }
  });
});

describe("the old", () => {
  it.each(["man-old", "woman-old", "witch", "traveller-bent"])("%s is bent in a curve, and looks ahead", (id) => {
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

  it("hurry on foot, one foot always on the ground", () => {
    for (const id of ["man-old", "woman-old", "witch", "traveller-tall", "traveller-bent"]) {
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

  it("the witch lies straight on a board half a metre wide", () => {
    const one = standing(person("witch"));
    one.show("lie", 1);
    const size = reaches(one);
    expect(size.x).toBeLessThan(0.5);
    expect(size.z).toBeGreaterThan(person("witch").design.build.height * 0.95);
  });

  it("the witch's twig goes to her mouth, and she shakes her head", () => {
    const one = standing(person("witch"));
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

  it("the old woman's hand reaches the ground, and comes up before her face", () => {
    const one = standing(person("woman-old"));
    one.show("lift", 0.47);
    expect(at(one.rig, "tips_r").y).toBeLessThan(0.14);
    one.show("lift", 1);
    expect(at(one.rig, "Head").y - at(one.rig, "hand_r").y).toBeLessThan(0.4);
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
