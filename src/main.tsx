import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initAnalytics } from './services/analytics';
import { installCrashLog } from './services/crashLog';

initAnalytics();
installCrashLog();

/**
 * Syncs --app-h to the exact real visible viewport height on iOS Safari, Chrome,
 * and WhatsApp/Instagram/T3 in-app browsers so bottom buttons NEVER clip halfway.
 */
function syncVisualViewportHeight() {
  const vv = window.visualViewport;
  const h = Math.round(vv ? vv.height : window.innerHeight);
  document.documentElement.style.setProperty('--app-h', `${h}px`);
}

syncVisualViewportHeight();
window.addEventListener('resize', syncVisualViewportHeight);
window.visualViewport?.addEventListener('resize', syncVisualViewportHeight);
window.visualViewport?.addEventListener('scroll', syncVisualViewportHeight);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
