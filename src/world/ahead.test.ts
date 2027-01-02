import { expect, it } from "vitest";
import { ahead, getAhead } from "./ahead";

it("does what is due a little at a time, each once, and not what was called off", () => {
  let clock = 0;
  const done: string[] = [];
  const work = (name: string) => () => {
    done.push(name);
    clock += 4;
  };
  ahead(work("a"), work("b"), work("c"));
  const off = ahead(work("d"));
  expect(getAhead(6, () => clock)).toBe(false);
  expect(done).toEqual(["a", "b"]);
  off();
  expect(getAhead(6, () => clock)).toBe(true);
  expect(getAhead(6, () => clock)).toBe(true);
  expect(done).toEqual(["a", "b", "c"]);
});
