import { readingOf, type Goal, type Meter } from "../lib/meter";
import { ReadingText } from "./Constellation";

/**
 * The goal and the meter's reading, in the corner under the title while a scene plays: the goal
 * only in the first scene, which has no reading, and from the second on the reading too, as the
 * constellation last showed it. It marks no exit.
 */
export function GoalCorner({ goal, meter }: { goal: Goal; meter: Meter | null }) {
  const reading = meter ? readingOf(meter) : null;
  return (
    <section className="goal-corner" aria-label="Your goal">
      <p className="goal-label">
        <span className="goal-star" aria-hidden="true">
          ✦
        </span>{" "}
        {goal.label}
      </p>
      {reading && (
        <p className="goal-reading">
          <ReadingText reading={reading} />
        </p>
      )}
    </section>
  );
}
