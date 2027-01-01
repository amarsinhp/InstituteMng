import { place } from '@shared/lib/place';
import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, Bug } from 'lucide-react';
import { Button } from '@shared/components/ui/button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    this.setState({ errorInfo });
    
    // Log error to console for debugging
    console.group('🚨 Application Error');
    console.error('Error:', error.message);
    console.error('Stack:', error.stack);
    console.error('Component Stack:', errorInfo.componentStack);
    console.groupEnd();
  }

  private handleRefresh = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = place.base || '/';
  };

  private handleReportBug = () => {
    const subject = encodeURIComponent(`Bug Report: ${this.state.error?.message || 'Unknown error'}`);
    const body = encodeURIComponent(`
Error: ${this.state.error?.message || 'Unknown'}

Stack trace:
${this.state.error?.stack || 'Not available'}

Component stack:
${this.state.errorInfo?.componentStack || 'Not available'}

Browser: ${navigator.userAgent}
URL: ${window.location.href}
Time: ${new Date().toISOString()}
    `.trim());
    
    window.open(`mailto:support@example.com?subject=${subject}&body=${body}`);
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          <div className="max-w-md w-full text-center">
            <div className="glass rounded-2xl p-8 space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-8 h-8 text-destructive" />
              </div>
              
              <div>
                <h1 className="text-xl font-semibold mb-2">Something went wrong</h1>
                <p className="text-muted-foreground text-sm">
                  We're sorry, but something unexpected happened. Please try refreshing the page.
                </p>
              </div>

              {import.meta.env.DEV && this.state.error && (
                <div className="text-left p-4 rounded-lg bg-muted/50 overflow-auto max-h-32">
                  <p className="text-xs font-mono text-destructive break-all">
                    {this.state.error.message}
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button onClick={this.handleRefresh} className="gap-2">
                  <RefreshCw className="w-4 h-4" />
                  Refresh Page
                </Button>
                <Button variant="outline" onClick={this.handleGoHome} className="gap-2">
                  <Home className="w-4 h-4" />
                  Go Home
                </Button>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={this.handleReportBug}
                className="text-muted-foreground gap-2"
              >
                <Bug className="w-4 h-4" />
                Report this issue
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
