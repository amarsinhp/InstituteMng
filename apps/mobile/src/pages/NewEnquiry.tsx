import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Screen } from '@/components/Screen';
import { Choice, TextField } from '@shared/components/app/Field';
import { Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { isMobile } from '@shared/lib/format';
import { db } from '@shared/lib/rpc';
import { addEnquiry, inDays } from './enquiry';

export function CallOn({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useLang();
  return <div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('call_again')}</p><div className="[&_button[aria-checked=false]]:bg-background"><Choice<string> label={t('call_again')} value={value} onChange={onChange} options={[{ value: inDays(1), label: t('tomorrow') }, { value: inDays(3), label: t('in_days', { n: 3 }) }, { value: inDays(7), label: t('in_days', { n: 7 }) }, { value: '', label: t('no_call') }]} /></div></div>;
}

// A person walked in or phoned. Name and mobile are enough.
const NewEnquiry = () => {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: '', mobile: '', village: '', course: '', note: '', call_on: inDays(1) });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const courses = useQuery({ queryKey: ['course-names'], queryFn: async () => { const { data, error } = await db.from('courses').select('name,name_mr').eq('organization_id', me!.org_id).eq('is_active', true).order('name'); if (error) throw error; return data as { name: string; name_mr: string | null }[]; } }).data ?? [];
  const x = (k: 'name' | 'mobile' | 'village' | 'note') => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const bad = { name: f.name.trim().length < 2, mobile: !isMobile(f.mobile) };
  const save = async () => {
    setTried(true);
    if (bad.name || bad.mobile) return;
    setBusy(true);
    try {
      await addEnquiry(me!.org_id!, user!.id, f);
      ['home', 'enquiries'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(t('enquiry_saved')); navigate('/inquiries', { replace: true });
    } catch (e) { toast.error(navigator.onLine ? (e as Error).message : t('no_internet_text')); setBusy(false); }
  };
  return (
    <Screen title={t('new_enquiry')} back>
      <form noValidate className="space-y-5 rounded-tile bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <TextField label={t('full_name')} autoComplete="off" {...x('name')} error={tried && bad.name ? t('needed') : undefined} />
        <TextField label={t('mobile')} type="tel" inputMode="numeric" autoComplete="off" {...x('mobile')} error={tried && bad.mobile ? t('mobile_error') : undefined} />
        {courses.length > 0 && <div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('course')}</p><div className="[&_button[aria-checked=false]]:bg-background"><Choice<string> label={t('course')} value={f.course} onChange={(v) => setF({ ...f, course: f.course === v ? '' : v })} options={courses.map((c) => ({ value: c.name, label: lang === 'mr' ? c.name_mr || c.name : c.name }))} /></div></div>}
        <TextField label={t('village')} autoComplete="off" {...x('village')} />
        <TextField label={t('note')} autoComplete="off" {...x('note')} />
        <CallOn value={f.call_on} onChange={(call_on) => setF({ ...f, call_on })} />
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Spin />}{t('save')}</Button>
      </form>
    </Screen>
  );
};
export default NewEnquiry;
