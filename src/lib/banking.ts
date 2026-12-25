// How a bird leans as it turns on the wing, laid over its clip after the mixer has run. Its whole body
// leans about its middle, and it holds its head nearly level and looks where it is going, as birds do.
// How far it leans is ./turning.ts's (`bankOf`). Pure three.js, so it can be tested without a renderer.

import { Vector3, type Object3D } from "three";
import { swivel, type Carrier } from "./footing";
import { leanBone } from "./pose";

/** What it leans about: the first of these it has. */
const MIDDLE = ["Chest", "Body"];
/** What holds its head level and looks, with how much of it each takes. */
const NECK: readonly (readonly [name: string, share: number])[] = [["Neck", 0.4], ["Head", 0.6]];
/** How much of its lean its head takes back, and how far it looks to a side, in degrees. */
const LEVEL = 0.75;
const LOOKS = 40;
/** How soon the lean follows one that changes at once, as where it stops, in seconds. */
const EASED = 0.08;

const DEG = Math.PI / 180;
const FORWARD = new Vector3(0, 0, 1);
const at = new Vector3();
const forward = new Vector3();

/** The lean of `model`, which faces +z in its parent and stands where it is now, or null where it has no middle this knows. */
export function bankingOf(model: Object3D): Carrier | null {
  const middle = MIDDLE.map((n) => model.getObjectByName(n)).find((o) => o !== undefined);
  if (!middle) return null;
  const neck = NECK.flatMap(([n, share]) => {
    const o = model.getObjectByName(n);
    return o ? [{ o, share, turn: o.quaternion.clone() }] : [];
  });
  const stands = model.position.clone();
  let lean = 0;
  return {
    carry(mixer, dt, how) {
      // Off with what was laid on last: the mixer leaves alone a bone its clip holds still.
      for (const n of neck) n.o.quaternion.copy(n.turn);
      mixer.update(dt);
      for (const n of neck) n.turn.copy(n.o.quaternion);
      model.position.copy(stands);
      model.rotation.z = 0;
      lean += (how.bank - lean) * (1 - Math.exp(-dt / EASED));
      model.updateWorldMatrix(true, true);
      if (Math.abs(lean) > 0.01) {
        // Its left is +x, and goes down as it turns left. Its middle stays where it is.
        const roll = -lean * DEG;
        middle.getWorldPosition(at);
        if (model.parent) model.parent.worldToLocal(at);
        const [x, y] = [at.x - stands.x, at.y - stands.y];
        model.rotation.z = roll;
        model.position.x += x - (x * Math.cos(roll) - y * Math.sin(roll));
        model.position.y += y - (x * Math.sin(roll) + y * Math.cos(roll));
        model.updateWorldMatrix(true, true);
      }
      const looks = Math.min(LOOKS, Math.max(-LOOKS, how.look));
      if (Math.abs(lean) <= 0.01 && Math.abs(looks) <= 0.01) return;
      forward.copy(FORWARD).transformDirection(model.matrixWorld);
      for (const { o, share } of neck) {
        leanBone(o, forward, lean * DEG * LEVEL * share);
        swivel(o, looks * share);
        o.updateWorldMatrix(false, true);
      }
    },
  };
}
