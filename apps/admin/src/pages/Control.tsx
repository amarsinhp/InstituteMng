import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Sheet } from '@shared/components/app/Sheet';
import { AreaField, PickField, TextField } from '@shared/components/app/Field';
import { Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { LoginMade } from '@shared/components/app/LoginMade';
import { useLang } from '@shared/hooks/useLang';
import { supabase } from '@shared/integrations/supabase/client';
import { db, rpc } from '@shared/lib/rpc';
import { dateText } from '@shared/lib/format';
import type { Plan, Status } from './Institutes';

interface Org { id: string; name: string; owner_name: string; email: string; subscription_status: Status; subscription_plan: Plan; max_students: number; trial_ends_at: string | null; subscription_ends_at: string | null; approved_at: string | null }
interface Numbers { students: number; team: number; batches: number; enquiries_30_days: number; ai_30_days: number; last_used: string | null; owners: { id: string; name: string | null; email: string; last_login: string | null }[] }
const card = 'space-y-3 rounded-tile bg-card p-4 lg:p-6';

// Plan, pause and start, use in numbers, and owner logins of one institute.
export function Control({ org, portal, onChange }: { org: Org; portal: string; onChange: () => void }) {
  const { t, lang } = useLang();
  const trial = org.subscription_plan === 'trial';
  const ends = (plan: Plan) => ((plan === 'trial' ? org.trial_ends_at : org.subscription_ends_at) ?? '').slice(0, 10);
  const [f, setF] = useState({ plan: org.subscription_plan, max: String(org.max_students), ends: ends(org.subscription_plan) });
  const [busy, setBusy] = useState('');
  const [pause, setPause] = useState(false);
  const [reason, setReason] = useState('');
  const [reset, setReset] = useState<Numbers['owners'][number] | null>(null);
  const [made, setMade] = useState<{ email: string; password: string | null } | null>(null);
  const use = useQuery({ queryKey: ['admin-numbers', org.id], refetchOnMount: 'always', queryFn: () => rpc<Numbers>('admin_institute_numbers', { _org: org.id }) });
  const status = org.subscription_status;

  const save = async (key: string, change: Record<string, unknown>) => {
    setBusy(key);
    const { data, error } = await db.from('organizations').update(change).eq('id', org.id).select('id');
    setBusy('');
    if (error || !data?.length) { toast.error(error?.message ?? t('problem')); return; }
    toast.success(t('saved')); setPause(false); setReason(''); onChange();
  };
  const login = async (body: Record<string, unknown>, email: string) => {
    setBusy('login');
    const { data, error } = await supabase.functions.invoke('team-member', { body: { organization_id: org.id, ...body } });
    setBusy(''); setReset(null);
    if (error || !data?.ok) { toast.error(data?.error || t('team_not_ready')); return; }
    setMade({ email, password: data.password }); use.refetch();
  };

  return (
    <>
      {status !== 'approved' && <section className="space-y-3 rounded-tile bg-tile-rose p-4"><h2 className="text-lg font-bold">{t(status === 'pending' ? 'inst_waiting' : 'inst_paused')}</h2><p className="text-[15px]">{t(status === 'pending' ? 'inst_waiting_text' : 'inst_paused_text')}</p>
        <Button disabled={!!busy} onClick={() => save('start', { subscription_status: 'approved', is_active: true, rejection_reason: null, approved_at: org.approved_at ?? new Date().toISOString() })}>{busy === 'start' && <Spin />}{t(status === 'pending' ? 'approve' : 'start_again')}</Button></section>}

      <section className={card}><h2 className="text-lg font-bold">{t('in_use')}</h2>
        {use.isLoading ? <Loading rows={1} /> : use.error || !use.data ? <Problem error={use.error} retry={use.refetch} /> : <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{([['nav_students', `${use.data.students} / ${org.max_students}`], ['nav_team', use.data.team], ['batches_n', use.data.batches], ['enquiries_month', use.data.enquiries_30_days], ['ai_month', use.data.ai_30_days], ['last_used', use.data.last_used ? dateText(use.data.last_used, lang) : t('never')]] as const).map(([k, v]) => <div key={k} className="rounded-2xl bg-background p-3"><dt className="text-sm text-muted-foreground">{t(k)}</dt><dd className="text-lg font-bold">{v}</dd></div>)}</dl></>}
      </section>

      <section className={card}><h2 className="text-lg font-bold">{t('plan')}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <PickField label={t('plan')} value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value as Plan, ends: ends(e.target.value as Plan) })}>{(['trial', 'basic', 'pro', 'enterprise'] as const).map((p) => <option key={p} value={p}>{t(`plan_${p}`)}</option>)}</PickField>
          <TextField label={t('student_limit')} type="number" min={1} value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} />
          <TextField label={t('valid_till')} type="date" value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} />
        </div>
        <div className="flex flex-wrap gap-2"><Button disabled={!!busy || !(Number(f.max) > 0) || (f.plan === org.subscription_plan && Number(f.max) === org.max_students && f.ends === ends(f.plan))}
          onClick={() => save('plan', { subscription_plan: f.plan, max_students: Math.floor(Number(f.max)), [f.plan === 'trial' ? 'trial_ends_at' : 'subscription_ends_at']: f.ends ? `${f.ends}T23:59:59+05:30` : null })}>{busy === 'plan' && <Spin />}{t('save')}</Button>
          {status === 'approved' && <Button variant="ghost" className="text-destructive" onClick={() => setPause(true)}>{t('pause_institute')}</Button>}</div>
        {trial && <p className="text-sm text-muted-foreground">{t('end_date_note')}</p>}
      </section>

      <section className={card}><h2 className="text-lg font-bold">{t('owner_login')}</h2>
        {use.data?.owners.map((o) => <div key={o.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-background p-3 pl-4"><span className="min-w-[12rem] flex-1 text-[15px]"><b>{o.name || o.email}</b><br /><span className="break-all text-muted-foreground">{o.email}</span></span><Button size="sm" variant="secondary" onClick={() => setReset(o)}>{t('make_new_password')}</Button></div>)}
        {use.data && !use.data.owners.length && <><p className="text-[15px] text-muted-foreground">{t('owner_no_login', { email: org.email })}</p><Button disabled={!!busy} onClick={() => login({ name: org.owner_name, email: org.email, role: 'org_admin' }, org.email)}>{busy === 'login' && <Spin />}{t('make_login')}</Button></>}
      </section>

      {pause && <Sheet open onClose={() => setPause(false)} title={t('pause_institute')} text={t('pause_text', { name: org.name })}><AreaField label={t('reason')} value={reason} onChange={(e) => setReason(e.target.value)} /><Button size="lg" variant="destructive" className="mt-4 w-full" disabled={!!busy || reason.trim().length < 3} onClick={() => save('pause', { subscription_status: 'suspended', rejection_reason: reason.trim() })}>{busy === 'pause' && <Spin />}{t('pause_institute')}</Button></Sheet>}
      {reset && <Sheet open onClose={() => setReset(null)} title={t('make_new_password')} text={t('new_password_for', { name: reset.name || reset.email })}><Button size="lg" className="w-full" disabled={!!busy} onClick={() => login({ action: 'reset', user_id: reset.id }, reset.email)}>{busy === 'login' && <Spin />}{t('make_new_password')}</Button></Sheet>}
      {made && <LoginMade {...made} link={portal} onClose={() => setMade(null)} />}
    </>
  );
}
