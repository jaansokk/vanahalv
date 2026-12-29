// The measuring mode's sums: what a stretch of frames comes to, what a change saves, and the report
// a person reads and copies. Pure, so it can be tested.

/** One frame of play as it ran, in milliseconds. */
export interface Frame {
  /** From the frame before to this one: what the player sees. */
  gap: number;
  /** All the game's own code in it, drawing calls and physics included. */
  code: number;
  /** Handing the picture to the graphics chip. */
  drawing: number;
  physics: number;
  /** How many steps the physics took to catch up with the time gone by. */
  steps: number;
}

/** A stretch of play: the means of its frames, and how long the slowest took. */
export interface Stretch extends Frame {
  frames: number;
  /** One frame in twenty takes at least this long. */
  slow: number;
}

/** The mean without the lowest and the highest tenth, so a hitch doesn't tip it. The screen shows a frame only at its own beat, so the middle one alone would jump between beats. */
export function steadyMean(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const cut = Math.floor(sorted.length / 10);
  const kept = sorted.slice(cut, sorted.length - cut);
  return kept.reduce((a, b) => a + b, 0) / kept.length;
}

/** The middle value, for repeats of one timing. */
export function middle(values: readonly number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? NaN;
}

export function stretchOf(frames: readonly Frame[]): Stretch {
  const mean = (of: (f: Frame) => number) => steadyMean(frames.map(of));
  const gaps = frames.map((f) => f.gap).sort((a, b) => a - b);
  return {
    frames: frames.length,
    gap: mean((f) => f.gap),
    code: mean((f) => f.code),
    drawing: mean((f) => f.drawing),
    physics: mean((f) => f.physics),
    steps: mean((f) => f.steps),
    slow: gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 0.95))] ?? NaN,
  };
}

/** A frame's time in play, and the time of drawing alone, back to back. */
export interface Pair {
  play: number;
  alone: number;
}

/** One change tried: its times, beside the game as it is just before and just after. */
export interface Tried {
  id: string;
  label: string;
  with: Pair;
  before: Pair;
  after: Pair;
  /** Why the times say nothing, as when there is nothing of the kind here. */
  void?: string;
}

/** The share `tried` saves of the time as it is, from both sides of it, so a phone growing warm doesn't count as a loss. */
export function saved(tried: Tried, of: keyof Pair): number {
  const base = (tried.before[of] + tried.after[of]) / 2;
  return 1 - tried.with[of] / base;
}

export interface PlaceResult {
  /** The checkpoint or location measured at. */
  place: string;
  view: string;
  /** The picture's size in pixels, and the pixel ratio it is drawn at. */
  picture: string;
  /** How long after the page's start the level was open, in ms, or null when measured later in play. */
  opened: number | null;
  play: Stretch;
  /** From the last drawing call until the graphics chip is done with the frame, in ms, or null where the browser can't say. */
  finish: number | null;
  /** Whole frames, and drawing alone, run back to back without waiting for the screen. */
  whole: number;
  alone: number;
  tried: Tried[];
}

export interface Device {
  agent: string;
  screen: string;
  scheme: string;
  /** From `codeSpeed`, in ms. */
  code: number;
  when: string;
  /** What was measured: the level, or the regular game. */
  game: string;
  /** The build's own name for its code, which changes with it. */
  build: string;
}

/** How fast the browser runs code, from `codeSpeed`. Safari leaves its fast compilers off on plain http pages, which makes every other figure useless. */
export function codeWord(ms: number): string {
  if (ms < 12) return "fast, as it should be";
  if (ms > 20) return "SLOW: the browser's fast compilers are off, as Safari's are on plain http. Measure over https";
  return "neither fast nor slow, so take the code's times with care";
}

/** A screen shows at most 60 frames a second on most phones. Within this, play keeps up with it. */
const KEEPS_UP = 17.5;
/** The share of a frame from which one part of it explains it. */
const MOST = 0.7;

/** What takes most of a frame here, in a sentence. */
export function verdict(r: Pick<PlaceResult, "play" | "alone">): string {
  const { gap, code } = r.play;
  if (gap <= KEEPS_UP) return "Play keeps up with the screen here, so only the drawing column tells the changes apart.";
  if (code >= gap * MOST) return "Most of a frame is the game's own code.";
  if (r.alone >= gap * MOST) return "Most of a frame is the graphics chip drawing.";
  const missing = gap - Math.max(code, r.alone);
  return `${Math.round(missing)} ms of a frame is neither the game's code nor drawing alone.`;
}

const ms = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "–");
const share = (v: number) => {
  const percent = Math.round(v * 100);
  return Number.isFinite(v) ? `${percent < 0 ? "−" : ""}${Math.abs(percent)}%` : "–";
};

/** The game as it is, over every time it was measured between the changes. */
export function between(tried: readonly Tried[], of: keyof Pair): number {
  return steadyMean(tried.flatMap((t) => [t.before[of], t.after[of]]));
}

/** How far the game as it is wandered between the changes, as a share either way: a saving smaller than this says nothing. */
export function wander(tried: readonly Tried[], of: keyof Pair): number {
  const all = tried.flatMap((t) => [t.before[of], t.after[of]]).filter(Number.isFinite);
  if (all.length === 0) return NaN;
  const [low, high] = [Math.min(...all), Math.max(...all)];
  return (high - low) / (high + low);
}

const LABEL = 30;
const COLUMN = 9;

function placeReport(r: PlaceResult): string {
  const p = r.play;
  const game = Math.max(0, p.code - p.drawing - p.physics);
  const row = (label: string, cells: readonly string[]) => `${label.padEnd(LABEL)}${cells.map((c) => c.padStart(COLUMN)).join("")}`;
  return [
    `== ${r.place} (${r.view}), ${r.picture}${r.opened === null ? "" : `, open after ${(r.opened / 1000).toFixed(1)} s`}`,
    `In play: ${ms(p.gap)} ms a frame, ${ms(1000 / p.gap)} a second. One in twenty takes ${ms(p.slow)} ms or more.`,
    `  The game's code ${ms(p.code)} ms: play ${ms(game)}, physics ${ms(p.physics)} in ${ms(p.steps)} steps, drawing calls ${ms(p.drawing)}.`,
    `  The graphics chip is done ${r.finish === null ? "– (the browser can't say)" : `${ms(r.finish)} ms`} after the last call.`,
    `Back to back: whole frames ${ms(r.whole)} ms, drawing alone ${ms(r.alone)} ms.`,
    verdict(r),
    "",
    row("", ["in play", "saves", "drawing", "saves"]),
    row("As it is, on average", [ms(between(r.tried, "play")), "", ms(between(r.tried, "alone")), ""]),
    ...r.tried.map((t) => (t.void ? `${t.label.padEnd(LABEL)}  ${t.void}` : row(t.label, [ms(t.with.play), share(saved(t, "play")), ms(t.with.alone), share(saved(t, "alone"))]))),
    `Each saving is against play just before and after it. As it is, play wandered by ${share(wander(r.tried, "play"))} and drawing by ${share(wander(r.tried, "alone"))}, either way. Smaller savings say nothing.`,
  ].join("\n");
}

/** The whole report as plain text, laid out for a font whose letters are equally wide. */
export function reportOf(device: Device, results: readonly PlaceResult[]): string {
  return [
    `Vanahalv bench: ${device.game}, build ${device.build}, ${device.when}`,
    `${device.agent}`,
    `Screen ${device.screen}, ${device.scheme}. Code runs in ${ms(device.code)} ms: ${codeWord(device.code)}.`,
    "Times are in ms.",
    ...results.map((r) => `\n${placeReport(r)}`),
  ].join("\n");
}
