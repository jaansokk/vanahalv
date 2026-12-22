import { Component, type ReactNode } from "react";

interface ModelBoundaryProps {
  /** The model's id, for the console. Key the boundary by it, so that a new model gets a new try. */
  id: string;
  /** What shows in the model's place when it can't be loaded, such as its label alone. */
  fallback: ReactNode;
  children: ReactNode;
  /** Told once the model has failed, as a level is, to close a room that needs it. */
  onError?: () => void;
}

/**
 * Keeps a scene playing when one of its models can't be loaded: the model's place shows `fallback`,
 * never a placeholder shape, and the console says why. A player never sees the error.
 */
export class ModelBoundary extends Component<ModelBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(`Vanahalv: the model ${this.props.id} could not be loaded.`, error);
    this.props.onError?.();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
