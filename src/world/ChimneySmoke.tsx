import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { Color, NormalBlending } from "three";
import { smokeStart, type SmokeOutlet } from "../lib/walkIn/smoke";
import { Particles, sceneAir } from "./Fire";

/**
 * Smoke from a building's chimney (../lib/walkIn/smoke.ts): grey against the air round it, dark where
 * it leaves and paler as it spreads, so it suits every time of day. The wind takes it the same way
 * whichever way the building is turned. It fades with the part it rises from. It starts at the outlet
 * and thickens over the first half metre, so an open chimney's black hole shows under it.
 */
export function ChimneySmoke({ outlet }: { outlet: SmokeOutlet }) {
  const colours = useMemo(() => ({ young: new Color(), old: new Color() }), []);
  useFrame(({ scene }) => {
    const air = sceneAir(scene).colour;
    colours.young.copy(air).multiplyScalar(0.22);
    // A little paler than the air makes it, which only shows at night, against the dark ground.
    colours.old.copy(air).multiplyScalar(0.62).addScalar(0.012);
  });
  const covered = outlet.cover !== undefined;
  const across = Math.min(...outlet.size);
  return (
    <group position={[...outlet.at]}>
      <Particles
        count={120}
        life={8}
        rise={5}
        spread={0.45}
        base={0}
        start={(rand) => smokeStart(outlet, rand)}
        size={[covered ? 0.34 : across, 2.1]}
        color0={colours.young}
        color1={colours.old}
        alpha={covered ? 0.3 : 0.34}
        wind={3}
        noise={1}
        air="scene"
        blending={NormalBlending}
        amount={() => 1}
      />
    </group>
  );
}
