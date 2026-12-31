import { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BottomNav } from '@/components/layout/BottomNav';
import { OfflineIndicator } from '@/components/layout/OfflineIndicator';
import { useLang } from '@/hooks/useLang';
import { cn } from '@/lib/utils';

interface Props { title: string; sub?: string; back?: string | true; action?: ReactNode; children: ReactNode; wide?: boolean; footer?: ReactNode }

// The frame of every new screen: title, back, one action, and the main menu.
export function Screen({ title, sub, back, action, children, wide, footer }: Props) {
  const navigate = useNavigate();
  const { t } = useLang();
  return (
    <div className={cn('min-h-screen bg-background text-foreground', footer ? 'pb-48' : 'pb-32', 'md:pb-10')}>
      <OfflineIndicator />
      <header className={cn('mx-auto flex items-center gap-3 px-3.5 pb-3 pt-[calc(1rem+env(safe-area-inset-top,0px))]', wide ? 'max-w-5xl' : 'max-w-2xl')}>
        {back && (
          <button type="button" aria-label={t('back')} onClick={() => (back === true ? navigate(-1) : navigate(back))}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card">
            <ChevronLeft className="h-6 w-6" aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[21px] font-bold leading-tight">{title}</h1>
          {sub && <p className="text-sm font-medium text-muted-foreground">{sub}</p>}
        </div>
        {action}
      </header>
      <main className={cn('mx-auto space-y-2.5 px-3.5', wide ? 'max-w-5xl' : 'max-w-2xl')}>{children}</main>
      {footer && (
        <div className="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-40 px-3.5 md:sticky md:bottom-4 md:mt-4">
          <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-[1.75rem] bg-card p-2.5 pl-4 shadow-[0_6px_24px_hsl(var(--foreground)/0.12)]">{footer}</div>
        </div>
      )}
      <BottomNav />
    </div>
  );
}
