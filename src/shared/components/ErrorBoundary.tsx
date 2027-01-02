import { Component } from "react";
import type { ReactNode } from "react";
import { reportCrash } from "../utils/crashes.ts";
import CrashState from "./CrashState.tsx";

interface ErrorBoundaryProps {
  resetKey: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

// Shows CrashState when a component inside throws while rendering. Only a class can do this:
// React has no hook for it.
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    reportCrash();
  }

  // A new resetKey (another page) leaves CrashState. As a `key` it would remount every page on
  // every navigation. prevState: a page that crashes as it opens must not reset itself.
  componentDidUpdate(prevProps: ErrorBoundaryProps, prevState: ErrorBoundaryState) {
    if (prevState.hasError && this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.handleRetry();
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return <CrashState onRetry={this.handleRetry} />;
    }

    return this.props.children;
  }
}
