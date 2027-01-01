import { useEffect, useState } from 'react';
import { Button } from '@shared/components/ui/button';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { APP_NAME } from '@shared/config/app';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const KEY = 'install_later';
const asked = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 7 * 864e5; } catch { return false; } };

// After login, asks one time in a week to put the app on the phone. An iPhone has no install button, so it shows the two steps.
export function InstallPrompt() {
  const { t } = useLang();
  const { user } = useAuth();
  const { brand, me } = useInstitute();
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [hide, setHide] = useState(() => asked() || window.matchMedia('(display-mode: standalone)').matches);
  const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  if (!user || hide || (!event && !iphone)) return null;
  const later = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private window */ } setHide(true); };
  return (
    <section aria-label={t('install_title', { name: '' })} className="space-y-3 bg-tile-lilac p-4">
      <div><h2 className="text-base font-bold">{t('install_title', { name: brand?.short_name || me?.short_name || APP_NAME })}</h2><p className="text-[15px]">{t(event ? 'install_text' : 'install_iphone')}</p></div>
      <div className="flex gap-2">{event && <Button onClick={async () => { await event.prompt(); await event.userChoice; setHide(true); }}>{t('install')}</Button>}<Button variant="ghost" onClick={later}>{t(event ? 'not_now' : 'close')}</Button></div>
    </section>
  );
}
