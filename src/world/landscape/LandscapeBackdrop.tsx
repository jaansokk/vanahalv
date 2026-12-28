import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Group } from "three";
import { backdropUrl } from "../../lib/assets";
import { plateImage } from "../../lib/backdrops";
import type { LevelModule } from "../../lib/level/contract";
import type { Shares } from "../../lib/level/daylight";
import { opensOnto, platesOf, type Look } from "../../lib/level/landscape/looks";
import type { TimeOfDay } from "../../lib/timeOfDay";
import { Band } from "../Backdrop";

// The painted plates behind a level's side views, each in its variant for the time of day, and in two
// while one time of day turns into another. One plate gives way to the next as Elli walks from one place into another, with the camera through a turn, and to
// none as the camera turns to look down. The bands go with the camera however far she walks, and the
// picture on them moves by a little of the way, as it does behind the game's scenes.

/** How much of the camera's way the picture moves by, as ../Backdrop.tsx's bands do. */
const DRIFT = 0.15;
/** How high the picture's foot is, behind land that rises and where the land falls away before it, so that the far ground in it lies below the eye. */
const FOOT = { "behind-land": -6, open: -14 };

/** How long a picture takes to come in once its image has loaded, in seconds, where it loads only when its time of day has begun. */
const COMES_IN = 2;

interface Plate {
  id: string;
  url: string;
  painted: boolean;
  /** The times of day it is the plate's picture for. */
  times: readonly TimeOfDay[];
}

/** The plate `id`'s pictures at `times`, each once. */
function picturesOf(id: string, times: readonly TimeOfDay[], failed: ReadonlySet<string>): Plate[] {
  const pictures: Plate[] = [];
  for (const time of times) {
    const image = plateImage(id, time);
    const { url, painted } = failed.has(image.url) ? { url: backdropUrl(id), painted: false } : image;
    const same = pictures.findIndex((p) => p.url === url);
    if (same < 0) pictures.push({ id, url, painted, times: [time] });
    else pictures[same] = { ...pictures[same]!, times: [...pictures[same]!.times, time] };
  }
  return pictures;
}

/** `times` are the times of day there is any light of now, and `day` how much of each: as one turns into the next, the plate's picture of one gives way to that of the other. */
export function LandscapeBackdrop({ module, times, day, look, settling }: { module: LevelModule; times: readonly TimeOfDay[]; day: () => Shares; look: () => Look; settling: boolean }) {
  const ids = useMemo(() => platesOf(module), [module]);
  const group = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const wanted = useMemo(() => ids.flatMap((id) => picturesOf(id, times, failed)), [ids, times, failed]);
  const [bands, setBands] = useState<readonly Plate[]>(wanted);
  // Those that are up already first, so that what comes in comes in over them.
  useEffect(() => setBands((b) => [...b, ...wanted.filter((w) => !b.some((x) => x.url === w.url && x.id === w.id))]), [wanted]);
  // How far each picture has come in since its image loaded: until then the others stand in for it.
  const here = useRef(new Map<string, number>());
  const onLoaded = useCallback((url: string) => void (here.current.has(url) || here.current.set(url, 0)), []);
  const onFailed = useCallback((url: string) => setFailed((f) => (f.has(url) ? f : new Set([...f, url]))), []);
  const latest = useRef(wanted);
  latest.current = wanted;
  const onGone = useCallback((url: string) => {
    if (latest.current.some((w) => w.url === url)) return;
    here.current.delete(url);
    setBands((b) => b.filter((x) => x.url !== url));
  }, []);
  // Each picture's part of its plate now, and that of those over it.
  const parts = useRef(new Map<string, readonly [own: number, over: number]>());
  useFrame((_, dt) => {
    group.current?.position.set(camera.position.x, 0, camera.position.z);
    for (const [url, share] of here.current) here.current.set(url, settling ? 1 : Math.min(1, share + dt / COMES_IN));
    const shares = day();
    for (const id of ids) {
      const up = bands.filter((b) => b.id === id);
      const wants = up.map((b) => wanted.find((w) => w.url === b.url && w.id === id));
      // One whose time of day has gone by stays until a picture of the time it is now has come in.
      const come = Math.max(0, ...up.map((b, i) => (wants[i] ? (here.current.get(b.url) ?? 0) : 0)));
      const own = up.map((b, i) => {
        const at = here.current.get(b.url) ?? 0;
        return wants[i] ? at * wants[i].times.reduce((sum, t) => sum + (shares[t] ?? 0), 0) : Math.min(at, 1 - come);
      });
      const all = own.reduce((a, b) => a + b, 0);
      let over = 0;
      for (let i = up.length - 1; i >= 0; i--) {
        const part = all > 0 ? own[i]! / all : 0;
        parts.current.set(up[i]!.url, [part, over]);
        over += part;
        if (!wants[i] && come >= 1) onGone(up[i]!.url);
      }
    }
  });
  return (
    <group ref={group}>
      {bands.map((b, i) => {
        const low = opensOnto(module, b.id) ? "open" : "behind-land";
        return (
          <Band
            key={b.url}
            url={b.url}
            painted={b.painted}
            height={42}
            bottom={FOOT[low]}
            topFade
            show
            keep
            settling={settling}
            onGone={onGone}
            onFailed={onFailed}
            onLoaded={onLoaded}
            share={() => look().plates[b.id] ?? 0}
            part={() => parts.current.get(b.url) ?? NOTHING}
            order={i - bands.length}
            shift={() => camera.position.x * DRIFT}
            low={low}
          />
        );
      })}
    </group>
  );
}

const NOTHING = [0, 0] as const;
