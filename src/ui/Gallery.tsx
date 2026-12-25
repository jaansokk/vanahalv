import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PerspectiveCamera } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { backdropUrl } from "../lib/assets";
import { SETTINGS } from "../lib/backdrops";
import { shortName } from "../lib/clips";
import {
  ALL,
  CATEGORIES,
  CATEGORY_LABELS,
  COLLECTION_LABELS,
  GALLERY,
  filterGallery,
  findEntry,
  fitDistance,
  framing,
  isCategory,
  isSetting,
  mutes,
  sceneSizes,
  sizeLabel,
  type Collection,
  type Credit,
  type GalleryEntry,
  type GalleryFilter,
  type Vec3,
} from "../lib/gallery";
import { GalleryPane, type Framed } from "../world/GalleryPane";

// Developer mode's asset gallery: every model of the asset library, the heritage assets and every
// backdrop, filtered by category and setting. A model shows twice, side by side, on one orbit
// camera: in its own materials, and as the game shows it. GalleryShell loads it only with ?dev,
// when it opens.

const FOV = 35;
const COLLECTIONS: Collection[] = ["library", "heritage", "backdrops"];

interface GalleryProps {
  /** The asset it opens on, or null for the first. */
  asset: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** The width of one pane over its height: each takes half the width. */
function paneAspect(el: HTMLElement | null): number {
  return el && el.clientHeight > 0 ? el.clientWidth / 2 / el.clientHeight : 1;
}

/** The two panes of a model, on one orbit camera, framed to the model once it stands and to each clip it plays. */
function ModelView({ entry, clip, onFramed }: { entry: GalleryEntry; clip: string | null; onFramed: (framed: Framed) => void }) {
  const panes = useRef<HTMLDivElement>(null);
  const rig = useMemo(() => new PerspectiveCamera(FOV, 1, 0.01, 1000), []);
  const controls = useRef<OrbitControls | null>(null);
  // Where the orbit camera looks, and from how far, once a model stands. The controls take it up
  // whichever comes first, the model or the controls.
  const aim = useRef<{ target: Vec3; distance: number } | null>(null);
  // The bounds the camera was last fitted to, and the panes' shape then, so a resize can fit them again.
  const fit = useRef<{ min: Vec3; max: Vec3; aspect: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [stood, setStood] = useState<string | null>(null);
  const framedId = useRef<string | null>(null);

  const aimControls = useCallback((c: OrbitControls) => {
    const a = aim.current;
    if (!a) return;
    c.target.set(a.target.x, a.target.y, a.target.z);
    c.minDistance = a.distance * 0.15;
    c.maxDistance = a.distance * 8;
    c.update();
  }, []);

  useEffect(() => {
    if (!panes.current) return;
    const c = new OrbitControls(rig, panes.current);
    controls.current = c;
    aimControls(c);
    return () => {
      c.dispose();
      controls.current = null;
    };
  }, [rig, aimControls]);

  const frame = useCallback(
    (f: Framed) => {
      if (f.id !== entry.id) return;
      const aspect = paneAspect(panes.current);
      const { position, target, near, far } = framing(f.box.min, f.box.max, FOV, aspect);
      fit.current = { min: f.box.min.clone(), max: f.box.max.clone(), aspect };
      const distance = Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z);
      const [a, c] = [aim.current, controls.current];
      // A clip of the model that already stands is looked at from where the user looks, as near against the fit as they zoomed.
      if (framedId.current === f.id && a && c) rig.position.sub(c.target).multiplyScalar(distance / a.distance).add(target);
      else rig.position.set(position.x, position.y, position.z);
      framedId.current = f.id;
      rig.near = near;
      rig.far = far;
      rig.updateProjectionMatrix();
      rig.lookAt(target.x, target.y, target.z);
      aim.current = { target, distance };
      if (controls.current) aimControls(controls.current);
      setStood(f.id);
      onFramed(f);
    },
    [entry.id, rig, onFramed, aimControls],
  );

  // When the window changes shape, the camera fits the model again, looking from where it did,
  // as far in or out against the fit as the user zoomed.
  useEffect(() => {
    const el = panes.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const f = fit.current;
      const a = aim.current;
      const c = controls.current;
      if (!f || !a || !c) return;
      const aspect = paneAspect(el);
      if (Math.abs(aspect - f.aspect) < 0.01) return;
      const distance = fitDistance(f.min, f.max, FOV, aspect);
      rig.position.sub(c.target).multiplyScalar(distance / a.distance).add(c.target);
      rig.near = distance / 100;
      rig.far = distance * 100;
      rig.updateProjectionMatrix();
      fit.current = { ...f, aspect };
      aim.current = { target: a.target, distance };
      c.minDistance = distance * 0.15;
      c.maxDistance = distance * 8;
      c.update();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [rig]);

  const onError = useCallback((id: string, error: unknown) => {
    console.error(`The gallery could not show ${id}`, error);
    setFailed(id);
  }, []);

  return (
    <div className="gallery-panes" ref={panes}>
      {failed === entry.id ? (
        <p className="gallery-note">This model could not be loaded. The console says why.</p>
      ) : (
        stood !== entry.id && <p className="gallery-note">Loading…</p>
      )}
      <figure className="gallery-pane">
        <GalleryPane entry={entry} look="own" rig={rig} clip={clip} onFramed={frame} onError={onError} />
        <figcaption>Its own materials</figcaption>
      </figure>
      <figure className="gallery-pane">
        <GalleryPane entry={entry} look="game" rig={rig} clip={clip} onError={onError} />
        <figcaption>{mutes(entry) ? "Muted, in the scene's light and fog" : "In the scene's light and fog"}</figcaption>
      </figure>
    </div>
  );
}

function Source({ of: { title, creator, url } }: { of: Credit }) {
  return (
    <>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          {title}
        </a>
      ) : (
        title
      )}
      {creator && <>, by {creator}</>}
    </>
  );
}

function Info({ entry, framed, clip, onClip }: { entry: GalleryEntry; framed: Framed | null; clip: string | null; onClip: (clip: string | null) => void }) {
  const stands = framed?.id === entry.id ? framed : null;
  return (
    <section className="gallery-info" aria-label="About this asset">
      <h2>
        {entry.name} <code>{entry.id}</code>
      </h2>
      <p>
        {CATEGORY_LABELS[entry.category]} · {entry.settings.length ? entry.settings.join(", ") : "no setting"}
        {entry.kinds.length > 0 && <> · {entry.kinds.join(", ")}</>}
        {entry.collection !== "backdrops" && <> · {stands ? sizeLabel(stands.rest.min, stands.rest.max) : "loading…"}</>}
      </p>
      {sceneSizes(entry).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {stands && stands.clips.length > 0 && (
        <p className="gallery-clips">
          Clips:{" "}
          {stands.clips.map((c) => (
            <button key={c} aria-pressed={c === clip} onClick={() => onClip(c === clip ? null : c)}>
              {shortName(c)}
            </button>
          ))}
        </p>
      )}
      <p>
        Licence:{" "}
        {entry.licence ? (
          entry.licence.url ? (
            <a href={entry.licence.url} target="_blank" rel="noreferrer">
              {entry.licence.name}
            </a>
          ) : (
            entry.licence.name
          )
        ) : (
          "not stated in its credits"
        )}
      </p>
      {entry.sources.map((s) => (
        <p key={s.title}>
          Source: <Source of={s} />
        </p>
      ))}
      {entry.sources.length === 0 && <p>Source: still to be confirmed</p>}
      {entry.changes && <p>{entry.changes}</p>}
      {entry.follows.length > 0 && (
        <details key={entry.id}>
          <summary>Photos and videos it follows: {entry.follows.length}</summary>
          <ul>
            {entry.follows.map((s) => (
              <li key={s.title}>
                <Source of={s} />
              </li>
            ))}
          </ul>
        </details>
      )}
      {entry.status && <p className="gallery-status">{entry.status}</p>}
    </section>
  );
}

export default function Gallery({ asset, onSelect, onClose }: GalleryProps) {
  const [filter, setFilter] = useState<GalleryFilter>(ALL);
  const [selected, setSelected] = useState<GalleryEntry>(() => findEntry(asset) ?? GALLERY[0]!);
  const [framed, setFramed] = useState<Framed | null>(null);
  /** The clip picked for the model shown, or null while it idles. */
  const [clip, setClip] = useState<string | null>(null);
  const shown = useMemo(() => filterGallery(GALLERY, filter), [filter]);
  const close = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLElement>(null);

  // Keeps the asset shown in view in the list, as when the gallery opens on one far down it.
  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selected, shown]);

  // Esc is the shell's, which closes the gallery while it loads too.
  useEffect(() => {
    close.current?.focus();
  }, []);

  const select = (e: GalleryEntry) => {
    setSelected(e);
    setClip(null);
    onSelect(e.id);
  };

  return (
    <div className="gallery" role="dialog" aria-modal="true" aria-label="Asset gallery">
      <header className="gallery-top">
        <h1>Asset gallery</h1>
        <span className="gallery-count">
          {shown.length} of {GALLERY.length}
        </span>
        <label className="picker">
          <span>Category</span>
          <select value={filter.category} onChange={(e) => setFilter((f) => ({ ...f, category: isCategory(e.target.value) ? e.target.value : "all" }))}>
            <option value="all">All</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="picker">
          <span>Setting</span>
          <select value={filter.setting} onChange={(e) => setFilter((f) => ({ ...f, setting: isSetting(e.target.value) ? e.target.value : "all" }))}>
            <option value="all">All</option>
            {SETTINGS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button ref={close} className="gallery-close" onClick={onClose}>
          Close <kbd>Esc</kbd>
        </button>
      </header>
      <nav className="gallery-list" aria-label="Assets" ref={list}>
        {COLLECTIONS.map((col) => {
          const items = shown.filter((e) => e.collection === col);
          if (!items.length) return null;
          return (
            <section key={col}>
              <h2>
                {COLLECTION_LABELS[col]} · {items.length}
              </h2>
              <ul>
                {items.map((e) => (
                  <li key={e.id}>
                    <button aria-current={e.id === selected.id} onClick={() => select(e)}>
                      {e.name}
                      <span>{e.id}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {shown.length === 0 && <p className="gallery-none">Nothing in this category belongs to this setting.</p>}
      </nav>
      <main className="gallery-stage">
        {selected.collection === "backdrops" ? (
          <figure className="gallery-plate">
            <img src={backdropUrl(selected.path!)} alt={selected.name} />
            <figcaption>As painted. The game tints the plate towards its light and hazes it into the fog.</figcaption>
          </figure>
        ) : (
          <ModelView entry={selected} clip={clip} onFramed={setFramed} />
        )}
        <Info entry={selected} framed={framed} clip={clip} onClip={setClip} />
      </main>
    </div>
  );
}
