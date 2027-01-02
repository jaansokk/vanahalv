/**
 * `make`, worked out once for each `of` and kept as long as that is. React drops all that a part of the world
 * has worked out with `useMemo` if something beside it still loads, and asks for it again once that has come. So
 * what takes long and only depends on what it is made from goes through this.
 */
export function onceFor<Of extends object, Made>(make: (of: Of) => Made): (of: Of) => Made {
  const known = new WeakMap<Of, { made: Made }>();
  return (of) => {
    let hit = known.get(of);
    if (!hit) known.set(of, (hit = { made: make(of) }));
    return hit.made;
  };
}
