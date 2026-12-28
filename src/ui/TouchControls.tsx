import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { STICK_RADIUS, stickVector } from "../lib/traversal/intent";
import { presses, releaseTouch, touchState } from "../world/touch";

// The level runtime's touch controls: a movement stick that appears where the thumb comes down on
// the left of the screen, and Jump and Interact buttons on the right. Nothing needs a hover or two
// held at once: the stick alone walks or runs by how far it is pushed, and while Elli hangs it
// climbs when pushed up and lets go when pushed down. They work with a mouse too, for checks.

interface TouchControlsProps {
  /** What Interact does here, as plain text, or null when nothing is in reach. */
  prompt: string | null;
  interactLabel: ReactNode;
  jumpLabel: ReactNode;
  /** The tag of the language the labels are in. */
  lang: string;
  /** Called as a touch on the Interact button begins, with the touch's pointer id. */
  onInteract: (pointer: number) => void;
  /**
   * Called as that touch ends, with its pointer id, so the next touch acts again: each finger's
   * touch is its own press. Without an id, every touch on it has ended, as when the controls go.
   */
  onInteractEnd?: (pointer?: number) => void;
  /** Whether she reads a book: Jump is away, and Interact makes room for the page and for her. */
  reading?: boolean;
  /** Whether Interact glows, as once she has gone past a book unread. */
  glows?: boolean;
  /** Called on any touch of the controls, so the hints can show the touch controls. */
  onUse: () => void;
}

export function TouchControls({ prompt, interactLabel, jumpLabel, lang, onInteract, onInteractEnd, reading = false, glows = false, onUse }: TouchControlsProps) {
  const zone = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const stick = useRef<{ id: number; x: number; y: number } | null>(null);
  const jump = useRef<number | null>(null);

  // Let go of everything when the controls go away, as at the ending or under the menu, so the next
  // touch of Interact acts.
  const ended = useRef(onInteractEnd);
  ended.current = onInteractEnd;
  useEffect(
    () => () => {
      releaseTouch();
      ended.current?.();
    },
    [],
  );

  const capture = (e: ReactPointerEvent) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser doesn't track, as from a script.
    }
  };

  const showStick = (x: number, y: number, dx: number, dy: number) => {
    const b = base.current;
    const k = knob.current;
    const z = zone.current?.getBoundingClientRect();
    if (!b || !k || !z) return;
    b.style.opacity = "1";
    b.style.transform = `translate(${x - z.left - STICK_RADIUS}px, ${y - z.top - STICK_RADIUS}px)`;
    const r = Math.hypot(dx, dy);
    const k2 = r > STICK_RADIUS ? STICK_RADIUS / r : 1;
    k.style.transform = `translate(${dx * k2}px, ${dy * k2}px)`;
  };

  const onStickDown = (e: ReactPointerEvent) => {
    if (stick.current) return;
    e.preventDefault();
    capture(e);
    onUse();
    stick.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    touchState.stick = { x: 0, y: 0 };
    showStick(e.clientX, e.clientY, 0, 0);
  };
  const onStickMove = (e: ReactPointerEvent) => {
    const s = stick.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    touchState.stick = stickVector(dx, dy);
    showStick(s.x, s.y, dx, dy);
  };
  const onStickUp = (e: ReactPointerEvent) => {
    if (stick.current?.id !== e.pointerId) return;
    stick.current = null;
    touchState.stick = { x: 0, y: 0 };
    if (base.current) base.current.style.opacity = "0.35";
    if (knob.current) knob.current.style.transform = "translate(0px, 0px)";
  };

  const onJumpDown = (e: ReactPointerEvent) => {
    e.preventDefault();
    capture(e);
    onUse();
    jump.current = e.pointerId;
    touchState.jump = true;
    presses.jump = true;
  };
  const onJumpUp = (e: ReactPointerEvent) => {
    if (jump.current !== e.pointerId) return;
    jump.current = null;
    touchState.jump = false;
  };

  const onInteractDown = (e: ReactPointerEvent) => {
    e.preventDefault();
    onUse();
    // One press acts once, on what is in reach as it goes down, until it is let go.
    capture(e);
    onInteract(e.pointerId);
  };
  const onInteractUp = (e: ReactPointerEvent) => onInteractEnd?.(e.pointerId);

  return (
    <div className="touch" aria-hidden="true" lang={lang} data-reading={reading}>
      <div ref={zone} className="touch-stick-zone" onPointerDown={onStickDown} onPointerMove={onStickMove} onPointerUp={onStickUp} onPointerCancel={onStickUp}>
        <div ref={base} className="touch-stick">
          <div ref={knob} className="touch-knob" />
        </div>
      </div>
      <button type="button" tabIndex={-1} className="touch-button touch-jump" onPointerDown={onJumpDown} onPointerUp={onJumpUp} onPointerCancel={onJumpUp} onContextMenu={(e) => e.preventDefault()}>
        {jumpLabel}
      </button>
      <button
        type="button"
        tabIndex={-1}
        className="touch-button touch-interact"
        data-ready={prompt !== null}
        data-glows={glows}
        aria-label={prompt ?? undefined}
        onPointerDown={onInteractDown}
        onPointerUp={onInteractUp}
        onPointerCancel={onInteractUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {interactLabel}
      </button>
    </div>
  );
}
