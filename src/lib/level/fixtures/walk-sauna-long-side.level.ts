import { walkLevel } from "../walkLevel";

const level = walkLevel("sauna_long_side");

/** On the lane the steam room lies between the camera and the front room, and these would stand before Elli there. */
const BEFORE_HER = ["platform", "stove", "tubs", "window-bench"];

export default {
  ...level,
  shapes: level.shapes!.map((s) => (s.of?.building === "lane-one" && BEFORE_HER.includes(s.of.part ?? "") ? { ...s, hiddenFrom: ["lane-front-room"] } : s)),
};
