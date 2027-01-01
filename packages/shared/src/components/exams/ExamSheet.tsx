import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Phone } from 'lucide-react';
import { Sheet } from '@shared/components/app/Sheet';
import { Choice, TextField } from '@shared/components/app/Field';
import { Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { db } from '@shared/lib/rpc';
import { dateText, isMobile, rupees, telLink, timeText, todayIn, waLink } from '@shared/lib/format';

export type Step = 'exam' | 'result' | 'certificate' | 'done';
export interface ExamRow {
  id: string; student_id: string; course_id: string; name: string; mobile: string | null; course: string; step: Step;
  exam_date: string | null; exam_time: string | null; place: string | null; seat_no: string | null;
  result: 'waiting' | 'pass' | 'fail' | 'absent'; marks: string | null; is_closed: boolean;
  certificate_no: string | null; received_on: string | null; given_on: string | null; given_to: string | null; fee_due: number;
}

// One student's exam. Shows only the next step, and a way back if something was saved by mistake.
export function ExamSheet({ row, onClose, onDone, onAgain }: { row: ExamRow; onClose: () => void; onDone: () => void; onAgain: () => void }) {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const today = todayIn();
  const [f, setF] = useState({ exam_date: row.exam_date ?? '', exam_time: row.exam_time ?? '', place: row.place ?? '', seat_no: row.seat_no ?? '', result: '' as '' | 'pass' | 'fail' | 'absent', marks: '', certificate_no: '', day: today, given_to: row.name });
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const save = async (change: Partial<Record<keyof ExamRow, unknown>> | { result: 'cancelled' }) => {
    setBusy(true);
    const { data, error } = await db.from('exams').update(change).eq('id', row.id).select('id');
    setBusy(false);
    if (error || !data?.length) { toast.error(error?.message ?? t('problem')); return; }
    toast.success(t('saved')); onDone(); onClose();
  };

  const waiting = row.result === 'waiting', again = row.step === 'exam' && !waiting, passed = row.result === 'pass';
  const msg = waiting && row.exam_date && row.exam_date >= today ? t(row.exam_time ? 'msg_exam_time' : 'msg_exam', { name: row.name, course: row.course, date: dateText(row.exam_date, lang), time: timeText(row.exam_time), institute: me?.org_name ?? '' }) + (row.place ? ` ${t('exam_place')}: ${row.place}.` : '')
    : row.received_on && !row.given_on ? t('msg_certificate', { name: row.name, course: row.course, institute: me?.org_name ?? '' }) : '';
  const facts: [string, string][] = ([
    [t('exam_date'), row.exam_date && [dateText(row.exam_date, lang), timeText(row.exam_time)].filter(Boolean).join(', ')], [t('exam_place'), row.place], [t('seat_no'), row.seat_no],
    [t('result'), !waiting && [t(`result_${row.result}`), row.marks].filter(Boolean).join(', ')], [t('certificate_no'), row.certificate_no],
    [t('certificate_came'), row.received_on && dateText(row.received_on, lang)], [t('given_to'), row.given_on && `${row.given_to}, ${dateText(row.given_on, lang)}`],
  ] as [string, string | null | false][]).filter((x): x is [string, string] => !!x[1]);

  return (
    <Sheet open onClose={onClose} title={row.name || t('no_name')} text={row.course}>
      <div className="space-y-4">
        {!(waiting && row.step === 'exam') && facts.length > 0 && <dl className="divide-y divide-border rounded-2xl bg-background px-3.5">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5 text-[15px]"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>}

        {waiting && row.step === 'result' && <>
          <div className="space-y-1.5 [&_button]:bg-background [&_button[aria-checked=true]]:bg-foreground"><p className="text-[15px] font-semibold">{t('result')}</p><Choice<'' | 'pass' | 'fail' | 'absent'> label={t('result')} value={f.result} onChange={(v) => setF({ ...f, result: v })} options={(['pass', 'fail', 'absent'] as const).map((v) => ({ value: v, label: t(`result_${v}`) }))} /></div>
          {f.result && f.result !== 'absent' && <TextField label={t('marks')} maxLength={30} value={f.marks} onChange={set('marks')} />}
          <Button size="lg" className="w-full" disabled={busy || !f.result} onClick={() => save({ result: f.result as 'pass', marks: f.result === 'absent' ? null : f.marks })}>{busy && <Spin />}{t('save_result')}</Button>
        </>}

        {passed && !row.received_on && <>
          <div className="grid grid-cols-2 gap-3"><TextField label={t('certificate_no')} maxLength={60} value={f.certificate_no} onChange={set('certificate_no')} /><TextField label={t('came_on')} type="date" min={row.exam_date ?? undefined} max={today} value={f.day} onChange={set('day')} /></div>
          <Button size="lg" className="w-full" disabled={busy || !f.day} onClick={() => save({ certificate_no: f.certificate_no, received_on: f.day })}>{busy && <Spin />}{t('certificate_has_come')}</Button>
        </>}

        {passed && row.received_on && !row.given_on && <>
          {Number(row.fee_due) > 0 && <p className="rounded-2xl bg-tile-rose p-3.5 text-[15px] font-semibold">{t('fee_still_due', { due: rupees(row.fee_due) })} <Link className="underline underline-offset-4" to={`/fees?student=${encodeURIComponent(row.name)}`}>{t('take_fee')}</Link></p>}
          <div className="grid grid-cols-2 gap-3"><TextField label={t('given_to')} maxLength={80} value={f.given_to} onChange={set('given_to')} /><TextField label={t('given_on')} type="date" min={row.received_on} max={today} value={f.day} onChange={set('day')} /></div>
          <Button size="lg" className="w-full" disabled={busy || !f.day || !f.given_to.trim()} onClick={() => save({ given_on: f.day, given_to: f.given_to })}>{busy && <Spin />}{t('give_certificate')}</Button>
        </>}

        {again && <div className="grid gap-2"><Button size="lg" onClick={onAgain}>{t('set_again')}</Button><Button variant="secondary" disabled={busy} onClick={() => save({ is_closed: true })}>{t('will_not_repeat')}</Button></div>}

        {msg && isMobile(row.mobile) && <div className="flex gap-2"><Button asChild variant="ink" className="flex-1"><a href={waLink(row.mobile!, msg)} target="_blank" rel="noreferrer">{t('message')}</a></Button><Button asChild variant="secondary" size="icon"><a href={telLink(row.mobile!)} aria-label={t('call_name', { name: row.name })}><Phone aria-hidden /></a></Button></div>}

        {waiting && (row.step === 'exam' ? <>
          <div className="grid grid-cols-2 gap-3"><TextField label={t('exam_date')} type="date" value={f.exam_date} onChange={set('exam_date')} /><TextField label={t('time')} type="time" value={f.exam_time} onChange={set('exam_time')} /><TextField label={t('exam_place')} maxLength={120} value={f.place} onChange={set('place')} /><TextField label={t('seat_no')} maxLength={40} value={f.seat_no} onChange={set('seat_no')} /></div>
          <Button size="lg" className="w-full" disabled={busy} onClick={() => save({ exam_date: f.exam_date || null, exam_time: f.exam_time || null, place: f.place, seat_no: f.seat_no })}>{busy && <Spin />}{t('save')}</Button>
        </> : <Button variant="ghost" className="w-full" disabled={busy} onClick={() => save({ exam_date: null, exam_time: null })}>{t('exam_was_moved')}</Button>)}
        {waiting && (remove ? <div className="space-y-2.5 rounded-2xl bg-tile-rose p-3.5"><p className="text-[15px] font-semibold">{t('remove_exam_text')}</p><Button variant="destructive" disabled={busy} onClick={() => save({ result: 'cancelled' })}>{t('remove')}</Button></div>
          : <Button variant="ghost" className="w-full text-destructive" onClick={() => setRemove(true)}>{t('remove_exam')}</Button>)}

        {row.given_on ? <Button variant="ghost" className="w-full" disabled={busy} onClick={() => save({ given_on: null, given_to: null })}>{t('undo_given')}</Button>
          : row.received_on ? <Button variant="ghost" className="w-full" disabled={busy} onClick={() => save({ received_on: null, certificate_no: null })}>{t('undo_came')}</Button>
          : !waiting && !row.is_closed && <Button variant="ghost" className="w-full" disabled={busy} onClick={() => save({ result: 'waiting', marks: null })}>{t('undo_result')}</Button>}
        <Button asChild variant="ghost" className="w-full"><Link to={`/students/${row.student_id}`}>{t('open_student')}</Link></Button>
      </div>
    </Sheet>
  );
}
