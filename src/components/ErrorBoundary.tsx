import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Ocurrió un error inesperado.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = `Error de Firestore (${parsed.operationType}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, errorMessage: readable };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught application error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8F7] dark:bg-[#0A110D] text-[#111815] dark:text-[#F1F5F2] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 space-y-4">
            <p className="text-xs font-semibold text-[#B91C1C] dark:text-[#F87171]">
              Protección de aplicación
            </p>
            <h1 className="font-display text-xl font-bold">
              Se interrumpió una operación en la nube
            </h1>
            <p className="text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1B6B00] hover:bg-[#145200] rounded-lg cursor-pointer"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
