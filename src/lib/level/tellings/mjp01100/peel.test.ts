// The witch goes into the oven on a peel that Elli and the boy carry, played on their own bones from
// everywhere Elli can take hold of it: both get to their places, their hands are on the wood for as long as
// they have it, their feet stand still but for their steps, and nobody is in anything or in the other.
import { readFileSync } from "node:fs";
import { Box3, Group, Triangle, Vector3, type AnimationClip } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Place } from "@vanahalv/level";
import level from "../mjp01100.level";
import { CHILD } from "../../../figure";
import { BONES, rigFor, sourceOf } from "../../../figures/frame";
import { layHeld } from "../../../figures/holds";
import { reachOf } from "../../../figures/posture";
import { POSE } from "../../../figures/tables";
import { gaitClips, poser, rigOf, type Rig } from "../../../gait";
import { CLIPS } from "../../../locomotion";
import { findPerson, findThing, layersOf } from "../../../made/catalogue";
import { reshape, shapeOf } from "../../../reshape";
import type { Vec3 } from "../../../traversal/body";
import { bodyAtWork, handsAtWork } from "../../../workPose";
import { bodyOf, elliParts, inTheWay, nearest, type Part } from "../../bodies";
import { companyParts, gather, heightIn } from "../../companions";
import { actOut } from "../../companionsTesting";
import { pointOn } from "../../gliding";
import { ELLI, elliHolds, hasHold, sizeOf, wristOf, type Holder } from "../../holding";
import { glidingIn, holdingIn, lengthOf, type Staging } from "../../moments";
import { does, offered, together } from "../../playTesting";
import { arrivalAt, arrive, commitStaged, interact } from "../../state";
import { STANDS, through } from "./through";
import { by } from "./way";

const load = (name: string): Promise<{ scene: Group; animations: AnimationClip[] }> => {
  const bytes = readFileSync(new URL(`../../../../../assets/elli/${name}`, import.meta.url));
  return new Promise((ok, no) => new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "", ok, no));
};
const here = (x: number, z: number): Place => ({ location: "room", ...by(x, z) });

const MOMENT = level.moments!.find((m) => m.id === "in-she-goes")!;
const [WOOD, HANDLE] = [STANDS.byTheWood, STANDS.byTheHandle].map(([x, z]): Place => ({ location: "room", x, z })) as [Place, Place];
const lit = does(level, through(level).find((s) => s.name === "the-witch-is-in")!.state, "put-wood-in-the-oven", WOOD);
const lying = arrive(level, lit, arrivalAt(level, lit, WOOD, true, null, together(lit, WOOD))!.id, WOOD, together(lit, WOOD));
/** The witch has lain down on it. */
const down = commitStaged(level, lying.state, lying.events.find((e) => e.kind === "staged")!.staged).state;
const PEEL = { place: { y: 0, ...(down.world.objects.peel!.place as Place) }, yaw: down.world.objects.peel!.yaw };

/** Everywhere on the floor she could stand and be offered it. */
const FROM: Place[] = [];
const FULL = inTheWay(level, down.world, 0.1, companyParts(level, gather(level, down, HANDLE, down.checkpoint)));
const room = (p: Place) => FULL.every((o) => nearest(elliParts({ ...p, y: 0 }), o) > 0.01);
for (let x = -1; x <= 2.4; x += 0.1) for (let z = 1.6; z <= 3.8; z += 0.1) if (room(here(x, z)) && offered(level, down, here(x, z)) === "push-the-peel") FROM.push(here(x, z));

/** What nobody may be in: the oven and its board, the table, the wood, and the blocks, which stay where they are. */
const boxesOf = (id: string): Part[] => {
  const [o, now] = [level.objects!.find((x) => x.id === id)!, down.world.objects[id]!];
  return bodyOf(id, (o.boxes ?? []).filter((b) => !b.in || b.in.includes(now.state)), now.place as Vec3, now.yaw);
};
const BLOCKS: Part[] = layersOf(findThing("bread-peel")!)
  .filter((l) => l.part === "blocks")
  .flatMap(({ geometry }) => {
    // Two in one: one to each side of their middle.
    const p = geometry.getAttribute("position");
    const all = Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i));
    const middle = new Box3().setFromPoints(all).getCenter(new Vector3()).x;
    return [all.filter((v) => v.x < middle), all.filter((v) => v.x > middle)].flatMap((side) => {
      const b = new Box3().setFromPoints(side);
      const [at, size] = [b.getCenter(new Vector3()), b.getSize(new Vector3())];
      return bodyOf("blocks", [{ at: [at.x, at.y, at.z], size: [size.x, size.y, size.z] }], PEEL.place, PEEL.yaw);
    });
  });
const STANDING: Readonly<Record<string, readonly Part[]>> = { oven: boxesOf("oven"), table: boxesOf("table"), blocks: BLOCKS };

const SIDES = ["l", "r"] as const;
/** The bones that are in their body's middle or at the ends of their limbs, and how thick they are there. */
const BODY_BONES = ["pelvis", "spine_02", "Head", "calf_l", "calf_r", "foot_l", "foot_r", "ball_l", "ball_r", "lowerarm_l", "lowerarm_r"] as const;

interface Posed {
  bones: Readonly<Record<string, Vector3>>;
}
let poses: Readonly<Record<string, (h: Holder) => Posed>>;
beforeAll(async () => {
  const body = (await load("elli-body.glb")).scene;
  const clips = (await load("elli-clips.glb")).animations;
  const plan = reshape(clone(body) as Group, CHILD.height, shapeOf("child", "fuller"));
  const elli: Rig = rigOf(body, plan);
  elli.model.scale.setScalar(plan.scale);
  const parent = new Group().add(elli.model);
  const stand = poser(gaitClips(clips, plan, body, false).find((c) => c.name === CLIPS.idle)!, elli);
  const FOOTING = { feet: { x: 0, y: 0, z: 0 }, ahead: new Vector3(0, 0, 1), across: new Vector3(1, 0, 0) };

  const { design } = findPerson("boy")!;
  const boy = rigFor(design.build, sourceOf(body));
  const reach = reachOf(boy);

  // Each is posed where they stand themselves, and then set down in the room.
  const inRoom = (rig: Rig, names: readonly string[], { place, yaw }: Holder): Posed => ({
    bones: Object.fromEntries(names.map((n) => [n, rig.bones.get(n)!.getWorldPosition(new Vector3()).applyAxisAngle(new Vector3(0, 1, 0), (yaw * Math.PI) / 180).add(new Vector3(place.x, 0, place.z))])),
  });
  const names = [...BODY_BONES, "hand_l", "hand_r"];
  expect(names.filter((n) => !BONES.includes(n as never))).toEqual([]);
  poses = {
    [ELLI]: (h) => {
      elli.model.position.set(0, 0, 0);
      stand(0);
      parent.updateMatrixWorld(true);
      const p = elliHolds(h.now);
      bodyAtWork(elli.model, elli.bones, p, FOOTING);
      handsAtWork(elli.bones, p, FOOTING);
      parent.updateMatrixWorld(true);
      return inRoom(elli, names, h);
    },
    boy: (h) => {
      layHeld(boy, design.build, reach, h.now, new Float32Array(POSE));
      return inRoom(boy, names, h);
    },
  };
});

const BOTH = [ELLI, "boy"] as const;
const heldBy = (st: Staging, who: string): Holder | null => {
  const h = holdingIn(level, down.world, st, who);
  return h && hasHold(h) ? h : null;
};
const played = (from: Place, each: Parameters<typeof actOut>[6]) => actOut(level, down, gather(level, down, from, down.checkpoint), "in-she-goes", from, 1 / 60, each);
/** The moment's every so manieth frame in which both have it with both hands, without playing it out. */
function* carrying(step = 1 / 20): Generator<{ st: Staging; holders: Readonly<Record<string, Holder>> }> {
  for (const [beat, b] of MOMENT.beats.entries())
    for (let at = 0; at < b.seconds; at += step) {
      const st = { moment: "in-she-goes", beat, at, ran: 0 };
      const [elli, boy] = BOTH.map((who) => heldBy(st, who));
      if (elli?.now.weight === 1 && boy?.now.weight === 1) yield { st, holders: { [ELLI]: elli, boy } };
    }
}

describe("the peel", () => {
  it("is offered from all round it", () => {
    expect(FROM.length).toBeGreaterThan(200);
    for (const at of [WOOD, HANDLE, here(0.2, 1.9), here(1.9, 2.6), here(0.4, 3.4)]) expect(offered(level, down, at)).toBe("push-the-peel");
  });

  it("is taken hold of by both at once, from wherever she says so, and nobody waits for long", () => {
    for (const from of FROM) {
      let begun = 0;
      let apart = 0;
      played(from, (c, st, feet) => {
        if (st.beat < 2) begun = st.ran;
        else if (st.beat === 2 && apart === 0) {
          const boy = c.walkers.find((w) => w.id === "boy")!;
          const [hers, his] = [heldBy(st, ELLI)!.place, heldBy(st, "boy")!.place];
          apart = Math.max(Math.hypot(feet.x - hers.x, feet.z - hers.z), Math.hypot(boy.x - his.x, boy.z - his.z), 1e-9);
        }
      });
      // Longer only from beside the oven, where she has to go round everything.
      expect([from, begun < (from.x < by(-0.95, 0).x ? 4.4 : 3.5), apart < 0.15]).toEqual([from, true, true]);
    }
  }, 30_000);

  it("goes into the oven with her on it, and leaves the world as pushing it did", () => {
    const { company, seconds } = played(HANDLE, undefined);
    expect(seconds).toBeLessThan(lengthOf(MOMENT) + 2.5);
    expect(company.walkers.map((w) => [w.id, w.holds, w.tilt])).toEqual([["boy", undefined, undefined]]);
    const staged = interact(level, down, "push-the-peel", HANDLE, undefined, together(down, HANDLE)).events.find((e) => e.kind === "staged")!.staged;
    const { world, checkpoint } = commitStaged(level, down, staged).state;
    expect([world.objects.peel!.state, world.objects.oven!.state, world.objects.hat!.state, world.objects.peel!.place]).toEqual(["blocks", "shut", "worn", down.world.objects.peel!.place]);
    expect([world.companions!.witch!.doing, world.companions!.boy!.doing, world.solved.includes("oven-shut"), checkpoint]).toEqual(["away", "waiting", true, "by-the-oven"]);
  });

  it("is seen in the oven with her on it until the board is before them, and its blocks stay where they stood", () => {
    const shuts = MOMENT.beats.findIndex((b) => b.objects?.oven?.state === "shut");
    for (const b of MOMENT.beats.slice(0, shuts + 1)) expect([b.objects?.peel, b.vanish]).toEqual([undefined, undefined]);
    const goes = MOMENT.beats[shuts + 1]!;
    expect([goes.objects!.peel!.state, goes.vanish]).toEqual(["blocks", ["witch"]]);
    expect(MOMENT.beats.slice(shuts).reduce((sum, b) => sum + b.seconds, 0)).toBeGreaterThan(1.2);
  });

  it("is held by its wood, and their hands are there for as long as they have it", () => {
    // How far a grip's palm is from the wood's own faces.
    const wood = layersOf(findThing("bread-peel")!)
      .filter((l) => l.part === "peel")
      .flatMap(({ geometry }) => {
        const p = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position");
        return Array.from({ length: p.count / 3 }, (_, i) => new Triangle().setFromAttributeAndIndices(p, i * 3, i * 3 + 1, i * 3 + 2));
      });
    const on = new Vector3();
    const far = ([x, y, z]: readonly [number, number, number]) => Math.min(...wood.map((t) => t.closestPointToPoint(new Vector3(x, y, z), on).distanceTo(new Vector3(x, y, z))));
    let looked = 0;
    for (const { st, holders } of carrying()) {
      // On their way from the one grip to the other their hands are off it.
      if (MOMENT.beats[st.beat]!.holds) continue;
      const lies = glidingIn(level, down.world, st).peel ?? PEEL.place;
      const holds = MOMENT.beats.slice(0, st.beat + 1).filter((b) => b.holds).at(-1)!.holds!;
      for (const who of BOTH) {
        const grip = who === ELLI ? holds.elli! : holds.with![who]!;
        const { place, yaw, now } = holders[who]!;
        const { bones } = poses[who]!(holders[who]!);
        for (const s of SIDES) {
          looked++;
          const palm = pointOn(lies, PEEL.yaw, grip[s]);
          const size = who === ELLI ? 1 : sizeOf(heightIn(level, who));
          // The wrist is where the rules have it for that palm, and no further from it than a hand is long.
          const wrist = new Vector3().copy(wristOf(now, s, 0.05 * size) as Vector3).applyAxisAngle(new Vector3(0, 1, 0), (yaw * Math.PI) / 180).add(new Vector3(place.x, 0, place.z));
          expect(bones[`hand_${s}`]!.distanceTo(wrist)).toBeLessThan(0.03);
          expect(bones[`hand_${s}`]!.distanceTo(palm as Vector3)).toBeLessThan(0.1 * size);
        }
      }
    }
    expect(looked).toBeGreaterThan(300);
    for (const { holds } of MOMENT.beats) for (const g of holds ? [holds.elli!, holds.with!.boy!] : []) for (const s of SIDES) expect(far(g[s])).toBeLessThan(0.03);
  });

  it("is carried past everything: nobody is in the oven, the table, the wood, the blocks or the other", () => {
    for (const { st, holders } of carrying(1 / 10)) {
      for (const who of BOTH) {
        const { bones } = poses[who]!(holders[who]!);
        for (const n of BODY_BONES) {
          const p = bones[n]!;
          const post = [{ id: n, x: p.x, z: p.z, r: 0.03, y0: p.y - 0.03, y1: p.y + 0.03 }];
          for (const [what, parts] of Object.entries(STANDING)) for (const part of parts) expect([st.beat, who, n, what, nearest(post, part) > 0]).toEqual([st.beat, who, n, what, true]);
        }
      }
      const [a, b] = BOTH.map((who) => holders[who]!.place) as [{ x: number; z: number }, { x: number; z: number }];
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6);
    }
    // And on her way to it and from it her body isn't either.
    for (const from of [WOOD, HANDLE])
      played(from, (_, st, feet) => {
        for (const [what, parts] of Object.entries(STANDING)) for (const part of parts) expect([st.beat, what, nearest(elliParts(feet), part) > (what === "blocks" ? -0.06 : -0.01)]).toEqual([st.beat, what, true]);
      });
  });

  it("is walked with, not slid with: a foot goes only while it is lifted", () => {
    const was: Record<string, { x: number; z: number; y: number }> = {};
    let steps = 0;
    for (const { holders } of carrying(1 / 60))
      for (const who of BOTH) {
        const { place, yaw, now } = holders[who]!;
        for (const s of SIDES) {
          const p = new Vector3(now.feet[s].x, now.feet[s].y, now.feet[s].z).applyAxisAngle(new Vector3(0, 1, 0), (yaw * Math.PI) / 180).add(new Vector3(place.x, 0, place.z));
          const before = was[who + s];
          if (before && before.y < 1e-6 && p.y < 1e-6) expect(Math.hypot(p.x - before.x, p.z - before.z)).toBeLessThan(0.002);
          if (before && before.y < 1e-6 && p.y > 1e-6) steps++;
          was[who + s] = { x: p.x, y: p.y, z: p.z };
        }
      }
    expect(steps).toBeGreaterThan(30);
  });

  it("goes nowhere but in their hands until its last slide, off its blocks and onto the oven's floor, and through neither", () => {
    const [floor, lip, top] = [0.24, by(-1.035, 0).x, 0.2585];
    for (const [beat, b] of MOMENT.beats.entries()) {
      // As they let go of it, it slides on by itself.
      if (!b.glides || beat > MOMENT.beats.findIndex((x) => x.holds === null)) continue;
      for (let at = 0; at <= b.seconds; at += 0.05) {
        const st = { moment: "in-she-goes", beat, at, ran: 0 };
        const lies = glidingIn(level, down.world, st).peel!;
        expect([beat, lies.part, ...BOTH.map((who) => heldBy(st, who)?.now.weight)]).toEqual([beat, "peel", 1, 1]);
        for (const side of [-0.29, 0.29])
          for (let x = -0.4; x <= 1.05; x += 0.05) {
            const under = pointOn(lies, PEEL.yaw, [x, 0.259, side]);
            if (under.x < lip) expect([beat, at, x, under.y > floor - 0.003]).toEqual([beat, at, x, true]);
            for (const o of BLOCKS as { center: Vec3; half: Vec3 }[]) if (Math.abs(under.x - o.center.x) < o.half.x) expect([beat, at, x, under.y > top - 0.004]).toEqual([beat, at, x, true]);
          }
      }
    }
  });
});
