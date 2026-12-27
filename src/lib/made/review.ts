// What the page's address asks of the review page (../../MadeApp.tsx): which made assets, seen from
// where, in which light and doing what. Pure, so it can be tested.

import { isTimeOfDay, type TimeOfDay } from "../timeOfDay";
import { PEOPLE, THINGS, findPerson, findThing } from "./catalogue";

/** Where a pane looks from. `iso` and `lane` stand where a level's cameras do, at their own distance. */
export const VIEWS = ["three", "front", "back", "left", "right", "top", "iso", "lane"] as const;
export type ReviewView = (typeof VIEWS)[number];

export interface Review {
  ids: string[];
  /** `own` in a plain light, or `game` as a level shows it. */
  look: "own" | "game";
  time: TimeOfDay;
  views: ReviewView[];
  /** The states or movements to show, each in panes of its own. Null for the asset's first. */
  shows: (string | null)[];
  /** How many moments of a movement stand in a row, or 0 for it playing. */
  frames: number;
  /** One moment to hold a movement at, from 0 to 1. */
  at: number | null;
  /** How far everything is turned, in degrees: at 90 it faces along the row, so a movement's moments are seen from its side. */
  turn: number;
  /** Elli beside it, for scale, or holding it. */
  elli: "beside" | "holds" | null;
  /** How much closer than a view that fits it all. */
  zoom: number;
  /** A point to look at instead of the middle, in metres. */
  look_at: [number, number, number] | null;
}

const list = (v: string | null) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const number = (v: string | null, otherwise: number) => (v !== null && Number.isFinite(Number(v)) && v !== "" ? Number(v) : otherwise);

export function readReview(search: string): Review {
  const p = new URLSearchParams(search);
  const asked = list(p.get("made"));
  const every = [...PEOPLE, ...THINGS].map((a) => a.id);
  const ids = asked.includes("all") ? every : asked.filter((id) => findThing(id) || findPerson(id));
  const views = list(p.get("views")).filter((v): v is ReviewView => (VIEWS as readonly string[]).includes(v));
  const shows = list(p.get("show"));
  const time = p.get("time");
  const elli = p.get("elli");
  const target = list(p.get("target")).map(Number);
  const at = p.get("at");
  return {
    ids,
    look: p.get("look") === "game" ? "game" : "own",
    time: isTimeOfDay(time) ? time : "daytime",
    views: views.length ? views : ["three"],
    shows: shows.length ? shows : [null],
    frames: Math.max(0, Math.min(12, Math.round(number(p.get("frames"), 0)))),
    at: at === null ? null : Math.min(1, Math.max(0, number(at, 0))),
    turn: number(p.get("turn"), 0),
    elli: elli === "holds" ? "holds" : p.has("elli") ? "beside" : null,
    zoom: Math.max(0.1, number(p.get("zoom"), 1)),
    look_at: target.length === 3 && target.every(Number.isFinite) ? (target as [number, number, number]) : null,
  };
}
