import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BottomNav } from '@/components/layout/BottomNav';
import { OfflineIndicator } from '@shared/components/layout/OfflineIndicator';
import { useLang } from '@shared/hooks/useLang';
import { cn } from '@shared/lib/utils';
import type { ScreenProps } from '@shared/screens/frame';

// The frame of every new screen: title, back, one action, and the main menu.
// It uses the full width of a laptop. Lists and forms inside decide their own columns.
const width = 'mx-auto w-full max-w-2xl px-3.5 md:max-w-none md:px-6 lg:max-w-[100rem] lg:px-8';
export function Screen({ title, sub, back, action, children, footer }: ScreenProps) {
  const navigate = useNavigate();
  const { t } = useLang();
  return (
    <div className={cn('min-h-screen bg-background text-foreground', footer ? 'pb-48' : 'pb-32', 'md:pb-10')}>
      <OfflineIndicator />
      <header className={cn(width, 'flex items-center gap-3 pb-3 pt-[calc(1rem+env(safe-area-inset-top,0px))] lg:pb-5 lg:pt-7')}>
        {back && (
          <button type="button" aria-label={t('back')} onClick={() => (back === true ? navigate(-1) : navigate(back))}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card">
            <ChevronLeft className="h-6 w-6" aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[21px] font-bold leading-tight lg:text-[28px]">{title}</h1>
          {sub && <p className="text-sm font-medium text-muted-foreground">{sub}</p>}
        </div>
        {action}
      </header>
      <main className={cn(width, 'space-y-2.5 lg:space-y-3.5')}>{children}</main>
      {footer && (
        <div className="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-40 px-3.5 md:sticky md:bottom-4 md:mt-4">
          <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-[1.75rem] bg-card p-2.5 pl-4 shadow-[0_6px_24px_hsl(var(--foreground)/0.12)]">{footer}</div>
        </div>
      )}
      <BottomNav />
    </div>
  );
}
