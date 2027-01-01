import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Phone } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { CallButtons } from '@/components/Person';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { StudentPhoto } from '@shared/components/app/StudentPhoto';
import type { ExamRow } from '@shared/components/exams/ExamSheet';
import { Receipt, ReceiptRow } from '@shared/components/fees/Receipt';
import { FeeRow, TakeFee } from '@shared/components/fees/TakeFee';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { dateText, isMobile, rupees, telLink, todayIn, waLink } from '@shared/lib/format';
import { db, rpc } from '@shared/lib/rpc';
import { cn } from '@shared/lib/utils';

interface One {
  photo_url: string | null; personal_info: Record<string, string>; contact_info: { mobile?: string; address?: { city?: string } };
  enrollments: { status: string; batches: { name: string } | null }[]; guardian_students: { relation: string; guardians: { full_name: string; mobile: string } | null }[];
}
const MARK: Record<string, string> = { present: 'bg-success', late: 'bg-success', absent: 'bg-destructive' };

// What the office needs while the student or parent stands at the table.
const Student = () => {
  const { id } = useParams();
  const { t, lang } = useLang();
  const { links } = useInstitute();
  const [fee, setFee] = useState<FeeRow | null>(null);
  const [receipt, setReceipt] = useState<ReceiptRow | null>(null);
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['student', id, 'app'], refetchOnMount: 'always', queryFn: async () => {
    const [s, fees, days, exams] = await Promise.all([
      db.from('students').select('photo_url,personal_info,contact_info,enrollments(status,batches(name)),guardian_students(relation,guardians(full_name,mobile))').eq('id', id).maybeSingle(),
      rpc<{ rows: FeeRow[] }>('fee_list', { _student: id, _show: 'due', _limit: 50 }),
      db.from('attendance').select('date,status').eq('student_id', id).order('date', { ascending: false }).limit(20),
      rpc<{ rows: ExamRow[] }>('exam_list', { _student: id }),
    ]);
    if (s.error) throw s.error;
    if (days.error) throw days.error;
    return { s: s.data as unknown as One | null, fees: fees.rows, days: (days.data as { date: string; status: string }[]).reverse(), exams: exams.rows };
  } });
  if (isLoading || error || !data) return <Screen title={t('student')} back="/students">{isLoading ? <Loading /> : <Problem error={error} retry={refetch} />}</Screen>;
  if (!data.s) return <Screen title={t('student')} back="/students"><Empty title={t('nothing_found')} /></Screen>;

  const p = data.s.personal_info ?? {}, mobile = data.s.contact_info?.mobile ?? null;
  const name = [p.first_name, p.middle_name, p.last_name].filter(Boolean).join(' ') || t('no_name');
  const batches = data.s.enrollments.filter((e) => e.status === 'active').map((e) => e.batches?.name).filter(Boolean).join(', ');
  const due = data.fees.reduce((a, f) => a + Number(f.amount) - Number(f.paid), 0);
  const came = data.days.filter((d) => MARK[d.status] === 'bg-success').length, counted = data.days.filter((d) => MARK[d.status]).length;
  const card = 'rounded-tile bg-card p-4';
  return (
    <Screen title={t('student')} back>
      <section className={cn(card, 'space-y-4')}>
        <div className="flex items-center gap-4"><StudentPhoto url={data.s.photo_url} name={name} className="h-20 w-20 text-2xl" /><div className="min-w-0"><h2 className="text-xl font-bold leading-tight">{name}</h2><p className="text-[15px] text-muted-foreground">{[batches || t('no_batch'), data.s.contact_info?.address?.city].filter(Boolean).join(', ')}</p></div></div>
        {isMobile(mobile) && <div className="grid grid-cols-2 gap-2"><Button asChild variant="ink"><a href={telLink(mobile!)}><Phone aria-hidden />{t('call')}</a></Button><Button asChild variant="secondary"><a href={waLink(mobile!)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden />{t('whatsapp')}</a></Button></div>}
      </section>

      <section className={cn('rounded-tile p-4', due > 0 ? 'bg-tile-rose' : 'bg-tile-lime')}>
        <h2 className="text-2xl font-bold">{due > 0 ? t('due_n', { amount: rupees(due) }) : t('no_dues')}</h2>
        {data.fees.length > 0 && <ul className="mt-2 space-y-2">{data.fees.map((f) => <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-card py-2 pl-4 pr-2"><span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{rupees(Number(f.amount) - Number(f.paid))}, {f.fee}</span><span className={cn('text-sm', f.due_date < todayIn() ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{t(f.due_date < todayIn() ? 'was_due' : 'is_due', { date: dateText(f.due_date, lang) })}</span></span><Button onClick={() => setFee(f)}>{t('take')}</Button></li>)}</ul>}
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold">{t('nav_attendance')}</h2>
        {counted ? <><p className="text-[15px] text-muted-foreground">{t('came_n', { n: came, m: counted })}</p><ol aria-hidden className="mt-3 flex gap-1">{data.days.map((d, i) => <li key={d.date + i} className={cn('h-8 flex-1 rounded-md', MARK[d.status] ?? 'bg-secondary')} />)}</ol></> : <p className="text-[15px] text-muted-foreground">{t('no_attendance')}</p>}
      </section>

      {data.exams.length > 0 && <Link to={`/exams?student=${encodeURIComponent(name)}&step=${data.exams[0].step}`} className={cn(card, 'block')}><h2 className="text-lg font-bold">{t('nav_exams')}</h2>{data.exams.map((e) => <p key={e.id} className="text-[15px]">{e.course}: {e.result === 'waiting' ? (e.exam_date ? dateText(e.exam_date, lang) : t('no_exam_date')) : t(`result_${e.result}`)}</p>)}</Link>}

      {data.s.guardian_students.length > 0 && <section className={card}><h2 className="text-lg font-bold">{t('guardian')}</h2>{data.s.guardian_students.map((g) => g.guardians && <div key={g.guardians.mobile + g.guardians.full_name} className="flex items-center gap-3 pt-2"><span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{g.guardians.full_name}</span><span className="text-sm text-muted-foreground">{g.guardians.mobile}</span></span><CallButtons name={g.guardians.full_name} mobile={g.guardians.mobile} /></div>)}</section>}

      <Button asChild variant="ghost" className="w-full"><a href={`${links.portal}/students/${id}`}>{t('full_record')}</a></Button>
      {fee && <TakeFee fee={fee} onClose={() => setFee(null)} onDone={(r) => { setFee(null); setReceipt(r); }} />}
      {receipt && <Receipt row={receipt} onClose={() => setReceipt(null)} />}
    </Screen>
  );
};
export default Student;
