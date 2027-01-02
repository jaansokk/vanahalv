import { Clock } from "three";
import { expect, it } from "vitest";
import { drawStill } from "./WorldClock";

it("draws a still picture without setting the clock going, which would turn the world's time back once play goes on", () => {
  const clock = new Clock();
  // As the canvas does when it has no loop of its own.
  clock.stop();
  const drawn: number[] = [];
  drawStill({ clock, advance: (at) => void drawn.push(at - clock.elapsedTime) }, 12);
  expect(drawn).toEqual([0]);
  expect(clock.getDelta()).toBe(0);
  expect(clock).toMatchObject({ running: false, elapsedTime: 12 });
});
