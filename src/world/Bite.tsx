import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3, type Group } from "three";
import type { LevelModule } from "../lib/level/contract";
import type { Gesture } from "../lib/level/gesture";
import { BITES, PALM } from "../lib/level/work";
import { findThing } from "../lib/made/catalogue";
import { sized } from "../lib/traversal/body";
import { handNow } from "../lib/workPose";
import { elliBody } from "./glow";
import { HANDS_LATE } from "./inHands";
import { Made } from "./made/Made";

// What Elli has broken off to eat (../lib/level/contract.ts `bite`): in the palm of her right hand from
// there to her mouth, and gone in it. Laid there after everything that moves her.

const [along, across, at] = [new Vector3(), new Vector3(), new Vector3()];

export function Bite({ module, gesture }: { module: LevelModule; gesture: () => Gesture | null }) {
  const bites = [...new Set((module.interactions ?? []).flatMap((i) => i.bite ?? []))];
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = gesture();
    const eats = g?.kind === "work" && g.bite !== undefined && g.t >= BITES[0] && g.t < BITES[1] ? g : null;
    const hand = eats && elliBody.bones && handNow(elliBody.bones);
    for (const c of ref.current?.children ?? []) c.visible = !!hand && c.name === eats.bite;
    if (!hand || !ref.current) return;
    along.set(hand.along.x, hand.along.y, hand.along.z).normalize();
    across.set(hand.across.x, hand.across.y, hand.across.z).normalize();
    at.set(hand.wrist.x, hand.wrist.y, hand.wrist.z).addScaledVector(along, sized(PALM.out) * 1.5).addScaledVector(across.crossVectors(along, across), sized(PALM.side));
    ref.current.position.copy(at);
  }, HANDS_LATE);
  return (
    <group ref={ref}>
      {bites.map((id) => (
        // Its middle in her hand, not its foot.
        <group key={id} name={id} visible={false}>
          <group position={[0, -0.03 * BITTEN, 0]} scale={BITTEN}>
            <Made thing={findThing(id)!} />
          </group>
        </group>
      ))}
    </group>
  );
}
/** A child's mouthful of it. */
const BITTEN = 0.62;
