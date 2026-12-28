// The bench that takes six (./things/seat.ts): it stands as it grows and cracks, and its planks go
// round those who sit on it, make a mouth that is clear of them, and shut so that nothing of them is
// seen from the game's camera.
import { Box3, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Object3D, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ISO_OFFSET } from "../controls";
import { findThing, kindsOf, layersOf, poseOf, statesOf } from "./catalogue";
import { placing, swarming, type Placing } from "./moving";

const seat = findThing("seat-for-six")!;
const swarm = seat.swarm!;
const ALL = Array.from({ length: swarm.count }, (_, i) => i);
const LEGS = ["leg-left-front", "leg-left-back", "leg-right-front", "leg-right-back"];

/** A part's box as a state has it. */
function box(state: string, ...parts: readonly string[]): Box3 {
  const out = new Box3();
  for (const part of parts) {
    const { at, turn, scale } = placing(poseOf(seat, state, part));
    for (const l of layersOf(seat).filter((x) => x.part === part)) {
      const p = l.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++) out.expandByPoint(new Vector3(p.getX(i), p.getY(i), p.getZ(i)).multiply(scale).applyQuaternion(turn).add(at));
    }
  }
  return out;
}

/** Where every plank is, `seconds` into `state`, after all of `from`. */
const planks = (state: string, seconds = Infinity, from?: string): Placing[] => {
  const takes = statesOf(seat)[state]!.seconds!;
  return ALL.map((i) => swarming(swarm, i, from ? swarming(swarm, i, null, from, statesOf(seat)[from]!.seconds!, 0) : null, state, Math.min(seconds, takes), takes));
};
const SEATS = [-1.02, -0.51, 0, 0.51, 1.02];
/** Those who sit there, grown people: their trunks and heads, and their thighs, knees and feet before the seat. */
const BODIES = SEATS.flatMap((x) => [
  new Box3(new Vector3(x - 0.23, 0.45, -0.1), new Vector3(x + 0.23, 1.4, 0.3)),
  new Box3(new Vector3(x - 0.2, 0, 0.15), new Vector3(x + 0.2, 0.62, 0.72)),
]);

/** Points along both sides of a plank and down its middle. */
const alongIt = ({ at, turn, scale }: Placing): Vector3[] =>
  [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].flatMap((y) => [-0.085, 0, 0.085].map((x) => new Vector3(y > 0.4 ? x * 0.1 : x, y, 0).multiply(scale).applyQuaternion(turn).add(at)));

describe("the bench for six", () => {
  it("grows from room for two to room for all", () => {
    const long = (s: string) => box(s, "left", "right").getSize(new Vector3()).x;
    expect(long("rest")).toBeCloseTo(1.5, 1);
    expect(long("long")).toBeCloseTo(2.7, 1);
  });

  it("stands on its feet until it falls to pieces", () => {
    for (const s of Object.keys(statesOf(seat)).filter((x) => x !== "split")) for (const leg of LEGS) expect(Math.abs(box(s, leg).min.y), `${s} ${leg}`).toBeLessThan(0.04);
    expect(box("split", "left", "right", ...LEGS).max.y).toBeLessThan(0.35);
  });

  it("has every plank inside its seat until it breaks open", () => {
    for (const s of ["rest", "struck", "long", "rattles", "shakes", "falls"]) {
      expect(swarm.shownIn).not.toContain(s);
      const whole = box(s === "struck" ? "rest" : s, "left", "right").expandByScalar(0.012);
      expect(planks(s).flatMap(alongIt).filter((q) => !whole.containsPoint(q)), s).toEqual([]);
    }
  });

  it("goes round those who sit on it, and opens and shuts its mouth, without touching them", () => {
    const clear = (at: Placing[], says: string) => {
      const inside = at.flatMap((p, i) => alongIt(p).filter((q) => BODIES.some((b) => b.containsPoint(q))).map((q) => `plank ${i} at ${q.toArray().map((v) => v.toFixed(2)).join(", ")}`));
      expect(inside, says).toEqual([]);
    };
    clear(planks("swarms"), "swarms");
    for (const u of [0.25, 0.5, 0.75, 1]) clear(planks("gapes", u * statesOf(seat).gapes!.seconds!, "swarms"), `gapes ${u}`);
    for (const u of [0.25, 0.5, 0.7, 0.8, 0.9, 1]) clear(planks("shuts", u * statesOf(seat).shuts!.seconds!, "gapes"), `shuts ${u}`);
  });

  it("opens wide enough to show them all, and shut hides all of them from the game's camera", () => {
    const kinds = kindsOf(seat);
    const seen = (state: string, yaw: number) => {
      const root = new Object3D();
      planks(state).forEach((p, i) => {
        const mesh = new Mesh(kinds[i % kinds.length]!.geometry, new MeshBasicMaterial({ side: DoubleSide }));
        mesh.matrixAutoUpdate = false;
        mesh.matrix.compose(p.at, p.turn, p.scale);
        root.add(mesh);
      });
      root.updateMatrixWorld(true);
      // The way to the camera, in the space of a bench turned by `yaw` degrees.
      const way = new Vector3(ISO_OFFSET.x, ISO_OFFSET.y, ISO_OFFSET.z).normalize().applyMatrix4(new Matrix4().makeRotationY((-yaw * Math.PI) / 180));
      let [open, all] = [0, 0];
      for (const b of BODIES)
        for (const u of [0.05, 0.3, 0.5, 0.7, 0.95]) for (const v of [0.08, 0.3, 0.5, 0.7, 0.9, 1]) for (const w of [0, 0.5, 1]) {
          const from = new Vector3(b.min.x + u * (b.max.x - b.min.x), b.min.y + v * (b.max.y - b.min.y), b.min.z + w * (b.max.z - b.min.z));
          all += 1;
          if (new Raycaster(from, way).intersectObject(root).length === 0) open += 1;
        }
      return open / all;
    };
    expect(seen("gapes", 10)).toBeGreaterThan(0.8);
    for (const yaw of [0, 10, 20]) expect(seen("shuts", yaw), `turned by ${yaw}`).toBe(0);
  });

  it("draws all its planks in three kinds at most", () => {
    expect(swarm.count).toBeGreaterThan(50);
    expect(kindsOf(seat).length).toBeLessThanOrEqual(3);
  });
});
