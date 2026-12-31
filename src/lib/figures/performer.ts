// What a person is doing from one frame to the next: which table of poses is read (./tables.ts), and
// where in it, so that the feet keep to the ground at any speed, and one movement goes over into the
// next. Nothing is made as it runs. Pure, so it can be tested without a renderer.

import { BONES, boneNumber } from "./frame";
import type { HatFill, Tool } from "./held";
import type { Move } from "./moves";
import { GATHERED, HELD, LOAD, POSE, between, sample, type Tables } from "./tables";

/** What a person is asked to do now. */
export interface Asked {
  does: string;
  /** How fast they go, in metres a second. */
  speed: number;
  /** They only walk, however fast they go: quicker steps, never a run. */
  walks?: boolean;
  leaps?: number;
  /** They have their hat in their hands: the movement they stand and go about with it by, and what it is full of, unless that is what this one carries by itself. */
  hat?: { by: string; full?: HatFill };
  /** They have something else in both hands (../level/bearing.ts): the movement they stand, go about and sit with it by. */
  bears?: { by: string };
  /** Held at one moment of the movement, from 0 to 1. */
  at?: number;
}

/** Below this speed a person stands, in metres a second. */
const STILL = 0.12;
/** How long one movement takes to go over into the next, in seconds, unless it says otherwise. */
const ENTER = 0.35;

/** The bones that carry something, which stay as they are while the legs walk: those of both arms, or of the left one alone. */
const ARMS = BONES.map((name) => /^(clavicle|upperarm|lowerarm|hand|fingers|tips|thumb)_/.test(name));
const LEFT_ARM = BONES.map((name, i) => ARMS[i]! && name.endsWith("_l"));

const ease = (u: number) => u * u * (3 - 2 * u);

export class Performer {
  /** The pose now, `POSE` numbers. */
  readonly pose = new Float32Array(POSE);
  /** What the person does now, and how long they have. */
  doing = "";
  seconds = 0;
  /** What is in their hands: the tool of what they do, their own stick, or nothing. */
  holds: Tool | "stick" | null = null;
  /** What the hat in their hands is full of, or null without one. */
  full: HatFill | null = null;
  /** The tool stands or lies as the pose says, not where both hands have it. */
  planted = false;
  /** The tool is carried, by both arms alone, so both hands have it. */
  carried = false;
  /** Their hands are at what they bear, and at nothing else. */
  bears = false;
  /** How far what they bear is tipped over ahead of them, in radians (./posture.ts `tips`). */
  get tips(): number {
    return this.pose[HELD + 3]!;
  }
  /** How far the seat of a movement that has one is under them, from 0 to 1, and how high it is. */
  seated = 0;
  seat = 0;
  private readonly from = new Float32Array(POSE);
  private readonly next = new Float32Array(POSE);
  private readonly other = new Float32Array(POSE);
  /** How far they are through a round of walking, how much of it is running, and whether they run. */
  private round = 0;
  private running = 0;
  private runs = false;
  private entering = 1;
  /** How far they sat already, on a seat as high, as they began what they do now. */
  private sat = 0;
  private enter = ENTER;
  /** How low their feet were as they began what they do now. */
  private low = 0;
  private stood = 0;

  /** The pose they come to, while what they take up still lies where that has it, or null. */
  waits: Float32Array | null = null;

  /** Their stick is out of their hand, as leant on a wall. */
  private free = false;

  constructor(
    private tables: Tables,
    private readonly moves: Readonly<Record<string, Move>>,
  ) {}

  /** Goes over to other `tables` of the same person: those without their stick, once they have put it down, or those with it. */
  takes(tables: Tables, free: boolean): void {
    if (tables === this.tables) return;
    this.tables = tables;
    this.free = free;
    // The same movement, but with other arms: it goes over into it as into another.
    if (this.doing !== "") this.doing = " ";
  }

  /** Begins afresh, as somebody nobody has seen yet: what they do next they are at from the first, and don't go over into. */
  unseen(): void {
    this.doing = "";
    this.sat = 0;
  }

  step(dt: number, asked: Asked): void {
    const { tables } = this;
    const goes = asked.speed > STILL;
    const bears = asked.bears?.by;
    const wants = bears !== undefined ? this.withFull(asked.does, bears, goes) : asked.hat ? this.withFull(asked.does, asked.hat.by, goes, true) : asked.does;
    const known = wants in this.moves || wants === "walk" || wants === "run" ? wants : "stand";
    // Something done on the go, or that they go with in a way of its own.
    const load = this.moves[wants];
    const gait = load?.goes && (goes || load.goes.always) ? tables.going(wants) : null;
    const does = gait && !load!.goes!.always ? `${known} going` : gait ? known : goes ? "walk" : known;
    // What is carried on the way changes only the arms, so taking it up or putting it down is a change too.
    // Seated, they have it before them too.
    const seated = bears !== undefined && !goes && load?.seat !== undefined;
    const carries = seated ? bears : goes && !gait && load?.arms ? wants : null;
    this.bears = seated || (bears !== undefined && wants === bears);
    const doing = carries ? `${does} with ${carries}` : does;
    this.stood += dt;
    const began = doing !== this.doing;
    if (began) {
      this.from.set(this.pose);
      this.entering = this.doing === "" ? 1 : 0;
      this.enter = Math.max(this.moves[does]?.enter ?? ENTER, this.moves[this.doing]?.leave ?? 0);
      this.doing = doing;
      this.seconds = 0;
    } else this.seconds += dt;
    this.entering = Math.min(1, this.entering + dt / this.enter);
    const move = gait ? load : this.moves[does];
    if (began) {
      this.sat = move?.seat === this.seat ? this.seated : 0;
      // Who sits already has no need to sit down.
      if (this.sat === 1 && !move!.loops && !move!.seated) this.seconds = move!.seconds;
    }
    let stick = tables.stick;

    if (gait) {
      this.round = (this.round + (dt * (goes ? asked.speed : gait.stride / gait.table.seconds)) / gait.stride) % 1;
      sample(gait.table, asked.at ?? this.round, this.next);
      stick = false;
    } else if (does === "walk" || does === "run") this.go(dt, goes ? asked.speed : null, does, asked.walks === true, asked.at);
    else {
      const table = tables.get(does)!;
      const t = (does === "stand" ? this.stood : this.seconds) / table.seconds;
      sample(table, asked.at ?? (table.loops ? t % 1 : Math.min(1, t)), this.next);
      stick = table.stick;
    }
    // What is carried stays before them as they go.
    if (carries) {
      const table = tables.get(carries)!;
      sample(table, goes && load?.inStep ? this.round : (this.stood / table.seconds) % 1, this.other);
      const arms = this.moves[carries]?.arms === "left" ? LEFT_ARM : ARMS;
      for (let i = 0; i < BONES.length; i++) if (arms[i]) for (let k = i * 4; k < i * 4 + 4; k++) this.next[k] = this.other[k]!;
      this.next[HELD + 3] = this.other[HELD + 3]!;
      for (let k = GATHERED; k <= LOAD; k++) this.next[k] = this.other[k]!;
      stick = table.stick;
    }
    const leaps = asked.leaps ?? 0;
    if (leaps > 0.001) {
      sample(tables.get("leap")!, 0, this.other);
      between(this.next, 0, this.other, 0, Math.min(1, leaps), this.next);
    }
    // A movement that leans on it or lays it down is done as it is, with nothing in the hand.
    if (this.free) stick = false;
    // A stick taken up again is where it belongs at once.
    if (stick && this.holds !== "stick") for (let k = HELD; k < POSE; k++) this.from[k] = this.next[k]!;
    const uses = carries ? load : move;
    const tool = uses?.takes && (asked.at ?? this.seconds / uses.seconds) < uses.takes ? undefined : uses?.tool;
    this.holds = tool ?? (stick ? "stick" : null);
    this.full = tool === "hat" ? (asked.hat?.full ?? (asked.hat ? this.moves[asked.hat.by] : carries ? load : move)?.full ?? null) : null;
    this.planted = stick && !!tool;
    this.carried = !!tool && load?.arms === true;
    const u = asked.at === undefined ? ease(this.entering) : 1;
    this.waits = u < 1 && uses?.waits ? this.next : null;
    if (u < 1) {
      between(this.from, 0, this.next, 0, u, this.pose);
      // Between a pose on straight legs and one on a knee they would go through the ground.
      if (began) this.low = tables.lowest(this.from);
      const sinks = this.low + (tables.lowest(this.next) - this.low) * u - tables.lowest(this.pose);
      if (sinks > 0) tables.lift(this.pose, sinks);
    } else this.pose.set(this.next);

    // The seat comes under them in the second half of sitting down, once the hips are over it. What goes round on a seat, or begins on it, is done sitting from the first.
    if (move?.seat) this.seat = move.seat;
    const sits = move?.loops || move?.seated ? (asked.at === undefined ? Math.max(this.sat, this.entering) : 1) : (asked.at ?? this.seconds / (move?.seconds ?? 1)) * 2 - 1;
    const down = move?.seat && !gait ? Math.min(1, Math.max(0, sits)) : 0;
    this.seated = move?.seat ? down : Math.max(0, this.seated - dt / ENTER);
  }

  /** What they do with their hat, or something else, in their hands: that movement, as they can do it with a hat, and `by` when they stand, or go and it is none to go with. */
  private withFull(does: string, by: string, goes: boolean, hat = false): string {
    const move = this.moves[does];
    if (!move) return does === "walk" || does === "run" ? does : by;
    return goes && !move.arms && !move.goes ? by : hat ? (move.laden ?? does) : does;
  }

  /** A walk or a run at a speed, or in place at its own when there is none. Both are in step, so one goes over into the other. */
  private go(dt: number, speed: number | null, does: string, walks: boolean, at?: number): void {
    const { stride } = this.tables;
    const [walk, run] = [this.tables.get("walk")!, this.tables.get("run")!];
    const own = { walk: stride.walk / walk.seconds, run: stride.run / run.seconds };
    // A little past the middle to start running and a little before it to stop, so nobody dithers.
    const middle = Math.sqrt(own.walk * own.run);
    if (speed === null) this.runs = does === "run";
    else this.runs = !walks && speed > middle * (this.runs ? 0.92 : 1.08);
    const to = this.runs ? 1 : 0;
    this.running += Math.max(-dt / 0.3, Math.min(dt / 0.3, to - this.running));
    if (this.seconds === 0 || at !== undefined) this.running = to;
    const w = this.running;
    const goes = speed ?? (this.runs ? own.run : own.walk);
    this.round = (this.round + (dt * goes) / (stride.walk + (stride.run - stride.walk) * w)) % 1;
    const t = at ?? this.round;
    if (w < 1) sample(walk, t, this.next);
    if (w > 0) sample(run, t, w < 1 ? this.other : this.next);
    if (w > 0 && w < 1) between(this.next, 0, this.other, 0, ease(w), this.next);
  }
}

/** The number of a bone's first number in a pose. */
export const poseAt = (bone: string): number => boneNumber(bone) * 4;
