// The small line drawings on the buttons of a tale's ending and of the reader. Drawn for the eye only:
// each stands beside words, or its button has a name.

const DRAWN = {
  book: "M12 6.2Q7.5 3.6 2.5 5.2V19Q7.5 17.4 12 20Q16.5 17.4 21.5 19V5.2Q16.5 3.6 12 6.2V20",
  round: "M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3.5v4h-4",
  flame: "M12 2.5c1 5.5-6.5 6-6.5 12a6.5 6.5 0 0 0 13 0c0-2.6-1-4.4-2.6-6 0 1.7-.4 2.7-1.2 3.5C15.3 8 14.5 5 12 2.5Z",
  back: "M14.5 5.5 8 12l6.5 6.5",
  on: "M9.5 5.5 16 12l-6.5 6.5",
} as const;

export const Mark = ({ of }: { of: keyof typeof DRAWN }) => (
  <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
    <path d={DRAWN[of]} />
  </svg>
);
