import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Mic, Square } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet } from '@shared/components/app/Sheet';
import { Check, Choice, PickField, TextField } from '@shared/components/app/Field';
import { Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { Method, METHODS } from '@shared/components/fees/TakeFee';
import { Receipt, ReceiptRow } from '@shared/components/fees/Receipt';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { useSpeechRecognition } from '@shared/hooks/useSpeechRecognition';
import { supabase } from '@shared/integrations/supabase/client';
import { db, rpc } from '@shared/lib/rpc';
import { shrinkImage } from '@shared/lib/photo';
import { isMobile, mobile10, rupees, timeText, todayIn } from '@shared/lib/format';
import type { ScreenFrame } from './frame';

const blank = { first_name: '', middle_name: '', last_name: '', mobile: '', village: '', gender: '', dob: '', guardian_name: '', guardian_mobile: '', relation: 'father', consent: false, batch_id: '', fee_total: '', pay_now: '', method: 'cash' as Method, reference: '', instalments: '1' };
type Form = typeof blank;
interface BatchOption { id: string; name: string; start_time: string | null; capacity: number | null; courses: { fee_amount: number; name: string } | null }

const below18 = (dob: string) => { const d = new Date(`${todayIn()}T00:00:00`); d.setFullYear(d.getFullYear() - 18); return !dob || new Date(`${dob}T00:00:00`) > d; };

export function AdmitStudent({ Screen }: { Screen: ScreenFrame }) {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const enquiry = useSearchParams()[0].get('enquiry');
  const [f, setF] = useState<Form>(blank);
  const [photo, setPhoto] = useState<File | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState(false);
  const [receipt, setReceipt] = useState<{ row: ReceiptRow; student: string } | null>(null);
  const set = (k: keyof Form, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const batches = useQuery({ queryKey: ['batch-options'], queryFn: async () => { const { data, error } = await db.from('batches').select('id,name,start_time,capacity,courses(name,fee_amount)').eq('organization_id', me!.org_id).eq('is_active', true).order('start_time'); if (error) throw error; return data as unknown as BatchOption[]; } });
  const enq = useQuery({ queryKey: ['enquiry', enquiry], enabled: !!enquiry, queryFn: async () => { const { data, error } = await db.from('inquiries').select('personal_info,contact_info,family_info,student_id,interested_in').eq('id', enquiry).single(); if (error) throw error; return data; } });

  // The enquiry already has these details, so nobody types them again.
  useEffect(() => {
    if (!enq.data) return;
    const { personal_info: p, contact_info: c, family_info: g } = enq.data as { personal_info: Record<string, string>; contact_info: { mobile?: string; address?: { city?: string } }; family_info: Record<string, string> };
    setF((x) => ({ ...x, first_name: p?.first_name ?? '', middle_name: p?.middle_name ?? '', last_name: p?.last_name ?? '', gender: p?.gender ?? '', dob: p?.dob ?? '', mobile: c?.mobile ?? '', village: c?.address?.city ?? '', guardian_name: g?.father_name ?? '' }));
  }, [enq.data]);

  // Speak one time, AI fills the boxes, a person checks and saves.
  const speech = useSpeechRecognition({ language: lang === 'mr' ? 'mr-IN' : 'en-IN', continuous: true });
  const [filling, setFilling] = useState(false);
  useEffect(() => {
    if (speech.isListening || !speech.transcript) return;
    (async () => {
      setFilling(true);
      const { data, error } = await supabase.functions.invoke('ai-helper', { body: { action: 'admission', text: speech.transcript, lang, today: todayIn() } });
      setFilling(false);
      if (error || !data?.fields) { toast.error(data?.error === 'limit' ? t('ai_limit') : t('ai_not_ready')); return; }
      const ok = Object.entries(data.fields as Record<string, unknown>).filter(([k, v]) => k in blank && k !== 'consent' && typeof v === 'string' && v);
      setF((x) => ({ ...x, ...Object.fromEntries(ok) }));
      toast.success(t('ai_filled'));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.isListening]);

  const minor = below18(f.dob);
  const total = Number(f.fee_total) || 0, now = Number(f.pay_now) || 0;
  const errors: Partial<Record<keyof Form, string>> = {};
  if (!f.first_name.trim()) errors.first_name = t('needed');
  if (!isMobile(f.mobile)) errors.mobile = t('mobile_error');
  if (minor && !f.guardian_name.trim()) errors.guardian_name = t('needed');
  if (minor && !isMobile(f.guardian_mobile)) errors.guardian_mobile = t('mobile_error');
  if (minor && !f.consent) errors.consent = t('consent_needed');
  if (now > total) errors.pay_now = t('pay_more_error');
  if (f.dob && f.dob >= todayIn()) errors.dob = t('dob_error');
  const show = (k: keyof Form) => (tried ? errors[k] : undefined);
  const parts = Math.max(1, Number(f.instalments) || 1);

  const save = async (force = false) => {
    setTried(true);
    if (Object.keys(errors).length) { toast.error(t('check_boxes')); requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return; }
    setBusy(true);
    try {
      let photo_url = '';
      if (photo) {
        const path = `${me!.org_id}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage.from('student-photos').upload(path, await shrinkImage(photo), { contentType: 'image/jpeg' });
        if (error) toast.error(t('photo_failed')); else photo_url = path;
      }
      const r = await rpc<{ duplicate?: boolean; student_id: string; waiting: boolean; receipt_id: string | null }>('admit_student', { _d: { ...f, mobile: mobile10(f.mobile), guardian_mobile: mobile10(f.guardian_mobile), fee_total: total, pay_now: now, instalments: parts, photo_url, enquiry_id: enquiry, force } });
      if (r.duplicate) { setDup(true); return; }
      ['students', 'home', 'fee-list', 'receipts', 'batch'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(r.waiting ? t('admitted_waiting') : t('admitted'));
      const row = r.receipt_id ? (await rpc<ReceiptRow[]>('receipt_list', { _from: todayIn(), _to: todayIn(), _student: r.student_id }).catch(() => []))[0] : null;
      if (row) setReceipt({ row, student: r.student_id }); else navigate(`/students/${r.student_id}`, { replace: true });
    } catch (e) { toast.error(navigator.onLine ? (e as Error).message : t('no_internet_text')); } finally { setBusy(false); }
  };

  const card = 'space-y-4 rounded-tile bg-card p-4 lg:p-6';
  if (enquiry && enq.isLoading) return <Screen title={t('admit_student')} back><Loading /></Screen>;
  if (enquiry && enq.error) return <Screen title={t('admit_student')} back><Problem error={enq.error} retry={enq.refetch} /></Screen>;

  return (
    <Screen title={t('admit_student')} sub={enquiry ? t('from_enquiry') : t('admit_sub')} back>
      {speech.isSupported && (
        <section className="rounded-tile bg-tile-lilac p-4" aria-live="polite">
          <h2 className="text-base font-bold">{t('speak_admission')}</h2>
          <p className="mt-0.5 text-[15px]">{speech.isListening ? speech.transcript + speech.interimTranscript || t('ai_listening') : t('speak_admission_text')}</p>
          <Button variant="ink" className="mt-3" disabled={filling} onClick={speech.isListening ? speech.stopListening : speech.startListening}>{filling ? <Spin /> : speech.isListening ? <Square aria-hidden /> : <Mic aria-hidden />}{speech.isListening ? t('stop_fill') : t('speak')}</Button>
        </section>
      )}
      <form className="grid items-start gap-2.5 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-4" noValidate onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <div className="space-y-2.5 lg:space-y-4"><section className={card}>
          <h2 className="text-lg font-bold">{t('student')}</h2>
          <div className="flex items-center gap-3">
            <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-tile-sky">{preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <Camera aria-hidden />}</span>
            <label className="flex min-h-[44px] cursor-pointer items-center rounded-xl bg-background px-4 text-[15px] font-semibold focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">{photo ? t('change_photo') : t('add_photo')}<input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label={t('first_name')} autoComplete="off" value={f.first_name} onChange={(e) => set('first_name', e.target.value)} error={show('first_name')} />
            <TextField label={t('middle_name')} autoComplete="off" value={f.middle_name} onChange={(e) => set('middle_name', e.target.value)} />
            <TextField label={t('last_name')} autoComplete="off" value={f.last_name} onChange={(e) => set('last_name', e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            <TextField label={t('mobile')} type="tel" inputMode="numeric" autoComplete="off" value={f.mobile} onChange={(e) => set('mobile', e.target.value)} error={show('mobile')} />
            <TextField label={t('village')} autoComplete="off" value={f.village} onChange={(e) => set('village', e.target.value)} />
            <TextField label={t('dob')} type="date" max={todayIn()} value={f.dob} onChange={(e) => set('dob', e.target.value)} error={show('dob')} />
            <PickField label={t('gender')} value={f.gender} onChange={(e) => set('gender', e.target.value)}><option value="">{t('choose')}</option><option value="male">{t('male')}</option><option value="female">{t('female')}</option><option value="other">{t('other')}</option></PickField>
          </div>
        </section>

        <section className={card}>
          <div><h2 className="text-lg font-bold">{t('guardian')}</h2><p className="text-sm text-muted-foreground">{minor ? t('guardian_needed') : t('guardian_optional')}</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t('guardian_name')} autoComplete="off" value={f.guardian_name} onChange={(e) => set('guardian_name', e.target.value)} error={show('guardian_name')} />
            <TextField label={t('guardian_mobile')} type="tel" inputMode="numeric" autoComplete="off" value={f.guardian_mobile} onChange={(e) => set('guardian_mobile', e.target.value)} error={show('guardian_mobile')} />
          </div>
          {isMobile(f.mobile) && !f.guardian_mobile && <Button type="button" variant="secondary" size="sm" onClick={() => set('guardian_mobile', f.mobile)}>{t('same_mobile')}</Button>}
          <PickField label={t('relation')} value={f.relation} onChange={(e) => set('relation', e.target.value)}>{(['father', 'mother', 'guardian', 'spouse'] as const).map((r) => <option key={r} value={r}>{t(`rel_${r}`)}</option>)}</PickField>
          <Check label={t('consent')} hint={t('consent_text')} checked={f.consent} onChange={(v) => set('consent', v)} />
          {show('consent') && <p className="text-sm font-medium text-destructive">{errors.consent}</p>}
        </section></div>

        <div className="space-y-2.5 lg:sticky lg:top-6 lg:space-y-4"><section className={card}>
          <h2 className="text-lg font-bold">{t('batch_and_fee')}</h2>
          <PickField label={t('batch')} value={f.batch_id} onChange={(e) => { const b = batches.data?.find((x) => x.id === e.target.value); setF((x) => ({ ...x, batch_id: e.target.value, fee_total: b?.courses?.fee_amount ? String(b.courses.fee_amount) : x.fee_total })); }} hint={batches.data && !batches.data.length ? t('no_batches_hint') : undefined}>
            <option value="">{t('later')}</option>{batches.data?.map((b) => <option key={b.id} value={b.id}>{[b.name, timeText(b.start_time?.slice(0, 5)), b.courses?.name].filter(Boolean).join(', ')}</option>)}
          </PickField>
          <div className="grid grid-cols-2 gap-3">
            <TextField label={t('fee_total')} type="number" inputMode="decimal" min={0} value={f.fee_total} onChange={(e) => set('fee_total', e.target.value)} />
            <TextField label={t('pay_now')} type="number" inputMode="decimal" min={0} max={total} value={f.pay_now} onChange={(e) => set('pay_now', e.target.value)} error={errors.pay_now} />
          </div>
          {now > 0 && <div className="[&_button[aria-checked=false]]:bg-background"><Choice label={t('paid_by')} value={f.method} onChange={(v) => set('method', v)} options={METHODS.map((m) => ({ value: m, label: t(`method_${m}`) }))} /></div>}
          {now > 0 && f.method !== 'cash' && <TextField label={t('reference')} value={f.reference} onChange={(e) => set('reference', e.target.value)} />}
          {total > now && <PickField label={t('rest_in')} value={f.instalments} onChange={(e) => set('instalments', e.target.value)} hint={t('rest_hint', { rest: rupees(total - now), part: rupees(Math.ceil((total - now) / parts)) })}>{[1, 2, 3, 4, 6].map((n) => <option key={n} value={n}>{t(n === 1 ? 'one_part' : 'n_parts', { n })}</option>)}</PickField>}
        </section>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Spin />}{now > 0 ? t('admit_and_take', { amount: rupees(now) }) : t('admit')}</Button></div>
      </form>

      {dup && <Sheet open onClose={() => setDup(false)} title={t('dup_title')} text={t('dup_text', { name: f.first_name, mobile: f.mobile })}>
        <div className="flex flex-wrap gap-2"><Button onClick={() => navigate('/students')}>{t('see_students')}</Button><Button variant="secondary" onClick={() => { setDup(false); save(true); }}>{t('admit_anyway')}</Button></div>
      </Sheet>}
      {receipt && <Receipt row={receipt.row} onClose={() => navigate(`/students/${receipt.student}`, { replace: true })} />}
    </Screen>
  );
}
