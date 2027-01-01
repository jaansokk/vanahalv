// What the game runs on, as far as the browser tells. Pure but for what it is given.

import type { Browser, Device, System } from "./events";

/** The parts of `navigator` it reads. Chrome's kin alone have `userAgentData`. */
export interface Agent {
  userAgent: string;
  maxTouchPoints?: number;
  userAgentData?: { getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string }> };
}

/** As the service takes a model (backend/analytics/events.py). */
const MODEL = /^[A-Za-z0-9][A-Za-z0-9 ()+._/-]{0,39}$/;

export function systemOf({ userAgent: ua, maxTouchPoints = 0 }: Agent): System {
  if (/iPhone|iPad|iPod/.test(ua)) return "ios";
  if (/Android/.test(ua)) return "android";
  // An iPad says that it is a Mac, but no Mac has a touch screen.
  if (/Macintosh/.test(ua)) return maxTouchPoints > 1 ? "ios" : "mac";
  if (/Windows/.test(ua)) return "windows";
  if (/Linux|CrOS|X11/.test(ua)) return "linux";
  return "other";
}

export function browserOf({ userAgent: ua }: Agent): Browser {
  if (/SamsungBrowser/.test(ua)) return "samsung";
  if (/Edg(e|A|iOS)?\//.test(ua)) return "edge";
  if (/Firefox\/|FxiOS\//.test(ua)) return "firefox";
  if (/Chrome\/|CriOS\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}

/** The phone's model, or null: on an iPhone, in Firefox, on a computer, and where the browser takes over a second. */
export async function modelOf({ userAgentData }: Agent, wait = 1000): Promise<string | null> {
  if (!userAgentData?.getHighEntropyValues) return null;
  try {
    const late = new Promise<{ model?: string }>((resolve) => setTimeout(() => resolve({}), wait));
    const { model } = await Promise.race([userAgentData.getHighEntropyValues(["model"]), late]);
    return model && MODEL.test(model) ? model : null;
  } catch {
    return null;
  }
}

export async function deviceOf(agent: Agent, screen: { width: number; height: number }, ratio: number): Promise<Device> {
  return { system: systemOf(agent), browser: browserOf(agent), model: await modelOf(agent), width: Math.round(screen.width), height: Math.round(screen.height), ratio: Math.min(1000, Math.round(ratio * 100)) };
}
