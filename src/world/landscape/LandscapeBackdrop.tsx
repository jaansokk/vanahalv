import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Group } from "three";
import { backdropUrl } from "../../lib/assets";
import { plateImage } from "../../lib/backdrops";
import type { LevelModule } from "../../lib/level/contract";
import { opensOnto, platesOf, type Look } from "../../lib/level/landscape/looks";
import type { TimeOfDay } from "../../lib/timeOfDay";
import { Band } from "../Backdrop";

// The painted plates behind a level's side views, each in its variant for the time of day. One gives
// way to the next as Elli walks from one place into another, with the camera through a turn, and to
// none as the camera turns to look down. The bands go with the camera however far she walks, and the
// picture on them moves by a little of the way, as it does behind the game's scenes.

/** How much of the camera's way the picture moves by, as ../Backdrop.tsx's bands do. */
const DRIFT = 0.15;
/** How high the picture's foot is, behind land that rises and where the land falls away before it, so that the far ground in it lies below the eye. */
const FOOT = { "behind-land": -6, open: -14 };

interface Plate {
  id: string;
  url: string;
  painted: boolean;
}

export function LandscapeBackdrop({ module, time, look, settling }: { module: LevelModule; time: TimeOfDay; look: () => Look; settling: boolean }) {
  const ids = useMemo(() => platesOf(module), [module]);
  const group = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const wanted = useMemo(
    () =>
      ids.map((id): Plate => {
        const image = plateImage(id, time);
        return failed.has(image.url) ? { id, url: backdropUrl(id), painted: false } : { id, ...image };
      }),
    [ids, time, failed],
  );
  const [bands, setBands] = useState<readonly Plate[]>(wanted);
  useEffect(() => setBands((b) => [...b, ...wanted.filter((w) => !b.some((x) => x.url === w.url))]), [wanted]);
  // As the time of day moves on, the plate that shows stays until its next variant has loaded.
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const arrived = useRef<string[]>([]);
  const onLoaded = useCallback((url: string) => void arrived.current.push(url), []);
  const onFailed = useCallback((url: string) => setFailed((f) => (f.has(url) ? f : new Set([...f, url]))), []);
  const latest = useRef(wanted);
  latest.current = wanted;
  const onGone = useCallback((url: string) => {
    if (latest.current.some((w) => w.url === url)) return;
    setBands((b) => b.filter((x) => x.url !== url));
    setLoaded((l) => new Set([...l].filter((x) => x !== url)));
  }, []);
  useFrame(() => {
    group.current?.position.set(camera.position.x, 0, camera.position.z);
    if (arrived.current.length > 0) setLoaded(new Set([...loaded, ...arrived.current.splice(0)]));
  });
  return (
    <group ref={group}>
      {bands.map((b) => {
        const now = wanted.find((w) => w.id === b.id);
        const show = now !== undefined && (now.url === b.url || !loaded.has(now.url));
        const low = opensOnto(module, b.id) ? "open" : "behind-land";
        return (
          <Band
            key={b.url}
            url={b.url}
            painted={b.painted}
            height={42}
            bottom={FOOT[low]}
            topFade
            show={show}
            keep={show}
            settling={settling}
            onGone={onGone}
            onFailed={onFailed}
            onLoaded={onLoaded}
            share={() => look().plates[b.id] ?? 0}
            shift={() => camera.position.x * DRIFT}
            low={low}
          />
        );
      })}
    </group>
  );
}
