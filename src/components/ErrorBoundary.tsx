import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Lidlflix ErrorBoundary caught an error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07090F] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#0F1420] border border-white/10 rounded-2xl p-8 space-y-5">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Lidlflix encountered an unexpected error while syncing your library. You can reload the app to recover.
            </p>
            <div className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs font-mono text-red-300 break-words max-h-40 overflow-y-auto">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#FFF000] text-[#07090F] font-semibold text-sm hover:brightness-95 transition cursor-pointer"
            >
              Reload Lidlflix
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
