import { SKY, constellationOf, type Departure, type Landing, type Reading, type Star } from "../lib/meter";

// A few faint stars of the night behind the walk, always in the same places: x, y and radius.
const NIGHT: [number, number, number][] = [
  [26, 34, 1.2],
  [112, 18, 0.9],
  [196, 48, 1.1],
  [292, 14, 1],
  [384, 34, 1.3],
  [540, 22, 1],
  [462, 128, 0.9],
  [246, 186, 1],
  [80, 96, 0.8],
  [356, 166, 1.1],
  [530, 176, 0.9],
];

function StarMark({ star }: { star: Star }) {
  const { kind } = star;
  return (
    <g className={`sky-star sky-${kind}`} transform={`translate(${star.x} ${star.y})`}>
      {(kind === "goal" || kind === "reached") && <circle className="sky-glow" r={22} />}
      {kind === "here" && <circle className="sky-glow" r={12} />}
      <circle className="sky-core" r={kind === "goal" || kind === "reached" ? 8 : kind === "here" ? 5.5 : kind === "walked" ? 4.5 : 4} />
    </g>
  );
}

/**
 * The goal meter's constellation, on the veil of a move between scenes. Elli's walk is a line of
 * stars, each tale visited lights one, and the goal is a bright star ahead, with its label. It
 * marks no exit. Drawn for the eye only: the reading in words carries it for a screen reader.
 */
export function Constellation({ departure, landing }: { departure: Departure; landing: Landing | null }) {
  const { stars, links } = constellationOf(departure, landing);
  const here = stars.find((s) => s.kind === "here");
  const goal = stars[stars.length - 1]!;
  return (
    <svg className="sky" viewBox={`0 0 ${SKY.width} ${SKY.height}`} aria-hidden="true">
      {NIGHT.map(([x, y, r]) => (
        <circle key={`${x}:${y}`} className="sky-night" cx={x} cy={y} r={r} />
      ))}
      {links.map((l) => (
        <line key={l.key} className={l.walked ? "sky-link sky-link-walked" : "sky-link"} x1={l.from.x} y1={l.from.y} x2={l.to.x} y2={l.to.y} />
      ))}
      {stars.map((s) => (
        <StarMark key={s.key} star={s} />
      ))}
      {here && (
        <text className="sky-here-label" x={here.x} y={here.y + 28} textAnchor="middle">
          you are here
        </text>
      )}
      <text className="sky-goal-label" x={goal.x + 12} y={goal.y - 26} textAnchor="end">
        {departure.goal}
      </text>
    </svg>
  );
}

/** The reading in words: the distance, the trend set apart, and the chance on the next jump. */
export function ReadingText({ reading }: { reading: Reading }) {
  return (
    <>
      {reading.distance}
      {reading.trendText && (
        <>
          {" · "}
          <span className={`reading-trend reading-${reading.trend}`}>{reading.trendText}</span>
        </>
      )}
      {reading.chance && <span className="reading-chance"> · {reading.chance}</span>}
    </>
  );
}
