import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ConvexProvider, ConvexReactClient } from 'convex/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageProvider } from './contexts/LanguageContext';
import { ContentProvider } from './contexts/ContentContext';
import { TextToSpeechProvider } from './hooks/useTextToSpeech';
import App from './App.tsx';
import { resolveConvexUrl } from './utils/convexUrl';

// Self-hosted fonts via @fontsource (no external requests)
import '@fontsource-variable/cormorant-garamond';
import '@fontsource-variable/lexend';

import './index.css';

// Connect to self-hosted Convex backend.
// Relative proxy URLs follow the visitor's origin, including LAN and HTTPS hosts.
const CONVEX_URL = resolveConvexUrl(import.meta.env.VITE_CONVEX_URL, window.location.origin);
console.log('[museum] Convex URL:', CONVEX_URL);
const convex = new ConvexReactClient(CONVEX_URL);

// A data router lets the editor hold back navigation that would lose a draft.
const router = createBrowserRouter([{ path: '*', element: <ErrorBoundary><App /></ErrorBoundary> }]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ConvexProvider client={convex}>
        <LanguageProvider>
          <ContentProvider>
            <TextToSpeechProvider>
              {/* The search field shows the query from the address, so typing must update it at once. */}
              <RouterProvider router={router} useTransitions={false} />
            </TextToSpeechProvider>
          </ContentProvider>
        </LanguageProvider>
      </ConvexProvider>
    </ErrorBoundary>
  </StrictMode>
);
