import { Component, type ReactNode } from 'react';

/**
 * Catches a player that failed to download (offline before it was ever cached),
 * so the plan or workout screen underneath stays usable.
 */
export class Exercise3DLoadBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
