// src/ui/ErrorBoundary.jsx
import React from 'react';
import { Button } from './Button.jsx';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="bg-surface border border-border rounded-card p-6 max-w-md w-full space-y-3">
            <h1 className="text-[20px] font-semibold text-ink">Something went wrong</h1>
            <p className="text-[14px] text-muted">
              {this.state.error.message || 'An unexpected error interrupted this screen.'}
            </p>
            <div className="pt-2 flex gap-2">
              <Button variant="primary" onClick={() => window.location.reload()}>
                Reload app
              </Button>
              <Button variant="secondary" onClick={() => this.setState({ error: null })}>
                Try again
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
