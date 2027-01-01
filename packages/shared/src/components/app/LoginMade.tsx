import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet } from '@shared/components/app/Sheet';
import { Button } from '@shared/components/ui/button';
import { useLang } from '@shared/hooks/useLang';

// Shows a new login one time, so the owner can send it.
export function LoginMade({ email, password, link, onClose }: { email: string; password: string | null; link: string; onClose: () => void }) {
  const { t } = useLang();
  const text = `${link}\n${email}\n${password}`;
  return (
    <Sheet open onClose={onClose} title={t('login_made')} text={password ? t('login_made_text') : t('login_old_text')}>
      {password && <><dl className="space-y-2 rounded-2xl bg-background p-4 text-base"><div><dt className="text-sm text-muted-foreground">{t('email')}</dt><dd className="font-semibold">{email}</dd></div><div><dt className="text-sm text-muted-foreground">{t('first_password')}</dt><dd className="font-mono text-xl font-bold">{password}</dd></div></dl>
        <Button className="mt-4 w-full" variant="ink" onClick={() => navigator.clipboard.writeText(text).then(() => toast.success(t('copied')))}><Copy aria-hidden />{t('copy')}</Button></>}
    </Sheet>
  );
}
