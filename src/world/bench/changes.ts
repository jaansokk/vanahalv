// The changes the measuring mode tries one at a time, each put back before the next.

import type { RootState } from "@react-three/fiber";
import { EffectPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { MeshBasicMaterial, type Camera, type Light, type Material, type MeshStandardMaterial, type Object3D, type WebGLRenderer } from "three";
import { partOf, type Part } from "../../lib/bench/parts";
import { drawing } from "../drawing";
import { steady } from "../steady";
import { BENCH } from "./mode";
import { bare } from "./watch";

export interface Change {
  id: string;
  label: string;
  set(on: boolean): void;
  /** Whether it found anything to change since it was last set, where it may find nothing. */
  found?(): boolean;
  /** Whether it still held when its times were taken, where play may undo it. */
  held?(): boolean;
}

/** Leaves parts of the picture out, or draws them in one plain colour, until `stop`. */
function pickParts(gl: WebGLRenderer) {
  const out = new Set<Part>();
  const plain = new Set<Part | "all">();
  const parts = new WeakMap<Material, Part>();
  const plainOf = new WeakMap<Material, Material>();
  const seen = { count: 0 };
  const draw = gl.renderBufferDirect;
  const part = (material: Material, object: Object3D) => {
    let p = parts.get(material);
    if (!p) parts.set(material, (p = partOf(material, object)));
    return p;
  };
  const simple = (material: Material) => {
    let m = plainOf.get(material);
    if (!m) {
      const { map, alphaTest, side, transparent, opacity, depthWrite, vertexColors } = material as MeshStandardMaterial;
      plainOf.set(material, (m = new MeshBasicMaterial({ color: 0x556644, map, alphaTest, side, transparent, opacity, depthWrite, vertexColors })));
    }
    return m;
  };
  gl.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    let drawn = material;
    if (out.size > 0 || plain.size > 0) {
      // The shadow map is drawn without a scene and with a material of its own, so the thing's says what it is.
      const shadow = scene === null;
      const own = shadow ? (object as Object3D & { material: Material | Material[] }).material : material;
      const what = part(Array.isArray(own) ? own[0]! : own, object);
      if (out.has(what)) return void seen.count++;
      if (!shadow && (plain.has("all") || plain.has(what)) && (material as MeshStandardMaterial).isMeshStandardMaterial) {
        seen.count++;
        drawn = simple(material);
      }
    }
    draw.call(gl, camera, scene, geometry, drawn, object, group);
  };
  const pick = <T,>(set: Set<T>, what: T) => ({
    set(on: boolean) {
      if (on) seen.count = 0;
      if (on) set.add(what);
      else set.delete(what);
    },
    found: () => seen.count > 0,
  });
  return {
    without: (p: Part) => pick(out, p),
    plainly: (p: Part | "all") => pick(plain, p),
    stop() {
      gl.renderBufferDirect = draw;
    },
  };
}

/** Hides everything on the page but the canvas and what is marked `data-bench`. */
function onlyPicture(canvas: HTMLElement) {
  let hidden: [HTMLElement, string][] = [];
  return (on: boolean) => {
    for (const [el, was] of hidden) el.style.visibility = was;
    hidden = [];
    if (!on) return;
    for (let el: HTMLElement | null = canvas; el && el !== document.body; el = el.parentElement) {
      for (const beside of el.parentElement?.children ?? []) {
        if (beside === el || !(beside instanceof HTMLElement) || beside.hasAttribute("data-bench")) continue;
        hidden.push([beside, beside.style.visibility]);
        beside.style.visibility = "hidden";
      }
    }
  };
}

/** Leaves only the tone mapping of what the composer does after the picture is drawn: no bloom, grading, vignette or grain. */
function onlyTones(state: () => RootState) {
  const { composer } = drawing;
  let mine: EffectPass | null = null;
  return (on: boolean) => {
    if (!composer) return;
    const own = composer.passes.filter((p) => p instanceof EffectPass && p !== mine);
    if (on && !mine) {
      mine = new EffectPass(state().camera, new ToneMappingEffect({ mode: ToneMappingMode.AGX }));
      composer.addPass(mine);
    } else if (!on && mine) {
      composer.removePass(mine);
      mine.dispose();
      mine = null;
    }
    for (const pass of own) pass.enabled = !on;
  };
}

/** The changes that can be tried on what is on show, and what puts the drawing back as the game has it. */
export interface Changes {
  /** Those tried one at a time. */
  changes: Change[];
  /** Turns on just the changes with these ids, and turns off whatever was on before. */
  only(ids: readonly string[]): void;
  stop(): void;
}

export function changesFor(state: () => RootState): Changes {
  const { gl, viewport } = state();
  const composer = drawing.composer;
  const parts = pickParts(gl);
  const ratioNow = viewport.dpr;
  const ratio = (to: number) => (on: boolean) => {
    const { setDpr, size } = state();
    if (BENCH) BENCH.ratio.now = on ? to : null;
    setDpr(on ? to : ratioNow);
    // The composer follows the canvas's size on the page, but not its pixel ratio.
    composer?.setSize(size.width, size.height);
  };
  const samplesNow = composer?.multisampling ?? 0;
  const samples = (on: boolean) => {
    if (composer) composer.multisampling = on ? 0 : samplesNow;
  };
  const lights: Light[] = [];
  state().scene.traverse((o) => void ((o as Light).isLight && o.castShadow && lights.push(o as Light)));
  const shadows = (on: boolean) => {
    for (const l of lights) l.castShadow = !on;
  };
  const zoomNow = (state().camera as Camera & { zoom: number }).zoom;
  const lens = (times: number) => (on: boolean) => {
    const { camera } = state();
    camera.zoom = on ? zoomNow * times : zoomNow;
    camera.updateProjectionMatrix();
  };
  const last = onlyTones(state);
  const straight = (on: boolean) => void (bare.on = on);
  const plain = parts.plainly("all");
  const heldAt = (to: number) => () => state().viewport.dpr === to;
  const ratios: Change[] = [1.5, 1.25, 1].filter((r) => r < ratioNow).map((r) => ({ id: `ratio-${r}`, label: `Pixel ratio ${r}`, set: ratio(r), held: heldAt(r) }));
  const changes: Change[] = [
    ...ratios,
    { id: "edges", label: "No smooth edges", set: samples },
    { id: "calm", label: "Calmer patterns", set: (on) => steady(state().scene, on) },
    { id: "shadows", label: "No shadows", set: shadows, found: () => lights.length > 0 },
    { id: "last", label: "No bloom, grading or grain", set: last },
    { id: "plain-ground", label: "Plain ground", ...parts.plainly("ground") },
    { id: "plain", label: "Plain surfaces everywhere", ...plain },
    { id: "plants", label: "No plants", ...parts.without("plants") },
    { id: "people", label: "No people", ...parts.without("people") },
    { id: "mist", label: "No mist", ...parts.without("mist") },
    { id: "page", label: "No words or buttons", set: onlyPicture(gl.domElement) },
    ...[1.2, 1.3, 1.5].map((z) => ({ id: `lens-${z}`, label: `Lens ${z} times as long`, set: lens(z) })),
    {
      id: "least",
      label: "The least drawing",
      set(on: boolean) {
        for (const set of [samples, shadows, straight, plain.set]) set(on);
        if (ratioNow > 1) ratio(1)(on);
      },
      held: heldAt(Math.min(1, ratioNow)),
    },
  ];
  let now: Change[] = [];
  const only = (ids: readonly string[]) => {
    for (const change of now) change.set(false);
    now = changes.filter((c) => ids.includes(c.id));
    for (const change of now) change.set(true);
  };
  return {
    changes,
    only,
    stop() {
      only([]);
      parts.stop();
    },
  };
}
