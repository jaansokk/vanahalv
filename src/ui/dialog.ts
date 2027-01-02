import type { KeyboardEvent } from "react";

/**
 * Keeps Tab inside `box`, as in any modal dialog, from its last control to its first and back. Between
 * them the browser moves the focus by itself.
 */
export function keepTab(e: KeyboardEvent, box: HTMLElement | null): void {
  if (e.key !== "Tab" || !box) return;
  const stops = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], textarea, [tabindex="0"]')].filter((el) => !el.closest("[inert]") && el.getClientRects().length > 0);
  const at = stops.indexOf(document.activeElement as HTMLElement);
  const next = e.shiftKey ? (at <= 0 ? stops.at(-1) : undefined) : at === stops.length - 1 ? stops[0] : undefined;
  if (!next) return;
  e.preventDefault();
  next.focus();
}
