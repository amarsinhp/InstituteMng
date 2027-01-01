import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import { Choice } from '@shared/components/app/Field';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { SetExam } from '@shared/components/exams/SetExam';
import { ExamRow, ExamSheet, Step } from '@shared/components/exams/ExamSheet';
import { useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { download, toCsv } from '@shared/lib/csv';
import { dateText, timeText, todayIn } from '@shared/lib/format';
import { cn } from '@shared/lib/utils';
import type { ScreenFrame } from './frame';

const PAGE = 30;
const steps: Step[] = ['exam', 'result', 'certificate', 'done'];
export interface ExamCounts { next_7_days: number; no_date: number; result: number; again: number; to_come: number; to_give: number }
interface List { total: number; rows: ExamRow[] }

export function ExamWork({ Screen }: { Screen: ScreenFrame }) {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const params = new URLSearchParams(window.location.search);
  const [step, setStep] = useState<Step>(() => steps.find((s) => s === params.get('step')) ?? 'exam');
  const [text, setText] = useState(params.get('student') ?? '');
  const [q, setQ] = useState(text);
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const [row, setRow] = useState<ExamRow | null>(null);
  const [again, setAgain] = useState<ExamRow | null>(null);
  useEffect(() => { const id = setTimeout(() => { setQ(text); setPage(0); }, 300); return () => clearTimeout(id); }, [text]);

  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['exams', step, q, page], placeholderData: keepPreviousData, refetchOnMount: 'always',
    queryFn: () => rpc<List>('exam_list', { _step: step, _q: q, _limit: PAGE, _offset: page * PAGE }),
  });
  const counts = useQuery({ queryKey: ['exam-counts'], refetchOnMount: 'always', queryFn: () => rpc<ExamCounts>('exam_counts') });
  const refresh = () => ['exams', 'exam-counts', 'student'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const last = data ? Math.max(0, Math.ceil(data.total / PAGE) - 1) : 0;
  useEffect(() => { if (data && page > last) setPage(last); }, [data, page, last]);
  const n: Partial<Record<Step, number>> = counts.data ? { result: counts.data.result, certificate: counts.data.to_come + counts.data.to_give } : {};

  // The state of a row in a few words, and if it needs attention.
  const line = (r: ExamRow): [string, boolean] => {
    if (r.result === 'fail' || r.result === 'absent') return [t(r.is_closed ? `result_${r.result}` : r.result === 'fail' ? 'failed_needs_date' : 'absent_needs_date'), !r.is_closed];
    if (r.result === 'waiting') return r.exam_date ? [[dateText(r.exam_date, lang), timeText(r.exam_time)].filter(Boolean).join('\n'), false] : [t('no_exam_date'), true];
    if (r.given_on) return [t('given_on_date', { date: dateText(r.given_on, lang) }), false];
    return r.received_on ? [t('ready_to_give'), true] : [t('certificate_waiting'), false];
  };

  const excel = async () => {
    try {
      const all: ExamRow[] = [];
      for (;;) { const r = await rpc<List>('exam_list', { _step: step, _q: q, _limit: 100, _offset: all.length }); all.push(...r.rows); if (all.length >= r.total || !r.rows.length) break; }
      download(`exams ${step} ${todayIn()}.csv`, toCsv([t('student'), t('mobile'), t('course'), t('exam_date'), t('time'), t('exam_place'), t('seat_no'), t('result'), t('marks'), t('certificate_no'), t('came_on'), t('given_on'), t('given_to')],
        all.map((r) => [r.name, r.mobile, r.course, dateText(r.exam_date, lang), timeText(r.exam_time), r.place, r.seat_no, t(`result_${r.result}`), r.marks, r.certificate_no, dateText(r.received_on, lang), dateText(r.given_on, lang), r.given_to])));
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <Screen title={t('nav_exams')} sub={t('exams_sub')} action={<Button onClick={() => setAdding(true)}>{t('set_exam')}</Button>}>
      <div className="tools lg:flex-row-reverse"><Choice label={t('nav_exams')} value={step} onChange={(v) => { setStep(v); setPage(0); }} options={steps.map((s) => ({ value: s, label: n[s] ? `${t(`step_${s}`)} (${n[s]})` : t(`step_${s}`) }))} />
      <Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('search_name_mobile')} aria-label={t('search_name_mobile')} /></div>
      {isLoading ? <Loading /> : error && !data ? <Problem error={error} retry={refetch} /> : !data?.rows.length ? (
        q ? <Empty title={t('nothing_found')} text={t('nothing_found_text')} /> : <Empty title={t(`empty_${step}`)} text={step === 'exam' ? t('empty_exam_text') : undefined}>{step === 'exam' && <Button onClick={() => setAdding(true)}>{t('set_exam')}</Button>}</Empty>
      ) : <>
        <div className="rows-head grid-cols-[2fr_1.1fr_2fr_1.6fr] rounded-tile bg-card" aria-hidden><span>{t('student')}</span><span>{t('mobile')}</span><span>{t('course')}</span><span className="text-right">{t(`step_${step}`)}</span></div>
        <ul className="rows" aria-busy={isFetching}>
          {data.rows.map((r) => { const [words, act] = line(r); return (
            <li key={r.id}><button type="button" onClick={() => setRow(r)} className="row-card flex w-full items-center gap-3 p-3.5 pl-4 text-left lg:grid lg:grid-cols-[2fr_1.1fr_2fr_1.6fr] lg:gap-4 lg:px-5">
              <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{r.name || t('no_name')}</span><span className="block truncate text-sm text-muted-foreground lg:hidden">{[r.course, r.seat_no && step === 'exam' ? `${t('seat_no')} ${r.seat_no}` : r.marks].filter(Boolean).join(', ')}</span></span>
              <span className="hidden text-[15px] lg:block">{r.mobile}</span><span className="hidden truncate text-[15px] lg:block">{[r.course, r.seat_no && step === 'exam' ? `${t('seat_no')} ${r.seat_no}` : r.marks].filter(Boolean).join(', ')}</span>
              <span className={cn('max-w-[45%] whitespace-pre-line lg:max-w-none lg:text-[15px] text-right text-sm font-semibold', act ? 'text-primary' : 'text-foreground')}>{words}</span>
            </button></li>
          ); })}
        </ul>
        {last > 0 && <nav aria-label={t('pages')} className="flex items-center justify-between pt-1">
          <Button variant="outline" className="border-0 bg-card" disabled={!page} onClick={() => { setPage(page - 1); scrollTo(0, 0); }}>{t('previous')}</Button>
          <span className="text-sm font-semibold">{page + 1} / {last + 1}</span>
          <Button variant="outline" className="border-0 bg-card" disabled={page >= last} onClick={() => { setPage(page + 1); scrollTo(0, 0); }}>{t('next')}</Button>
        </nav>}
        <Button variant="outline" className="w-full border-0 bg-card lg:w-auto" onClick={excel}><Download aria-hidden />{t('excel_list')}</Button>
      </>}

      {adding && <SetExam onClose={() => setAdding(false)} onDone={refresh} />}
      {again && <SetExam again={again} onClose={() => setAgain(null)} onDone={refresh} />}
      {row && <ExamSheet row={row} onClose={() => setRow(null)} onDone={refresh} onAgain={() => { setAgain(row); setRow(null); }} />}
    </Screen>
  );
}
