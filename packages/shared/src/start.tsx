// The common start of all three apps: theme, language, login and messages. Each app gives only its own pages.
// Fonts are kept inside the app, so they open without internet and nothing is asked from Google.
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import './index.css';
import { ReactNode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@shared/components/ErrorBoundary';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { Toaster as Sonner } from '@shared/components/ui/sonner';
import { Toaster } from '@shared/components/ui/toaster';
import { TooltipProvider } from '@shared/components/ui/tooltip';
import { AuthProvider } from '@shared/hooks/useAuth';
import { LangProvider } from '@shared/hooks/useLang';
import { ThemeProvider } from '@shared/hooks/useTheme';
import { place } from '@shared/lib/place';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 1000 * 60 * 5, retry: 1 } } });

export function startApp(pages: ReactNode) {
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LangProvider>
          <ThemeProvider>
            <AuthProvider>
              <TooltipProvider>
                <Toaster />
                <Sonner position="top-center" />
                <BrowserRouter basename={place.base || undefined}>
                  <Suspense fallback={<PageLoader />}>{pages}</Suspense>
                </BrowserRouter>
              </TooltipProvider>
            </AuthProvider>
          </ThemeProvider>
        </LangProvider>
      </QueryClientProvider>
    </ErrorBoundary>,
  );
}
