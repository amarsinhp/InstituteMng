import { ReactNode } from 'react';
import { Loader2, WifiOff, CircleAlert } from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import { useLang } from '@shared/hooks/useLang';
import { AppError } from '@shared/lib/rpc';

export function Loading({ rows = 4 }: { rows?: number }) {
  const { t } = useLang();
  return (
    <div role="status" aria-label={t('loading')} className="space-y-2.5">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-[72px] rounded-tile bg-card animate-pulse" />)}
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="rounded-tile bg-card px-6 py-10 text-center space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {text && <p className="text-[15px] text-muted-foreground max-w-sm mx-auto">{text}</p>}
      {children && <div className="flex flex-wrap justify-center gap-2 pt-1">{children}</div>}
    </div>
  );
}

export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useLang();
  const offline = !navigator.onLine || (error instanceof AppError && error.offline);
  return (
    <div role="alert" className="rounded-tile bg-tile-rose px-6 py-8 text-center space-y-3">
      {offline ? <WifiOff className="mx-auto h-7 w-7" aria-hidden /> : <CircleAlert className="mx-auto h-7 w-7" aria-hidden />}
      <h2 className="text-lg font-bold">{offline ? t('no_internet') : t('problem')}</h2>
      <p className="text-[15px]">{offline ? t('no_internet_text') : (error as Error)?.message}</p>
      {retry && <Button variant="ink" onClick={retry}>{t('try_again')}</Button>}
    </div>
  );
}

export const Spin = () => <Loader2 className="animate-spin" aria-hidden />;
