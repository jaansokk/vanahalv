// The web app manifest, which lets a phone install the game: one for each language of the interface, as
// an app installed on an iPhone starts with nothing kept and wouldn't know the player's. vite.config.ts
// writes them beside the page. Pure, so it can be tested.

import { DEFAULT_MODE, type ModeId } from "../language/modes";

/** The languages it is written in. */
export const APP_LANGUAGES = ["en", "et"] as const satisfies readonly ModeId[];
export type AppLanguage = (typeof APP_LANGUAGES)[number];

/**
 * The option an installed app opens with to say which language it was installed in. Unlike `?lang` it
 * counts only until the player has chosen one there.
 */
export const APP_PARAM = "app";

/** Its icons in assets/app/, which scripts/app-icons.mjs draws. */
export const APP_ICONS = [
  { file: "icon-192.png", sizes: "192x192", purpose: "any" },
  { file: "icon-512.png", sizes: "512x512", purpose: "any" },
  { file: "icon-maskable-512.png", sizes: "512x512", purpose: "maskable" },
] as const;

const DESCRIPTION: Readonly<Record<AppLanguage, string>> = {
  en: "A dreamlike adventure through Seto wonder-tales.",
  et: "Unenäoline seiklus seto imemuinasjuttude maailmas.",
};

/** The night behind the letters of the icon, which the app opens on. */
const NIGHT = "#050912";

export const isAppLanguage = (v: unknown): v is AppLanguage => (APP_LANGUAGES as readonly unknown[]).includes(v);

/** The manifest's file. A plain .json, which every web server sends as what it is. */
export const manifestFile = (language: AppLanguage): string => (language === DEFAULT_MODE ? "manifest.json" : `manifest.${language}.json`);

/** The manifest of a build served at `base`, with its icons where `icon` says. */
export function manifestOf(language: AppLanguage, base: string, icon: (file: string) => string) {
  return {
    // The same app in either language.
    id: base,
    name: "Vanahalv",
    short_name: "Vanahalv",
    description: DESCRIPTION[language],
    lang: language,
    start_url: language === DEFAULT_MODE ? base : `${base}?${APP_PARAM}=${language}`,
    scope: base,
    // An iPhone has no fullscreen for it, and takes this for `standalone`, without the browser's bars.
    display: "fullscreen",
    // An iPhone passes over this, so a level still asks for a phone held upright to be turned.
    orientation: "landscape",
    background_color: NIGHT,
    theme_color: NIGHT,
    categories: ["games"],
    icons: APP_ICONS.map(({ file, sizes, purpose }) => ({ src: icon(file), sizes, type: "image/png", purpose })),
  };
}
