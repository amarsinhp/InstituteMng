import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { OfflineIndicator } from '@shared/components/layout/OfflineIndicator';
import { GlobalSearch } from '@/components/layout/GlobalSearch';
import { NotificationCenter } from '@/components/layout/NotificationCenter';
import { useAuth } from '@shared/hooks/useAuth';
import { useLang } from '@shared/hooks/useLang';
import { APP_NAME } from '@shared/config/app';

interface HeaderProps {
  title?: string;
  showBack?: boolean;
}

// Header of the older screens. Language, dark mode, settings and sign out are now in the "More" menu.
export function Header({ title = APP_NAME }: HeaderProps) {
  const { user } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  return (
    <>
      <OfflineIndicator />
      <header className="safe-top sticky top-0 z-40 bg-background/95">
        <div className="mx-auto flex w-full max-w-[100rem] items-center gap-3 px-4 py-3 md:px-6 lg:px-8">
          {user && (
            <button type="button" aria-label={t('back')} onClick={() => navigate(-1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card">
              <ChevronLeft className="h-6 w-6" aria-hidden />
            </button>
          )}
          <h1 className="min-w-0 flex-1 truncate text-[21px] font-bold">{title}</h1>
          {user && <><GlobalSearch /><NotificationCenter /></>}
        </div>
      </header>
    </>
  );
}
