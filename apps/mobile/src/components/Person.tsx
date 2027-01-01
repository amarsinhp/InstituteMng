import { MessageCircle, Phone } from 'lucide-react';
import { useLang } from '@shared/hooks/useLang';
import { isMobile, telLink, waLink } from '@shared/lib/format';

// Two round buttons that stand at the end of a person's row.
export function CallButtons({ name, mobile, message }: { name: string; mobile: string | null | undefined; message?: string }) {
  const { t } = useLang();
  if (!isMobile(mobile)) return null;
  const c = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full';
  return (
    <span className="flex shrink-0 gap-1.5">
      <a href={telLink(mobile!)} aria-label={t('call_name', { name })} className={`${c} bg-foreground text-background`}><Phone className="h-5 w-5" aria-hidden /></a>
      <a href={waLink(mobile!, message)} target="_blank" rel="noreferrer" aria-label={t('message_name', { name })} className={`${c} bg-tile-lime text-foreground`}><MessageCircle className="h-5 w-5" aria-hidden /></a>
    </span>
  );
}
