import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash">
        <h1>This screen stopped working</h1>
        <p>Your saved work is still in this browser. Reload the page to continue.</p>
        <p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload
          </button>{' '}
          <a className="btn" href="#/settings" onClick={() => setTimeout(() => window.location.reload())}>
            Open Settings
          </a>
        </p>
      </main>
    );
  }
}
