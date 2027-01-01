import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { TextField } from '@shared/components/app/Field';
import { Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useAuth } from '@shared/hooks/useAuth';
import { useLang } from '@shared/hooks/useLang';
import { supabase } from '@shared/integrations/supabase/client';

// First login with a password made by the owner, or after "forgot password".
const SetPassword = () => {
  const { t } = useLang();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: a, data: { temp_password: false } });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(t('password_saved')); navigate('/', { replace: true });
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <form className="w-full max-w-md space-y-4 rounded-tile bg-card p-5" onSubmit={(e) => { e.preventDefault(); if (a.length >= 8 && a === b && !busy) save(); }}>
        <div><h1 className="text-2xl font-bold">{t('new_password')}</h1><p className="text-[15px] text-muted-foreground">{!loading && !user ? t('link_expired') : t('new_password_text')}</p></div>
        <TextField label={t('new_password')} type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} hint={t('password_hint')} />
        <TextField label={t('again_password')} type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} error={b && a !== b ? t('password_differ') : undefined} />
        <Button type="submit" size="lg" className="w-full" disabled={busy || !user || a.length < 8 || a !== b}>{busy && <Spin />}{t('save')}</Button>
      </form>
    </main>
  );
};
export default SetPassword;
