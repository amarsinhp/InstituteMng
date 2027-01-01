import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaField, TextField } from '@shared/components/app/Field';
import { Empty, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { Key, useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { APP_NAME } from '@shared/config/app';

// A new institute asks to join. The platform owner calls, checks and adds it.
const Register = () => {
  const { t } = useLang();
  const [f, setF] = useState({ _name: '', _owner: '', _mobile: '', _email: '', _village: '', _note: '', _trap: '' });
  const [state, setState] = useState<'open' | 'busy' | 'done'>('open');
  const [error, setError] = useState<Key | null>(null);
  const x = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF((y) => ({ ...y, [k]: e.target.value })) });
  const send = async () => {
    setState('busy'); setError(null);
    try {
      const r = await rpc<string>('request_institute', f);
      if (r === 'ok') { setState('done'); return; }
      setError(({ mobile: 'mobile_error', name: 'check_boxes', busy: 'try_later' } as Record<string, Key>)[r] ?? 'problem');
    } catch { setError('no_internet_text'); }
    setState('open');
  };
  return (
    <main className="mx-auto min-h-screen max-w-lg bg-background p-4 pt-8">
      {state === 'done' ? <Empty title={t('request_done')} text={t('request_done_text')}><Button asChild><Link to="/">{t('back')}</Link></Button></Empty> : (
        <form className="space-y-4 rounded-tile bg-card p-5" onSubmit={(e) => { e.preventDefault(); if (state === 'open') send(); }}>
          <div><h1 className="text-2xl font-bold">{t('new_institute')}</h1><p className="text-[15px] text-muted-foreground">{t('request_text', { app: APP_NAME })}</p></div>
          <TextField label={t('institute_name')} required {...x('_name')} /><TextField label={t('owner_name')} required {...x('_owner')} />
          <TextField label={t('mobile')} type="tel" required {...x('_mobile')} /><TextField label={t('email')} type="email" {...x('_email')} /><TextField label={t('village')} {...x('_village')} /><AreaField label={t('your_question')} {...x('_note')} />
          <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" {...x('_trap')} />
          {error && <p role="alert" className="rounded-2xl bg-tile-rose p-3.5 text-[15px] font-medium">{t(error)}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={state === 'busy'}>{state === 'busy' && <Spin />}{t('send')}</Button>
          <Button asChild variant="ghost" className="w-full"><Link to="/">{t('back')}</Link></Button>
        </form>
      )}
    </main>
  );
};
export default Register;
