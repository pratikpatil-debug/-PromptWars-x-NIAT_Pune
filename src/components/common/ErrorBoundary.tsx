import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ROUTES } from '../../lib/constants';
import { BrandLogo } from './BrandLogo';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Application-level error boundary that catches unexpected rendering errors
 * without exposing raw stack traces or user data in the interface.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log only non-sensitive error names/component boundary metadata in development.
    if (import.meta.env.DEV) {
      console.error('NULVYRA UI boundary caught an error:', error.name, errorInfo.componentStack);
    }
  }

  private handleReload = (): void => {
    window.location.assign(ROUTES.home);
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
          <Card className="max-w-md space-y-5 text-center">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
              aria-hidden="true"
            >
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div className="flex justify-center">
              <BrandLogo compact showTagline />
            </div>
            <div className="space-y-2">
              <h1 className="nv-text-page">Display Error Recovered</h1>
              <p className="nv-text-secondary">
                An unexpected rendering problem occurred. No data was transmitted externally.
              </p>
            </div>
            <div className="flex justify-center">
              <Button onClick={this.handleReload}>Return to Home</Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
