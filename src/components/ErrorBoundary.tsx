import { Component, type ReactNode } from "react";

export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };

  static getDerivedStateFromError(e: unknown) {
    return { error: String(e) };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-1 rounded-2xl bg-white/[0.06] p-4 text-center text-xs text-white/60">
          <div className="font-medium text-white/80">This tool hit a problem</div>
          <div className="line-clamp-2">{this.state.error}</div>
        </div>
      );
    }
    return this.props.children;
  }
}