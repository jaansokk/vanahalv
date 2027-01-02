import { memo, useMemo, useRef } from "react";
import type { Group } from "three";
import { quarterOf, snowIn } from "../lib/level/building";
import type { BuildingDef, Id, LevelModule, WorldState } from "../lib/level/contract";
import { wallsKey } from "../lib/level/fading";
import { WALK_INS, type BuildingPart, type Covering, type RoofSnow, type WalkIn } from "../lib/walkIn";
import { HeritagePart } from "./HeritageBuildings";
import { useFader } from "./LevelWorld";

// The catalogue's buildings a level has put down, drawn part by part where the level's
// shapes stand for them (../lib/level/building.ts). They only show: what blocks, what hides Elli and
// what fades is the shapes'.

/** A part, which fades with the shapes that stand for it. */
function Part({ building, part, covering, snows, lying, hiddenFrom }: { building: WalkIn; part: BuildingPart; covering?: Covering; snows: readonly RoofSnow[]; lying?: RoofSnow; hiddenFrom?: readonly Id[] }) {
  const ref = useRef<Group>(null);
  useFader(ref, wallsKey(hiddenFrom));
  return (
    <group ref={ref}>
      <HeritagePart building={building} part={part} covering={covering} snows={snows} lying={lying} />
    </group>
  );
}

const Placed = memo(function Placed({ module, def, building, lying }: { module: LevelModule; def: BuildingDef; building: WalkIn; lying?: RoofSnow }) {
  const snows = useMemo(() => (def.snow ? [def.snow, ...Object.values(def.snow.states ?? {})] : []), [def]);
  const parts = useMemo(
    () =>
      building.parts.flatMap((part) => {
        const shape = module.shapes?.find((s) => s.of?.building === def.id && s.of.part === part.name);
        return shape ? [{ part, hiddenFrom: shape.hiddenFrom }] : [];
      }),
    [module, def, building],
  );
  return (
    <group position={[def.at.x, def.at.y ?? 0, def.at.z]} rotation={[0, (quarterOf(building.front, def.yaw) * Math.PI) / 2, 0]}>
      {parts.map(({ part, hiddenFrom }) => (
        <Part key={part.name} building={building} part={part} covering={def.covering} snows={snows} lying={lying} hiddenFrom={hiddenFrom} />
      ))}
    </group>
  );
});

export function LevelBuildings({ module, world }: { module: LevelModule; world: WorldState }) {
  return (
    <>
      {module.buildings?.map((def) => {
        const building = WALK_INS.find((b) => b.id === def.building);
        return building && <Placed key={def.id} module={module} def={def} building={building} lying={def.snow && snowIn(def.snow, world)} />;
      })}
    </>
  );
}
