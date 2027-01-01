import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { OfflineIndicator } from '@shared/components/layout/OfflineIndicator';
import { useLang } from '@shared/hooks/useLang';
import { cn } from '@shared/lib/utils';
import type { ScreenProps } from '@shared/screens/frame';
import { Tabs } from './Tabs';

// The frame of every page of the mobile app: title, one action, and the tabs under the thumb.
export function Screen({ title, sub, back, action, children, footer }: ScreenProps) {
  const navigate = useNavigate();
  const { t } = useLang();
  return (
    <div className={cn('min-h-[100dvh] text-foreground', footer ? 'pb-48' : 'pb-28')}>
      <OfflineIndicator />
      <header className="flex items-center gap-3 px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top,0px))]">
        {back && <button type="button" aria-label={t('back')} onClick={() => (back === true ? (window.history.state?.idx ? navigate(-1) : navigate('/dashboard')) : navigate(back))} className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card"><ChevronLeft className="h-6 w-6" aria-hidden /></button>}
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-bold leading-tight">{title}</h1>{sub && <p className="text-[15px] text-muted-foreground">{sub}</p>}</div>
        {action}
      </header>
      <main className="space-y-3 px-4">{children}</main>
      {footer && <div className="fixed inset-x-0 bottom-[calc(4.375rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-[var(--app-width)] items-center gap-3 border-t border-border bg-card p-3 pl-4">{footer}</div>}
      <Tabs />
    </div>
  );
}
