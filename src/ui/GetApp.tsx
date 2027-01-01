import type { ReactNode } from "react";
import icon from "../../assets/app/icon.svg";
import type { Way } from "../lib/app/install";
import { MODES, type ModeId } from "../lib/language/modes";
import { Ui } from "./Words";

interface GetAppProps {
  way: Way;
  /** Whether the browser can be made to ask, or the game has just been installed. */
  state: "unasked" | "ready" | "installed";
  language: ModeId;
  onLanguage: (mode: ModeId) => void;
  onInstall: () => void;
  /** Goes on to the camp in this browser. */
  onBrowser: () => void;
  /** The page's address, to open in a browser that can install the game. */
  address: string;
  /** Copies it, or undefined where the browser can't. */
  onCopy?: () => void;
  copied?: boolean;
}

/** The share sheet's button on an iPhone, and its line for the home screen. */
const Share = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 15V3.5M8.2 7L12 3.2 15.8 7M8.5 10.2H6.8A1.3 1.3 0 0 0 5.5 11.5v7.7a1.3 1.3 0 0 0 1.3 1.3h10.4a1.3 1.3 0 0 0 1.3-1.3v-7.7a1.3 1.3 0 0 0-1.3-1.3h-1.7" />
  </svg>
);
const AddSquare = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4.5" y="4.5" width="15" height="15" rx="3.5" />
    <path d="M12 8.5v7M8.5 12h7" />
  </svg>
);
const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5.5 12.5l4.2 4.2 8.8-9.4" />
  </svg>
);
/** An Android browser's menu button. */
const Dots = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 5.5v.01M12 12v.01M12 18.5v.01" strokeWidth="3.4" />
  </svg>
);

const STEPS: Readonly<Record<"ios" | "android", readonly { k: string; note?: string; mark: ReactNode }[]>> = {
  ios: [
    { k: "app.ios-share", note: "app.ios-share-note", mark: <Share /> },
    { k: "app.ios-add", mark: <AddSquare /> },
    { k: "app.ios-done", mark: <Tick /> },
  ],
  android: [
    { k: "app.android-menu", mark: <Dots /> },
    { k: "app.android-add", mark: <AddSquare /> },
  ],
};

/**
 * What a phone's browser shows before the camp: how to install the game, and as a line among the small
 * print, the way to play in the browser. The camp's world isn't loaded behind it. It works with the phone
 * held either way.
 */
export function GetApp({ way, state, language, onLanguage, onInstall, onBrowser, address, onCopy, copied = false }: GetAppProps) {
  const other: ModeId = language === "et" ? "en" : "et";
  const done = state === "installed";
  return (
    <main className="get-app" lang={MODES[language].tag}>
      <button type="button" className="get-app-language" lang={MODES[other].tag} onClick={() => onLanguage(other)}>
        {MODES[other].name}
      </button>
      <div className="get-app-body">
        <div className="get-app-head">
          <img src={icon} alt="" width="84" height="84" />
          <h1>
            {done ? "Vanahalv" : <Ui k="menu.app" mode={language} />}
          </h1>
        </div>
        <div className="get-app-way" role="status">
          {done ? (
            <p>
              <Ui k="app.installed" mode={language} />
            </p>
          ) : way === "inside" ? (
            <>
              <p>
                <Ui k="app.inside" mode={language} />
              </p>
              <p className="get-app-address">{address}</p>
              {onCopy && (
                <button type="button" className="get-app-button" onClick={onCopy}>
                  <Ui k={copied ? "app.copied" : "app.copy"} mode={language} />
                </button>
              )}
            </>
          ) : state === "ready" ? (
            <button type="button" className="get-app-button" onClick={onInstall}>
              <Ui k="app.install" mode={language} />
            </button>
          ) : (
            <ol>
              {STEPS[way].map(({ k, note, mark }) => (
                <li key={k}>
                  {mark}
                  <span>
                    <Ui k={k} mode={language} />
                    {note && (
                      <small>
                        <Ui k={note} mode={language} />
                      </small>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="get-app-notes">
          <p>
            {!done && (
              <>
                <span className="get-app-why">
                  <Ui k="app.why" mode={language} />
                </span>{" "}
              </>
            )}
            <button type="button" onClick={onBrowser}>
              <Ui k="app.browser" mode={language} />
            </button>
          </p>
          {!done && way !== "inside" && (
            <p>
              <Ui k="app.have" mode={language} />
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
