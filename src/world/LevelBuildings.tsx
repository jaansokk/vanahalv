import { useMemo, useRef } from "react";
import type { Group } from "three";
import { quarterOf } from "../lib/level/building";
import type { BuildingDef, Id, LevelModule } from "../lib/level/contract";
import { WALK_INS, type BuildingPart, type WalkIn } from "../lib/walkIn";
import { HeritagePart } from "./HeritageBuildings";
import { useFader } from "./LevelWorld";

// PROPOSAL. The catalogue's buildings a level has put down, drawn part by part where the level's
// shapes stand for them (../lib/level/building.ts). They only show: what blocks, what hides Elli and
// what fades is the shapes'.

/** A part, which fades with the shapes that stand for it. */
function Part({ building, part, hiddenFrom }: { building: WalkIn; part: BuildingPart; hiddenFrom?: readonly Id[] }) {
  const ref = useRef<Group>(null);
  useFader(ref, hiddenFrom);
  return (
    <group ref={ref}>
      <HeritagePart building={building} part={part} />
    </group>
  );
}

function Placed({ module, def, building }: { module: LevelModule; def: BuildingDef; building: WalkIn }) {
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
        <Part key={part.name} building={building} part={part} hiddenFrom={hiddenFrom} />
      ))}
    </group>
  );
}

export function LevelBuildings({ module }: { module: LevelModule }) {
  return (
    <>
      {module.buildings?.map((def) => {
        const building = WALK_INS.find((b) => b.id === def.building);
        return building && <Placed key={def.id} module={module} def={def} building={building} />;
      })}
    </>
  );
}
