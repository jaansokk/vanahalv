import { startLanguage, localStore } from "../lib/language/preference";
import { TELLINGS } from "../lib/journey/paths";
import { lineText } from "../lib/journey/words";
import { Words } from "./Words";

/**
 * The name of the tale Elli falls asleep into, on the dark until its world is there: a level can take
 * ten seconds to load on a phone. It goes as the level opens (../styles.css, .dream-title), being the
 * level's sibling in the page.
 */
export function DreamTitle({ level, lang }: { level: string; lang: string | null }) {
  const telling = TELLINGS.find((t) => t.level === level);
  const language = startLanguage(lang, localStore(), import.meta.env.DEV);
  return telling ? (
    <p className="dream-title">
      <Words words={lineText(telling.title, language)} mode={language} />
    </p>
  ) : null;
}
