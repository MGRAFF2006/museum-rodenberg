import React, { Component, ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

// The language provider may be what failed, so these texts cannot come from it.
const TEXTS: Record<string, { title: string; description: string; retry: string; home: string }> = {
  de: { title: 'Etwas ist schiefgelaufen', description: 'Es tut uns leid, aber es ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder kehren Sie zur Startseite zurück.', retry: 'Erneut versuchen', home: 'Zur Startseite' },
  en: { title: 'Something went wrong', description: 'We are sorry, an error occurred. Please try again or return to the home page.', retry: 'Try again', home: 'Home page' },
  fr: { title: 'Une erreur est survenue', description: 'Nous sommes désolés, une erreur s’est produite. Veuillez réessayer ou revenir à la page d’accueil.', retry: 'Réessayer', home: 'Page d’accueil' },
  es: { title: 'Algo salió mal', description: 'Lo sentimos, se ha producido un error. Inténtelo de nuevo o vuelva a la página de inicio.', retry: 'Reintentar', home: 'Página de inicio' },
  it: { title: 'Qualcosa è andato storto', description: 'Siamo spiacenti, si è verificato un errore. Riprova o torna alla pagina iniziale.', retry: 'Riprova', home: 'Pagina iniziale' },
  nl: { title: 'Er is iets misgegaan', description: 'Onze excuses, er is een fout opgetreden. Probeer het opnieuw of ga terug naar de startpagina.', retry: 'Opnieuw proberen', home: 'Startpagina' },
  pl: { title: 'Coś poszło nie tak', description: 'Przepraszamy, wystąpił błąd. Spróbuj ponownie lub wróć do strony głównej.', retry: 'Spróbuj ponownie', home: 'Strona główna' },
};

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    this.setState({
      error,
      errorInfo,
    });
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      const text = TEXTS[document.documentElement.lang] ?? TEXTS.de;

      return (
        <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center justify-center w-16 h-16 bg-red-100 rounded-full mx-auto mb-4">
              <AlertTriangle className="h-8 w-8 text-red-600" />
            </div>
            
            <h1 className="text-2xl font-bold text-neutral-900 text-center mb-2">
              {text.title}
            </h1>
            
            <p className="text-neutral-600 text-center mb-6">
              {text.description}
            </p>

            {import.meta.env.DEV && this.state.error && (
              <details className="mb-6 p-4 bg-neutral-50 rounded-lg">
                <summary className="cursor-pointer text-sm font-medium text-neutral-700 mb-2">
                  Technische Details
                </summary>
                <pre className="text-xs text-red-600 overflow-auto whitespace-pre-wrap">
                  {this.state.error.toString()}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}

            <div className="flex gap-3">
              <button
                onClick={this.handleReset}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-primary-800 text-on-primary rounded-lg hover:bg-primary-700 transition-colors"
              >
                <RefreshCw className="h-5 w-5" />
                {text.retry}
              </button>
              
              <button
                onClick={this.handleGoHome}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-neutral-200 text-neutral-800 rounded-lg hover:bg-neutral-300 transition-colors"
              >
                <Home className="h-5 w-5" />
                {text.home}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
