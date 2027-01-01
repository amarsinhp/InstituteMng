import { ReactNode, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { TextField } from '@shared/components/app/Field';
import { Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useAuth } from '@shared/hooks/useAuth';
import { useLang } from '@shared/hooks/useLang';
import { supabase } from '@shared/integrations/supabase/client';
import { brandInitials } from '@shared/lib/format';
import { hereUrl } from '@shared/lib/place';
import { cn } from '@shared/lib/utils';

interface Props { name: string; short?: string; label?: string; text: string; logo?: string | null; home: string; dark?: boolean; children?: ReactNode }

// Login of all three portals. Accounts are made by the owner or the platform owner, so open sign-up is closed.
export function LoginBox({ name, short = name, label, text, logo, home, dark, children }: Props) {
  const { t, lang, setLang } = useLang();
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const wanted = useSearchParams()[0].get('next');
  // Only a page of this portal, never another site.
  const next = wanted && /^\/(?![/\\])/.test(wanted) ? wanted : home;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => { if (user) navigate(next, { replace: true }); }, [user, navigate, next]);

  const submit = async () => {
    setBusy(true); setError('');
    const { error } = await signIn(email.trim(), password);
    setBusy(false);
    if (error) setError(!navigator.onLine || /fetch|network/i.test(error.message) ? t('no_internet_text') : /invalid/i.test(error.message) ? t('login_wrong') : error.message);
  };
  const forgot = async () => {
    setError(''); setSent(false);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError(t('email_first')); return; }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: hereUrl('/set-password') });
    setBusy(false);
    if (error) setError(error.message); else { setSent(true); toast.success(t('reset_sent')); }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-3 lg:grid lg:max-w-5xl lg:grid-cols-2 lg:gap-4 lg:space-y-0">
        <div className={cn('rounded-tile p-6 lg:flex lg:min-h-[32rem] lg:flex-col lg:justify-end lg:p-10', dark ? 'bg-foreground text-background' : 'bg-primary text-primary-foreground')}>
          {logo ? <img src={logo} alt="" className="h-14 w-14 rounded-2xl bg-card object-contain" /> : <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-xl font-bold text-primary">{brandInitials(short)}</span>}
          {label && <p className="mt-5 text-base font-semibold">{label}</p>}
          <h1 className={cn('text-[28px] font-bold leading-tight lg:text-[44px]', !label && 'mt-5')}>{name}</h1>
          <p className="mt-1 text-base font-medium">{text}</p>
        </div>
        <form className="space-y-4 rounded-tile bg-card p-5 lg:flex lg:flex-col lg:justify-center lg:p-10" onSubmit={(e) => { e.preventDefault(); if (!busy) submit(); }}>
          <TextField label={t('email')} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField label={t('password')} type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <label className="flex items-center gap-2.5 text-[15px] font-medium"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="h-6 w-6 accent-[hsl(var(--primary))]" />{t('show_password')}</label>
          {error && <p role="alert" className="rounded-2xl bg-tile-rose p-3.5 text-[15px] font-medium">{error}</p>}
          {sent && <p role="status" className="rounded-2xl bg-tile-lime p-3.5 text-[15px] font-medium">{t('reset_sent')} {t('reset_no_mail')}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Spin />}{t('login')}</Button>
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={forgot}>{t('forgot')}</Button>
        </form>
        <div className="flex items-center justify-between px-1 text-[15px] lg:col-span-2 font-semibold">
          {children || <span />}
          <button type="button" className="py-2" onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}>{lang === 'en' ? 'मराठी' : 'English'}</button>
        </div>
      </div>
    </main>
  );
}
