import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Screen } from '@/components/app/Screen';
import { Sheet } from '@shared/components/app/Sheet';
import { TextField } from '@shared/components/app/Field';
import { Empty, Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { FeeTypeFormDialog } from '@/components/fees/FeeTypeFormDialog';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { db, rpc } from '@shared/lib/rpc';
import { rupees, todayIn } from '@shared/lib/format';
import type { FeeType, FeeTypeFormData } from '@/types/database';

// Fee names, adding one fee to a student, and the start of the receipt number.
const FeeSetup = () => {
  const { t } = useLang();
  const { user } = useAuth();
  const { me } = useInstitute();
  const qc = useQueryClient();
  const [edit, setEdit] = useState<FeeType | 'new' | null>(null);
  const [give, setGive] = useState<FeeType | null>(null);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIn());
  const [prefix, setPrefix] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const types = useQuery({ queryKey: ['fee-types'], queryFn: async () => { const { data, error } = await db.from('fee_types').select('*').eq('organization_id', me!.org_id).eq('is_active', true).order('name'); if (error) throw error; return data as FeeType[]; } });
  const found = useQuery({ queryKey: ['pick-student', q], enabled: !!give && q.trim().length > 1 && !picked, queryFn: () => rpc<{ rows: { id: string; name: string; mobile: string }[] }>('search_students', { _q: q, _limit: 8 }) });

  const saveType = async (d: FeeTypeFormData) => {
    const r = edit === 'new' ? await db.from('fee_types').insert({ ...d, organization_id: me!.org_id, created_by: user!.id }) : await db.from('fee_types').update({ ...d }).eq('id', (edit as FeeType).id);
    if (r.error) { toast.error(r.error.message); throw r.error; }
    toast.success(t('saved')); setEdit(null); qc.invalidateQueries({ queryKey: ['fee-types'] });
  };
  const hide = async (f: FeeType) => {
    const { error } = await db.from('fee_types').update({ is_active: false }).eq('id', f.id);
    if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ['fee-types'] });
  };
  const giveFee = async () => {
    setBusy(true);
    const { error } = await db.from('fees').insert({ organization_id: me!.org_id, student_id: picked!.id, fee_type_id: give!.id, amount: Number(amount), due_date: date, created_by: user!.id });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(t('fee_added', { name: picked!.name })); setGive(null); setPicked(null); setQ('');
    qc.invalidateQueries({ queryKey: ['fee-list'] });
  };
  const savePrefix = async () => {
    const { error } = await db.from('organizations').update({ receipt_prefix: prefix!.trim() }).eq('id', me!.org_id);
    if (error) toast.error(error.message); else { toast.success(t('saved')); setPrefix(null); qc.invalidateQueries({ queryKey: ['my-context'] }); }
  };

  return (
    <Screen title={t('fee_setup')} back="/fees" action={<Button onClick={() => setEdit('new')}>{t('add')}</Button>}>
      {types.isLoading ? <Loading /> : types.error ? <Problem error={types.error} retry={types.refetch} /> : !types.data?.length ? <Empty title={t('no_fee_types')} text={t('no_fee_types_text')} /> : <div className="grid gap-2.5 md:grid-cols-2 lg:gap-3.5 xl:grid-cols-3">{types.data.map((f) => (
        <article key={f.id} className="rounded-tile bg-card p-4">
          <div className="flex items-baseline justify-between gap-3"><h2 className="text-base font-semibold">{f.name}</h2><span className="text-base font-bold">{rupees(f.default_amount)}</span></div>
          <div className="mt-2.5 flex gap-2"><Button variant="ink" size="sm" onClick={() => { setGive(f); setAmount(String(f.default_amount)); }}>{t('give_to_student')}</Button><Button variant="secondary" size="sm" onClick={() => setEdit(f)}>{t('edit')}</Button><Button variant="ghost" size="sm" className="ml-auto" onClick={() => hide(f)}>{t('hide')}</Button></div>
        </article>
      ))}</div>}
      {me?.role === 'org_admin' && (
        <section className="max-w-2xl space-y-3 rounded-tile bg-card p-4 lg:p-6">
          <TextField label={t('receipt_start')} hint={t('receipt_start_hint', { example: `${prefix ?? me.receipt_prefix ?? ''}2026-27/00001` })} maxLength={12} value={prefix ?? me.receipt_prefix ?? ''} onChange={(e) => setPrefix(e.target.value)} />
          <Button disabled={prefix === null} onClick={savePrefix}>{t('save')}</Button>
        </section>
      )}
      <FeeTypeFormDialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} feeType={edit === 'new' ? null : edit} onSubmit={saveType} />
      {give && (
        <Sheet open onClose={() => { setGive(null); setPicked(null); setQ(''); }} title={give.name} text={t('give_to_student')}>
          <div className="space-y-4">
            <TextField label={t('student')} value={picked?.name ?? q} onChange={(e) => { setPicked(null); setQ(e.target.value); }} placeholder={t('search_name_mobile')} />
            {!picked && found.data && <ul className="space-y-1.5">{found.data.rows.map((s) => <li key={s.id}><button type="button" className="min-h-[48px] w-full rounded-2xl bg-background px-4 text-left text-[15px] font-semibold" onClick={() => setPicked(s)}>{s.name} <span className="font-normal text-muted-foreground">{s.mobile}</span></button></li>)}{!found.data.rows.length && <li className="text-[15px] text-muted-foreground">{t('nothing_found')}</li>}</ul>}
            <div className="grid grid-cols-2 gap-3"><TextField label={t('amount')} type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} /><TextField label={t('due_date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <Button size="lg" className="w-full" disabled={!picked || !(Number(amount) > 0) || busy} onClick={giveFee}>{busy && <Spin />}{t('save')}</Button>
          </div>
        </Sheet>
      )}
    </Screen>
  );
};
export default FeeSetup;
