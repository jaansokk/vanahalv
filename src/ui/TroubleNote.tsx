import { troubleText, type Call, type TroubleKind } from "../lib/trouble";

/** A call that came back without an answer to play, as the player is told of it. */
export interface TroubleState {
  kind: TroubleKind;
  call: Call;
  /** How many seconds the service asked to wait, when it is resting and said so. */
  wait: number | null;
  /** Sends the call again. */
  retry: () => void;
  /** The call is on its way again. */
  retrying: boolean;
}

interface TroubleNoteProps {
  trouble: TroubleState;
  onDreamAgain: () => void;
}

/**
 * What went wrong with the last call, in plain words, and the way on: try again, dream again, or
 * both. It never shows the request, its status or the service's own words.
 */
export function TroubleNote({ trouble, onDreamAgain }: TroubleNoteProps) {
  const { message, retry, dreamAgain } = troubleText(trouble.kind, trouble.call, trouble.wait);
  return (
    <div className="trouble" role="alert">
      <p className="trouble-message">{message}</p>
      {(retry || dreamAgain) && (
        <div className="trouble-actions">
          {retry && (
            <button type="button" disabled={trouble.retrying} onClick={trouble.retry}>
              {trouble.retrying ? "Trying again…" : "Try again"}
            </button>
          )}
          {dreamAgain && (
            <button type="button" className="trouble-again" onClick={onDreamAgain}>
              Dream again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
