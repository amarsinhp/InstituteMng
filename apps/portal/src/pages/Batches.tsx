import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Screen } from '@/components/app/Screen';
import { Sheet } from '@shared/components/app/Sheet';
import { AreaField, Check, Choice, PickField, TextField } from '@shared/components/app/Field';
import { Empty, Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { Key, useLang } from '@shared/hooks/useLang';
import { db } from '@shared/lib/rpc';
import { rupees, timeText } from '@shared/lib/format';
import { cn } from '@shared/lib/utils';
import { needsCode } from '@shared/components/setup/form';

export interface Course { id: string; name: string; name_mr: string | null; description: string | null; description_mr: string | null; duration_text: string | null; fee_amount: number; catalog_id: string | null; show_on_website: boolean; center_code: string | null; center_code_ok: boolean; is_active: boolean }
export interface Batch { id: string; name: string; course_id: string; room: string | null; days_of_week: number[]; start_time: string | null; end_time: string | null; start_date: string | null; end_date: string | null; capacity: number | null; is_active: boolean; enrollments?: { count: number }[] }
interface Ready { id: string; code: string; name: string; name_mr: string | null; description: string | null; description_mr: string | null; duration_text: string | null; needs_center_code: boolean; sort_order: number }
const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]));

export function BatchForm({ batch, courses, onClose }: { batch: Batch | null; courses: Course[]; onClose: () => void }) {
  const { t } = useLang();
  const { me } = useInstitute();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: batch?.name ?? '', course_id: batch?.course_id ?? courses[0]?.id ?? '', room: batch?.room ?? '', start_time: batch?.start_time?.slice(0, 5) ?? '', end_time: batch?.end_time?.slice(0, 5) ?? '', start_date: batch?.start_date ?? '', end_date: batch?.end_date ?? '', capacity: batch?.capacity ? String(batch.capacity) : '', days_of_week: batch?.days_of_week ?? [1, 2, 3, 4, 5, 6] });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string | number[]) => setF((x) => ({ ...x, [k]: v }));
  const badTime = !!f.start_time && !!f.end_time && f.end_time <= f.start_time;
  const badDate = !!f.start_date && !!f.end_date && f.end_date < f.start_date;
  const course = courses.find((c) => c.id === f.course_id);

  const save = async () => {
    setBusy(true);
    const row = { ...clean(f), name: f.name.trim() || [course?.name, timeText(f.start_time)].filter(Boolean).join(' '), capacity: f.capacity ? Number(f.capacity) : null };
    const { error } = batch ? await db.from('batches').update(row).eq('id', batch.id) : await db.from('batches').insert({ ...row, organization_id: me!.org_id });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(t('saved'));
    ['batches', 'batch', 'home', 'batch-options'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={batch ? t('edit_batch') : t('make_batch')}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy && !badTime && !badDate) save(); }}>
        <PickField label={t('course')} required value={f.course_id} onChange={(e) => set('course_id', e.target.value)}>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</PickField>
        <div className="grid grid-cols-2 gap-3">
          <TextField label={t('starts')} type="time" value={f.start_time} onChange={(e) => set('start_time', e.target.value)} />
          <TextField label={t('ends')} type="time" value={f.end_time} onChange={(e) => set('end_time', e.target.value)} error={badTime ? t('time_error') : undefined} />
        </div>
        <fieldset><legend className="mb-1.5 text-[15px] font-semibold">{t('days')}</legend><div className="grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => { const on = f.days_of_week.includes(d); return <button key={d} type="button" aria-pressed={on} onClick={() => set('days_of_week', on ? f.days_of_week.filter((x) => x !== d) : [...f.days_of_week, d])} className={cn('min-h-[46px] rounded-xl text-sm font-semibold', on ? 'bg-foreground text-background' : 'bg-background')}>{t(`day_${d}` as Key)}</button>; })}
        </div></fieldset>
        <div className="grid grid-cols-2 gap-3">
          <TextField label={t('seats')} type="number" min={1} inputMode="numeric" hint={t('seats_hint')} value={f.capacity} onChange={(e) => set('capacity', e.target.value)} />
          <TextField label={t('room')} value={f.room} onChange={(e) => set('room', e.target.value)} />
          <TextField label={t('from_date')} type="date" value={f.start_date} onChange={(e) => set('start_date', e.target.value)} />
          <TextField label={t('to_date')} type="date" value={f.end_date} onChange={(e) => set('end_date', e.target.value)} error={badDate ? t('date_error') : undefined} />
        </div>
        <TextField label={t('batch_name')} hint={t('batch_name_hint')} value={f.name} onChange={(e) => set('name', e.target.value)} />
        <Button type="submit" size="lg" className="w-full" disabled={busy || !f.course_id}>{busy && <Spin />}{t('save')}</Button>
      </form>
    </Sheet>
  );
}

function CourseForm({ course, onClose }: { course: Course | 'new'; onClose: () => void }) {
  const { t } = useLang();
  const { me } = useInstitute();
  const qc = useQueryClient();
  const c = course === 'new' ? null : course;
  const [f, setF] = useState({ name: c?.name ?? '', name_mr: c?.name_mr ?? '', duration_text: c?.duration_text ?? '', fee_amount: String(c?.fee_amount ?? ''), description: c?.description ?? '', description_mr: c?.description_mr ?? '', center_code: c?.center_code ?? '' });
  const [web, setWeb] = useState(c?.show_on_website ?? true);
  const [busy, setBusy] = useState(false);
  const save = async (extra: Partial<Course> = {}) => {
    setBusy(true);
    const row = { ...clean(f), fee_amount: Number(f.fee_amount) || 0, show_on_website: web, ...extra };
    const { error } = c ? await db.from('courses').update(row).eq('id', c.id) : await db.from('courses').insert({ ...row, organization_id: me!.org_id });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(t('saved')); qc.invalidateQueries({ queryKey: ['courses'] }); onClose();
  };
  const x = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF((y) => ({ ...y, [k]: e.target.value })) });
  return (
    <Sheet open onClose={onClose} title={c ? c.name : t('own_course')}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <TextField label={t('course_name')} required {...x('name')} />
        <div className="grid grid-cols-2 gap-3"><TextField label={t('fee_total')} type="number" min={0} {...x('fee_amount')} /><TextField label={t('duration')} {...x('duration_text')} /></div>
        <AreaField label={t('about_course')} {...x('description')} />
        <TextField label={t('course_name_mr')} {...x('name_mr')} />
        <AreaField label={t('about_course_mr')} {...x('description_mr')} />
        {needsCode(f.name) && <TextField label={t('center_code')} hint={c?.center_code_ok ? t('center_code_ok') : t('center_code_hint')} {...x('center_code')} />}
        <Check label={t('show_on_website')} checked={web} onChange={setWeb} />
        <Button type="submit" size="lg" className="w-full" disabled={busy || !f.name.trim()}>{busy && <Spin />}{t('save')}</Button>
        {c && <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => save({ is_active: false })}>{t('close_course')}</Button>}
      </form>
    </Sheet>
  );
}

const Batches = () => {
  const { t, lang } = useLang();
  const { me, isManager } = useInstitute();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'batches' | 'courses'>('batches');
  const [batchForm, setBatchForm] = useState(false);
  const [course, setCourse] = useState<Course | 'new' | null>(null);
  const [readyOpen, setReadyOpen] = useState(false);
  const batches = useQuery({ queryKey: ['batches'], refetchOnMount: 'always', queryFn: async () => { const { data, error } = await db.from('batches').select('*,enrollments(count)').eq('organization_id', me!.org_id).eq('is_active', true).eq('enrollments.status', 'active').order('start_time'); if (error) throw error; return data as Batch[]; } });
  const courses = useQuery({ queryKey: ['courses'], queryFn: async () => { const { data, error } = await db.from('courses').select('*').eq('organization_id', me!.org_id).eq('is_active', true).order('sort_order').order('name'); if (error) throw error; return data as Course[]; } });
  const ready = useQuery({ queryKey: ['catalog'], enabled: readyOpen, queryFn: async () => { const { data, error } = await db.from('course_catalog').select('*').eq('is_active', true).order('sort_order'); if (error) throw error; return data as Ready[]; } });

  const addReady = async (r: Ready) => {
    const { error } = await db.from('courses').insert({ organization_id: me!.org_id, catalog_id: r.id, name: r.name, name_mr: r.name_mr, description: r.description, description_mr: r.description_mr, duration_text: r.duration_text, sort_order: r.sort_order, show_on_website: true });
    if (error?.code === '23505') { // It was closed earlier: open it again with its old fee.
      const again = await db.from('courses').update({ is_active: true }).eq('organization_id', me!.org_id).eq('catalog_id', r.id);
      if (again.error) { toast.error(again.error.message); return; }
    } else if (error) { toast.error(error.message); return; }
    toast.success(t('course_added', { name: r.name })); qc.invalidateQueries({ queryKey: ['courses'] });
  };
  const q = tab === 'batches' ? batches : courses;
  const nameOf = (c?: { name: string; name_mr: string | null }) => (lang === 'mr' && c?.name_mr) || c?.name || '';

  return (
    <Screen title={t('nav_batches')} action={isManager && (tab === 'batches' ? !!courses.data?.length && <Button onClick={() => setBatchForm(true)}>{t('make_batch')}</Button> : <Button onClick={() => setReadyOpen(true)}>{t('add_course')}</Button>)}>
      <Choice label={t('nav_batches')} value={tab} onChange={setTab} options={[{ value: 'batches', label: t('batches') }, { value: 'courses', label: t('courses') }]} />
      {q.isLoading ? <Loading /> : q.error ? <Problem error={q.error} retry={q.refetch} /> : tab === 'batches' ? (
        !batches.data?.length ? (
          courses.data?.length ? <Empty title={t('no_batches')} text={t('no_batches_text')}>{isManager && <Button onClick={() => setBatchForm(true)}>{t('make_batch')}</Button>}</Empty>
            : <Empty title={t('first_course')} text={t('first_course_text')}>{isManager && <Button onClick={() => { setTab('courses'); setReadyOpen(true); }}>{t('add_course')}</Button>}</Empty>
        ) : <div className="grid gap-2.5 md:grid-cols-2 lg:gap-3.5 xl:grid-cols-3">{batches.data.map((b) => {
          const n = b.enrollments?.[0]?.count ?? 0;
          return (
            <Link key={b.id} to={`/batches/${b.id}`} className="block rounded-tile bg-card p-4">
              <span className="flex items-baseline justify-between gap-3"><span className="text-base font-semibold">{b.name}</span><span className="text-[15px] font-bold">{b.capacity ? `${n} / ${b.capacity}` : n}</span></span>
              <span className="block text-sm text-muted-foreground">{[nameOf(courses.data?.find((c) => c.id === b.course_id)), b.start_time && timeText(b.start_time), b.room].filter(Boolean).join(', ')}</span>
              {!!b.capacity && <span aria-hidden className="mt-2.5 block h-2 overflow-hidden rounded-full bg-background"><span className={cn('block h-full rounded-full', n >= b.capacity ? 'bg-destructive' : 'bg-primary')} style={{ width: `${Math.min(100, (n / b.capacity) * 100)}%` }} /></span>}
            </Link>
          );
        })}</div>
      ) : !courses.data?.length ? <Empty title={t('first_course')} text={t('first_course_text')}>{isManager && <Button onClick={() => setReadyOpen(true)}>{t('add_course')}</Button>}</Empty>
        : <div className="grid gap-2.5 md:grid-cols-2 lg:gap-3.5 xl:grid-cols-3">{courses.data.map((c) => (
          <button key={c.id} type="button" disabled={!isManager} onClick={() => setCourse(c)} className="block w-full rounded-tile bg-card p-4 text-left">
            <span className="flex items-baseline justify-between gap-3"><span className="text-base font-semibold">{nameOf(c)}</span><span className="text-base font-bold">{Number(c.fee_amount) ? rupees(c.fee_amount) : t('fee_not_set')}</span></span>
            <span className="block text-sm text-muted-foreground">{[c.duration_text, c.show_on_website ? t('on_website') : t('not_on_website')].filter(Boolean).join(', ')}</span>
          </button>
        ))}</div>}
      {batchForm && <BatchForm batch={null} courses={courses.data ?? []} onClose={() => setBatchForm(false)} />}
      {course && <CourseForm course={course} onClose={() => setCourse(null)} />}
      {readyOpen && (
        <Sheet open onClose={() => setReadyOpen(false)} title={t('add_course')} text={t('ready_text')}>
          <Button variant="ink" className="mb-3 w-full" onClick={() => { setReadyOpen(false); setCourse('new'); }}>{t('own_course')}</Button>
          {ready.isLoading ? <Loading /> : ready.error ? <Problem error={ready.error} retry={ready.refetch} /> : (
            <ul className="space-y-2">{ready.data?.map((r) => { const has = courses.data?.some((c) => c.catalog_id === r.id); return (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-background p-3 pl-4"><span className="flex-1"><span className="block text-[15px] font-semibold">{nameOf(r)}</span><span className="block text-sm text-muted-foreground">{[r.duration_text, r.needs_center_code && t('needs_code')].filter(Boolean).join(', ')}</span></span><Button size="sm" disabled={has} variant={has ? 'ghost' : 'default'} onClick={() => addReady(r)}>{has ? t('added') : t('add')}</Button></li>
            ); })}</ul>
          )}
        </Sheet>
      )}
    </Screen>
  );
};
export default Batches;
