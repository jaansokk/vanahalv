/** What is wrong with an asset's `gaits`: how fast a character goes in the clips that carry it along, by clip. It may have none. */
export function gaitsProblems({ category, gaits }) {
  if (gaits === undefined) return [];
  const problems = category === "character" ? [] : ["only a character has gaits"];
  if (typeof gaits !== "object" || gaits === null || Array.isArray(gaits)) return [...problems, "gaits must be an object of speeds by clip"];
  for (const [clip, speed] of Object.entries(gaits)) {
    if (!Number.isFinite(speed) || speed <= 0) problems.push(`gaits.${clip} must be a number above 0`);
  }
  return problems;
}
