// What is worked out once and kept, and would hold play up the first time it is asked for, as how a person
// makes a movement. It is done while a level opens (./Opening.tsx), a little in each of its pictures.

const due = new Set<() => void>();

/** Has each of `works` done while the level opens. Calls them off with what it returns, for when what asked is gone. */
export function ahead(...works: (() => void)[]): () => void {
  for (const work of works) due.add(work);
  return () => works.forEach((work) => due.delete(work));
}

/** Does what is due, one after another, until `ms` have passed. Says whether all of it is done. */
export function getAhead(ms: number, now: () => number = () => performance.now()): boolean {
  const until = now() + ms;
  for (const work of due) {
    if (now() >= until) return false;
    due.delete(work);
    work();
  }
  return true;
}
