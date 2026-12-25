import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMessage = `${parsed.operationType?.toUpperCase() || 'SYNC'} failed on ${
          parsed.path || 'workspace'
        }: ${parsed.error}`;
      }
    } catch {
      // Plain error string
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error) {
    console.error('Workspace ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#E4E3E0] p-6 text-[#141414]">
          <div className="max-w-md w-full bg-white border border-[#141414]/15 rounded-2xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-3 text-red-700">
              <AlertCircle size={20} className="shrink-0" />
              <h1 className="text-lg font-serif italic">Workspace Sync Error</h1>
            </div>
            <p className="text-xs font-mono text-[#141414]/70 break-words leading-relaxed">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2 bg-[#141414] text-[#E4E3E0] rounded-xl text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90"
            >
              <RotateCcw size={14} />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
