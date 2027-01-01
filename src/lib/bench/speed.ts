/**
 * How long the browser takes over a fixed piece of plain sums and small arrays, in ms. Around 1 to 5
 * where its fast compilers are on, and around 40 where they are off, as in Safari on a plain http page.
 */
export function codeSpeed(now: () => number): number {
  const work = () => {
    let s = 0;
    for (let i = 0; i < 400_000; i++) {
      const [a, b] = [i * 0.37, i * 0.11];
      const x = Math.floor(a) * 0.1031 + b;
      const f = x - Math.floor(x);
      s += f * f * (3 - 2 * f) + Math.sqrt(a + b);
    }
    return s;
  };
  // The sums are kept, or a build would drop them as unused.
  let kept = 0;
  for (let i = 0; i < 8; i++) kept += work();
  const from = now();
  for (let i = 0; i < 10; i++) kept += work();
  const each = (now() - from) / 10;
  return Number.isFinite(kept) ? each : NaN;
}
