import { Component, Suspense, lazy, useEffect, type ReactNode } from "react";

// The gallery's code loads only when it opens, so players never fetch it.
const Gallery = lazy(() => import("./Gallery"));

interface GalleryShellProps {
  /** The asset it opens on, or null for the first. */
  asset: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** What shows in the gallery's place while its code loads, or if it can't. */
function Waiting({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="gallery gallery-waiting" role="dialog" aria-modal="true" aria-label="Asset gallery">
      <p role="status">{text}</p>
      <button className="gallery-close" onClick={onClose} autoFocus>
        Close <kbd>Esc</kbd>
      </button>
    </div>
  );
}

/** Catches the gallery failing to load or to run, so the game under it goes on. */
class GalleryBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("The asset gallery could not be shown", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Developer mode's asset gallery, with a way back to the game at every stage: Esc or Close returns
 * to it where it was while the gallery's code loads, if it fails to, and from the gallery itself.
 * A page opened before the game was updated can ask for code that is no longer there.
 */
export function GalleryShell({ asset, onSelect, onClose }: GalleryShellProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <GalleryBoundary
      fallback={<Waiting text="The gallery couldn't be loaded, perhaps because the game was updated since this page opened. Reload the page to open it." onClose={onClose} />}
    >
      <Suspense fallback={<Waiting text="Loading the gallery…" onClose={onClose} />}>
        <Gallery asset={asset} onSelect={onSelect} onClose={onClose} />
      </Suspense>
    </GalleryBoundary>
  );
}
