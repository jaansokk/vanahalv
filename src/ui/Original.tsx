/**
 * The words of an original passage, exactly as written. A browser may break a line before the acute
 * that the archive's Seto sets after a letter, as in "ma´", so a word with one is held together.
 */
export function Original({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\S+´\S*)/).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="whole-word">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
