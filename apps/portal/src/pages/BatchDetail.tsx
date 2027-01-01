import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Screen } from '@/components/app/Screen';
import { Sheet } from '@shared/components/app/Sheet';
import { TextField } from '@shared/components/app/Field';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { db, rpc } from '@shared/lib/rpc';
import { timeText, todayIn } from '@shared/lib/format';
import { Batch, BatchForm, Course } from './Batches';

interface Place { id: string; status: 'waiting' | 'active'; students: { id: string; personal_info: { first_name?: string; last_name?: string } } }
interface Person { id: string; name: string | null }

const BatchDetail = () => {
  const { id } = useParams();
  const { t } = useLang();
  const { user } = useAuth();
  const { me, isManager } = useInstitute();
  const qc = useQueryClient();
  const [open, setOpen] = useState<'add' | 'edit' | 'teachers' | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [q, setQ] = useState('');
  const refresh = () => ['batch', 'batches', 'home', 'students'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const batch = useQuery({
    queryKey: ['batch', id], refetchOnMount: 'always', queryFn: async () => {
      const [b, e, c, p, r] = await Promise.all([
        db.from('batches').select('*').eq('id', id).maybeSingle(),
        db.from('enrollments').select('id,status,students(id,personal_info)').eq('batch_id', id).in('status', ['active', 'waiting']).order('created_at'),
        db.from('courses').select('*').eq('organization_id', me!.org_id),
        db.from('batch_teachers').select('id,user_id,is_active').eq('batch_id', id),
        rpc<(Person & { role: string })[]>('team_list'),
      ]);
      const bad = b.error || e.error || c.error || p.error;
      if (bad) throw bad;
      return { batch: b.data as Batch | null, places: e.data as unknown as Place[], courses: c.data as Course[], links: p.data as { id: string; user_id: string; is_active: boolean }[], teachers: r.filter((x) => x.role === 'teacher') };
    },
  });
  const found = useQuery({ queryKey: ['pick-student', q], enabled: open === 'add' && q.trim().length > 1, queryFn: () => rpc<{ rows: { id: string; name: string; mobile: string | null }[] }>('search_students', { _q: q, _limit: 10 }) });

  const d = batch.data;
  const active = d?.places.filter((p) => p.status === 'active') ?? [], waiting = d?.places.filter((p) => p.status === 'waiting') ?? [];
  const full = !!d?.batch?.capacity && active.length >= d.batch.capacity;
  const name = (p: Place) => [p.students.personal_info.first_name, p.students.personal_info.last_name].filter(Boolean).join(' ') || t('no_name');

  const add = async (s: { id: string; name: string }) => {
    const { error } = await db.from('enrollments').insert({ organization_id: me!.org_id, batch_id: id, student_id: s.id, status: full ? 'waiting' : 'active', joined_on: todayIn(), created_by: user!.id });
    if (error) { toast.error(error.code === '23505' ? t('already_in_batch') : error.message); return; }
    toast.success(t(full ? 'added_waiting' : 'added_batch', { name: s.name })); setQ(''); refresh();
  };
  const change = async (status: string) => {
    const { error } = await db.from('enrollments').update({ status, left_on: status === 'active' ? null : todayIn() }).eq('id', place!.id);
    if (error) { toast.error(error.message); return; }
    toast.success(t('saved')); setPlace(null); refresh();
  };
  const teach = async (uid: string) => {
    const link = d!.links.find((l) => l.user_id === uid);
    const { error } = link ? await db.from('batch_teachers').update({ is_active: !link.is_active }).eq('id', link.id) : await db.from('batch_teachers').insert({ organization_id: me!.org_id, batch_id: id, user_id: uid });
    if (error) toast.error(error.message); else batch.refetch();
  };

  if (batch.isLoading) return <Screen title={t('batch')} back="/batches"><Loading /></Screen>;
  if (batch.error || !d) return <Screen title={t('batch')} back="/batches"><Problem error={batch.error} retry={batch.refetch} /></Screen>;
  if (!d.batch) return <Screen title={t('batch')} back="/batches"><Empty title={t('batch_not_found')} /></Screen>;
  const teachers = d.teachers.filter((x) => d.links.some((l) => l.user_id === x.id && l.is_active));
  const row = (p: Place) => (
    <li key={p.id} className="flex items-center gap-2 rounded-tile bg-card p-2 pl-4"><Link to={`/students/${p.students.id}`} className="flex min-h-[44px] flex-1 items-center text-base font-semibold">{name(p)}</Link><Button variant="secondary" size="sm" onClick={() => setPlace(p)}>{t('change')}</Button></li>
  );

  return (
    <Screen title={d.batch.name} back="/batches" sub={[d.courses.find((c) => c.id === d.batch!.course_id)?.name, timeText(d.batch.start_time), d.batch.room].filter(Boolean).join(', ')} action={isManager && <Button variant="outline" className="border-0 bg-card" onClick={() => setOpen('edit')}>{t('edit')}</Button>}>
      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-5"><div className="grid grid-cols-2 content-start gap-2.5 lg:order-last lg:grid-cols-1 lg:gap-3.5">
        <section className="flex flex-col justify-between gap-2.5 rounded-tile bg-tile-sky p-4"><div><p className="text-[25px] font-bold leading-tight">{d.batch.capacity ? `${active.length} / ${d.batch.capacity}` : active.length}</p><p className="text-sm font-medium">{full ? t('batch_full') : t('students_in')}</p></div><Button variant="ink" onClick={() => setOpen('add')}>{t('add_student')}</Button></section>
        <section className="flex flex-col justify-between gap-2.5 rounded-tile bg-tile-lilac p-4"><div><p className="text-base font-bold leading-tight">{teachers.map((x) => x.name).join(', ') || t('no_teacher')}</p><p className="text-sm font-medium">{t('teacher')}</p></div>{isManager && <Button variant="ink" onClick={() => setOpen('teachers')}>{t('choose')}</Button>}</section>
        <Button asChild size="lg" className="col-span-2 lg:col-span-1"><Link to={`/attendance/${id}`}>{t('mark_attendance')}</Link></Button>
      </div><div className="space-y-2.5">
      {!active.length && !waiting.length ? <Empty title={t('no_students_batch')} text={t('no_students_batch_text')} /> : <ul className="grid gap-2 xl:grid-cols-2">{active.map(row)}</ul>}
      {waiting.length > 0 && <><h2 className="px-1 pt-2 text-base font-bold">{t('waiting_list')}</h2><ul className="grid gap-2 xl:grid-cols-2">{waiting.map(row)}</ul></>}
      </div></div>

      {open === 'edit' && <BatchForm batch={d.batch} courses={d.courses.filter((c) => c.is_active || c.id === d.batch!.course_id)} onClose={() => setOpen(null)} />}
      {open === 'add' && <Sheet open onClose={() => { setOpen(null); setQ(''); }} title={t('add_student')} text={full ? t('goes_waiting') : undefined}>
        <TextField label={t('search_name_mobile')} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        <ul className="mt-3 space-y-2">{found.data?.rows.map((s) => { const inside = d.places.some((p) => p.students.id === s.id); return <li key={s.id} className="flex items-center gap-2 rounded-2xl bg-background p-2 pl-4"><span className="flex-1 text-[15px] font-semibold">{s.name} <span className="font-normal text-muted-foreground">{s.mobile}</span></span><Button size="sm" disabled={inside} onClick={() => add(s)}>{inside ? t('added') : t('add')}</Button></li>; })}{found.data && !found.data.rows.length && <li className="text-[15px]">{t('nothing_found')}</li>}</ul>
        <Button asChild variant="ghost" className="mt-3 w-full"><Link to="/admit">{t('admit_student')}</Link></Button>
      </Sheet>}
      {open === 'teachers' && <Sheet open onClose={() => setOpen(null)} title={t('teacher')} text={t('teacher_text')}>
        {d.teachers.length ? <ul className="space-y-2">{d.teachers.map((x) => { const on = teachers.includes(x); return <li key={x.id} className="flex items-center gap-2 rounded-2xl bg-background p-2 pl-4"><span className="flex-1 text-[15px] font-semibold">{x.name}</span><Button size="sm" variant={on ? 'secondary' : 'default'} onClick={() => teach(x.id)}>{on ? t('remove') : t('add')}</Button></li>; })}</ul> : <Empty title={t('no_teachers')} text={t('no_teachers_text')} />}
      </Sheet>}
      {place && <Sheet open onClose={() => setPlace(null)} title={name(place)} text={t('change_place_text')}>
        <div className="grid gap-2">{place.status === 'waiting' && <Button onClick={() => change('active')} disabled={full}>{full ? t('batch_full') : t('give_seat')}</Button>}<Button variant="ink" onClick={() => change('completed')}>{t('course_done')}</Button><Button variant="secondary" onClick={() => change('transferred')}>{t('moved_batch')}</Button><Button variant="ghost" className="text-destructive" onClick={() => change('left')}>{t('left_batch')}</Button></div>
      </Sheet>}
    </Screen>
  );
};
export default BatchDetail;
