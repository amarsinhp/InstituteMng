import { useEffect, useState } from 'react';
import { WifiOff, CloudUpload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@shared/hooks/useAuth';
import { useLang } from '@shared/hooks/useLang';
import { onWaitingChange, sendWaiting, waitingCount } from '@shared/lib/attendanceQueue';

// Shows no-internet and waiting attendance, and sends the waiting attendance when the internet is back.
export const OfflineIndicator = () => {
  const { user } = useAuth();
  const { t } = useLang();
  const [online, setOnline] = useState(navigator.onLine);
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    if (!user) return;
    const count = () => setWaiting(waitingCount(user.id));
    const send = async () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine || !waitingCount(user.id)) return;
      const { sent, refused } = await sendWaiting(user.id);
      if (sent) toast.success(t('waiting_sent', { n: sent }));
      if (refused.length) toast.error(t('waiting_refused', { reason: refused[0] }));
    };
    const off = () => setOnline(false);
    count(); send();
    const stop = onWaitingChange(count);
    window.addEventListener('online', send);
    window.addEventListener('offline', off);
    return () => { stop(); window.removeEventListener('online', send); window.removeEventListener('offline', off); };
  }, [user, t]);

  if (online && !waiting) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-foreground px-4 py-2 text-sm font-semibold text-background">
      {online ? <CloudUpload className="h-4 w-4" aria-hidden /> : <WifiOff className="h-4 w-4" aria-hidden />}
      <span>{online ? t('waiting_n', { n: waiting }) : waiting ? t('offline_waiting', { n: waiting }) : t('offline_bar')}</span>
    </div>
  );
};
