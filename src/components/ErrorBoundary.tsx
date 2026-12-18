import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level safety net so an unexpected runtime error never leaves the player
 * on a blank unresponsive screen.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Brasil Solarpunk 2030] UI ErrorBoundary caught:', error, info.componentStack);
  }

  override render() {
    if (!this.state.hasError) return this.props.children;
    const isChunkStale = /dynamically imported module|module script failed|ChunkLoadError|Loading chunk/i.test(
      this.state.message,
    );
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#061511] p-6 text-[#0d261e]">
        <div className="comic-panel max-w-md w-full rounded-3xl p-6 text-center space-y-4">
          <div className="comic-ribbon-gold inline-block rounded-xl px-4 py-1 font-display text-lg">
            {isChunkStale ? 'Nova versão disponível • New version ready' : 'Ops! Algo travou • Something went wrong'}
          </div>
          <p className="text-xs font-bold text-[#1d4537] break-words">
            {isChunkStale
              ? 'Uma atualização foi publicada enquanto você jogava. Recarregue para continuar na versão mais recente.'
              : this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="comic-btn-emerald w-full rounded-2xl py-3 font-display text-base cursor-pointer"
          >
            {isChunkStale ? 'Atualizar Jogo / Update Game' : 'Recarregar Jogo / Reload Game'}
          </button>
        </div>
      </div>
    );
  }
}
