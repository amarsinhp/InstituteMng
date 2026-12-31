import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Screen } from '@/components/app/Screen';
import { Empty, Loading, Problem, Spin } from '@/components/app/States';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useInstitute } from '@/hooks/useInstitute';
import { useLang } from '@/hooks/useLang';
import { rpc } from '@/lib/rpc';
import { saveAttendance, waitingFor } from '@/lib/attendanceQueue';
import { initials, isMobile, timeText, todayIn, waLink, dateText } from '@/lib/format';
import type { HomeSummary } from '@/lib/tips';
import { cn } from '@/lib/utils';

type Status = 'present' | 'absent' | 'late' | 'leave';
interface SheetData { id: string; name: string; course: string; room: string | null; start: string | null; marked: boolean; students: { id: string; name: string; mobile: string | null; status: Status | null }[] }

// List of today's batches.
function Today() {
  const { t } = useLang();
  const { isOffice, isManager } = useInstitute();
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['home'], queryFn: () => rpc<HomeSummary>('home_summary', {}, { offline: true }), refetchOnMount: 'always' });
  return (
    <Screen title={t('nav_attendance')} sub={t('attendance_sub')} back="/dashboard">
      {isLoading ? <Loading /> : error || !data ? <Problem error={error} retry={refetch} /> : data.batches.length === 0 ? (
        <Empty title={t('no_batch_today')} text={t('no_batch_today_text')}>{isManager && <Button asChild><Link to="/batches">{t('make_batch')}</Link></Button>}</Empty>
      ) : data.batches.map((b) => (
        <Link key={b.id} to={`/attendance/${b.id}`} className="flex min-h-[68px] items-center gap-3 rounded-tile bg-card px-4 py-3">
          <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{b.name}</span><span className="block text-sm text-muted-foreground">{[timeText(b.start), b.course, t('n_students', { n: b.count })].filter(Boolean).join(', ')}</span></span>
          {b.marked ? <span className="flex items-center gap-1 text-sm font-semibold text-success"><Check className="h-4 w-4" aria-hidden />{t('marked')}</span> : <span className="text-sm font-semibold text-primary">{t('mark')}</span>}
        </Link>
      ))}
      {isOffice && <Button asChild variant="ghost" className="w-full"><Link to="/attendance/records">{t('old_records')}</Link></Button>}
    </Screen>
  );
}

const NEXT: Record<Status, Status> = { present: 'absent', absent: 'late', late: 'present', leave: 'present' };

function Mark({ batch }: { batch: string }) {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const { me } = useInstitute();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [date, setDate] = useState(todayIn());
  const [marks, setMarks] = useState<Record<string, Status>>({});
  const [state, setState] = useState<'open' | 'saving' | 'saved' | 'waiting'>('open');
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['batch-sheet', batch, date], refetchOnWindowFocus: false, refetchOnMount: 'always',
    queryFn: () => rpc<SheetData | null>('batch_sheet', { _batch: batch, _date: date }, { offline: true }),
  });

  useEffect(() => {
    if (!data || !user) return;
    // An entry waiting on this phone is newer than what the server has.
    const waiting = new Map(waitingFor(user.id, batch, date)?.rows.map((r) => [r.id, r.status as Status]));
    setMarks(Object.fromEntries(data.students.map((s) => [s.id, waiting.get(s.id) ?? s.status ?? 'present'])));
    setState(waiting.size ? 'waiting' : 'open');
  }, [data, user, batch, date]);

  const count = (s: Status) => Object.values(marks).filter((x) => x === s).length;
  const absent = (data?.students ?? []).filter((s) => marks[s.id] === 'absent');

  const save = async () => {
    setState('saving');
    try {
      const r = await saveAttendance(user!.id, batch, date, Object.entries(marks).map(([id, status]) => ({ id, status })));
      setState(r);
      if (r === 'saved') { toast.success(t('attendance_saved')); qc.invalidateQueries({ queryKey: ['home'] }); }
    } catch (e) {
      setState('open');
      toast.error((e as Error).message);
    }
  };
  const done = state === 'saved' || state === 'waiting';

  return (
    <Screen back="/attendance" title={data ? [data.name, timeText(data.start)].filter(Boolean).join(', ') : t('nav_attendance')} sub={data?.marked && state === 'open' ? t('already_marked') : t('tap_absent')}
      action={<label className="relative flex h-11 items-center rounded-2xl bg-card px-3 text-sm font-semibold focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">
        <span aria-hidden>{dateText(date, lang, { day: 'numeric', month: 'short' })}</span>
        <input type="date" aria-label={t('date')} value={date} max={todayIn()} onChange={(e) => e.target.value && setDate(e.target.value)} onClick={(e) => (e.target as HTMLInputElement).showPicker?.()} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>}
      footer={data?.students.length ? <>
        <p aria-live="polite" className="flex-1 text-[15px] font-semibold leading-tight">{state === 'waiting' ? t('saved_phone') : t('present_absent', { p: count('present') + count('late'), a: count('absent') })}</p>
        <Button onClick={save} disabled={state === 'saving' || done}>{state === 'saving' ? <Spin /> : done && <Check aria-hidden />}{done ? t('saved') : t('save')}</Button>
      </> : undefined}>
      {isLoading ? <Loading rows={5} /> : error ? <Problem error={error} retry={refetch} /> : !data ? <Empty title={t('batch_not_found')} /> : data.students.length === 0 ? (
        <Empty title={t('no_students_batch')} text={t('no_students_batch_text')}><Button onClick={() => navigate(`/batches/${batch}`)}>{t('open_batch')}</Button></Empty>
      ) : <>
        {done && absent.length > 0 && (
          <section className="rounded-tile bg-tile-lime p-4">
            <h2 className="text-base font-bold">{t('tell_parents')}</h2>
            <ul className="mt-2 space-y-2">
              {absent.map((s) => (
                <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-card py-1.5 pl-3.5 pr-1.5">
                  <span className="flex-1 text-[15px] font-semibold">{s.name}</span>
                  {isMobile(s.mobile) ? <Button asChild variant="ink" size="sm"><a target="_blank" rel="noreferrer" href={waLink(s.mobile!, t('msg_absent', { name: s.name, date: dateText(date, lang), batch: data.name, institute: me?.org_name ?? '' }))}><MessageCircle aria-hidden />{t('message')}</a></Button> : <span className="pr-3 text-sm text-muted-foreground">{t('no_mobile')}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {data.students.map((s) => {
            const m = marks[s.id] ?? 'present';
            const [first, ...rest] = s.name.split(' ');
            return (
              <button key={s.id} type="button" onClick={() => { setMarks((x) => ({ ...x, [s.id]: NEXT[m] })); setState('open'); }} aria-label={`${s.name}: ${t(m)}`}
                className={cn('flex min-h-[124px] flex-col items-center justify-center gap-0.5 rounded-[1.375rem] px-1 py-2.5', m === 'absent' ? 'bg-foreground text-background' : m === 'present' ? 'bg-tile-sky' : 'bg-tile-lime')}>
                <span className={cn('mb-0.5 flex h-[46px] w-[46px] items-center justify-center rounded-full text-lg font-bold', m === 'absent' ? 'bg-background text-foreground' : 'bg-card')} aria-hidden>{initials(first)}</span>
                <span className="max-w-full truncate px-1 text-[15px] font-semibold leading-tight">{first}</span>
                <span className="max-w-full truncate px-1 text-xs leading-tight">{rest.join(' ')}</span>
                <span className="text-[13px] font-semibold">{t(m)}</span>
              </button>
            );
          })}
        </div>
      </>}
    </Screen>
  );
}

const Attendance = () => {
  const { batch } = useParams();
  return batch ? <Mark key={batch} batch={batch} /> : <Today />;
};
export default Attendance;
