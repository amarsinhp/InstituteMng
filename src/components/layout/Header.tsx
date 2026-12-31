import { ChevronLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { OfflineIndicator } from '@/components/layout/OfflineIndicator';
import { GlobalSearch } from '@/components/layout/GlobalSearch';
import { NotificationCenter } from '@/components/layout/NotificationCenter';
import { useAuth } from '@/hooks/useAuth';
import { useLang } from '@/hooks/useLang';
import { APP_NAME } from '@/config/app';

interface HeaderProps {
  title?: string;
  showBack?: boolean;
}

// Header of the older screens. Language, dark mode, settings and sign out are now in the "More" menu.
export function Header({ title = APP_NAME }: HeaderProps) {
  const { user } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <>
      <OfflineIndicator />
      <header className="safe-top sticky top-0 z-40 bg-background/95">
        <div className="container mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          {user && pathname !== '/admin' && (
            <button type="button" aria-label={t('back')} onClick={() => navigate(-1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card">
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
          )}
          <h1 className="min-w-0 flex-1 truncate text-[21px] font-bold">{title}</h1>
          {user && !pathname.startsWith('/admin') && <><GlobalSearch /><NotificationCenter /></>}
        </div>
      </header>
    </>
  );
}
