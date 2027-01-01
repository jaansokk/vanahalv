// Who is asked at the camp to install the game, and how it is done on their phone. A phone's browser
// leaves little of a screen held sideways, so the installed app comes first there and the browser second.
// Pure, so it can be tested.

import { systemOf, type Agent } from "../analytics/device";
import { isPhone } from "../touch";

/** Where it is kept that the player chose the browser, under the browser's local storage. */
export const BROWSER_KEY = "vanahalv:browser";

/** The page's options: `?install` asks, whatever was chosen before, and `?browser` is the choice of the browser, as the landing page's links have them. */
export const INSTALL_PARAM = "install";
export const BROWSER_PARAM = "browser";

/**
 * How the game is installed: from the browser's own question or its menu on Android, from the share
 * sheet on an iPhone or iPad, or not at all `inside` another app, whose own browser can't.
 */
export type Way = "android" | "ios" | "inside";

/** Apps that open links in a browser of their own, as that browser names itself. */
const INSIDE = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Snapchat|TikTok|musical_ly|Bytedance|LinkedInApp|Pinterest|Line\//;

/** How the game is installed in this browser, or null where it isn't, as on a computer. */
export function wayOf(agent: Agent): Way | null {
  const ua = agent.userAgent;
  const system = systemOf(agent);
  // A page inside another app names no Safari on an iPhone, and on Android its browser is a `wv`.
  if (system === "ios") return INSIDE.test(ua) || !/Safari\//.test(ua) ? "inside" : "ios";
  if (system === "android") return INSIDE.test(ua) || /; wv\)/.test(ua) ? "inside" : "android";
  return null;
}

/** Who opens the camp, and in what. */
export interface Visitor {
  agent: Agent;
  /** Whether the touch controls show. */
  touch: boolean;
  /** The whole screen in CSS pixels, either way round. */
  screen: { width: number; height: number };
  /** Whether this is the installed app. */
  installed: boolean;
  /** The page's options. */
  search: string;
  /** Whether the player has chosen the browser before. */
  choseBrowser: boolean;
  /** Whether a dream is kept in this browser, which an app on an iPhone wouldn't have. */
  dreams: boolean;
}

/** Whether the camp asks to be installed before it opens. */
export function asksToInstall(v: Visitor): boolean {
  if (v.installed || wayOf(v.agent) === null) return false;
  const params = new URLSearchParams(v.search);
  if (params.has(INSTALL_PARAM)) return true;
  if (params.has(BROWSER_PARAM) || v.choseBrowser || v.dreams) return false;
  return isPhone(v.touch, v.screen);
}

/** Whether the camp's menu leads to it. */
export const offersInstall = (v: Pick<Visitor, "agent" | "touch" | "screen" | "installed">): boolean => !v.installed && wayOf(v.agent) !== null && isPhone(v.touch, v.screen);
