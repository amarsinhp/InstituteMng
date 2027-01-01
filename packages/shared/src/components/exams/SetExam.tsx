import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Sheet } from '@shared/components/app/Sheet';
import { PickField, TextField } from '@shared/components/app/Field';
import { Empty, Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { db, rpc } from '@shared/lib/rpc';
import { dateText } from '@shared/lib/format';

interface Pick { id: string; name: string; result: 'waiting' | 'pass' | null; exam_date: string | null }
interface Props { onClose: () => void; onDone: () => void; again?: { student_id: string; course_id: string; name: string; course: string } }

// One exam date for many students of a batch, or a new date for one student.
export function SetExam({ onClose, onDone, again }: Props) {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const [batch, setBatch] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [f, setF] = useState({ date: '', time: '', place: '' });
  const [busy, setBusy] = useState(false);

  const batches = useQuery({
    queryKey: ['exam-batches'], enabled: !again, queryFn: async () => {
      const { data, error } = await db.from('batches').select('id,name,course_id,is_active,courses(name)').eq('organization_id', me!.org_id).order('is_active', { ascending: false }).order('name');
      if (error) throw error;
      return data as unknown as { id: string; name: string; course_id: string; is_active: boolean; courses: { name: string } }[];
    },
  });
  const students = useQuery({ queryKey: ['exam-students', batch], enabled: !!batch, refetchOnMount: 'always', queryFn: () => rpc<Pick[]>('exam_students', { _batch: batch }) });
  // Students without an exam are already chosen, so the usual case needs no tapping.
  useEffect(() => { setChosen((students.data ?? []).filter((s) => !s.result).map((s) => s.id)); }, [students.data]);

  const save = async () => {
    setBusy(true);
    try {
      const n = await rpc<number>('book_exams', {
        _course: again ? again.course_id : batches.data!.find((b) => b.id === batch)!.course_id, _students: again ? [again.student_id] : chosen,
        _date: f.date || null, _time: f.time || null, _place: f.place || null,
      });
      toast.success(t('exam_set_n', { n })); onDone(); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const count = again ? 1 : chosen.length;

  return (
    <Sheet open onClose={onClose} title={t(again ? 'set_again' : 'set_exam')} text={again ? `${again.name}, ${again.course}` : undefined}>
      <div className="space-y-4">
        {!again && (batches.isLoading ? <Loading rows={1} /> : batches.error ? <Problem error={batches.error} retry={batches.refetch} /> : !batches.data?.length ? <Empty title={t('no_batches')} text={t('no_batches_text')} /> : (
          <PickField label={t('batch')} value={batch} onChange={(e) => setBatch(e.target.value)}>
            <option value="">{t('choose')}</option>
            {batches.data.map((b) => <option key={b.id} value={b.id}>{b.name === b.courses.name ? b.name : `${b.name}, ${b.courses.name}`}</option>)}
          </PickField>
        ))}
        {batch && (students.isLoading ? <Loading rows={2} /> : students.error ? <Problem error={students.error} retry={students.refetch} /> : !students.data?.length ? <p className="text-[15px]">{t('no_students_batch')}</p> : (
          <fieldset>
            <legend className="mb-1.5 text-[15px] font-semibold">{t('n_chosen', { n: chosen.length })}</legend>
            <ul className="max-h-60 space-y-1.5 overflow-y-auto">
              {students.data.map((s) => (
                <li key={s.id}><label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl bg-background px-3.5 py-2">
                  <input type="checkbox" className="h-6 w-6 shrink-0 accent-[hsl(var(--primary))]" disabled={s.result === 'pass'} checked={chosen.includes(s.id)}
                    onChange={(e) => setChosen(e.target.checked ? [...chosen, s.id] : chosen.filter((x) => x !== s.id))} />
                  <span className="min-w-0 flex-1 text-[15px] font-semibold">{s.name || t('no_name')}</span>
                  {s.result && <span className="text-sm text-muted-foreground">{s.result === 'pass' ? t('result_pass') : s.exam_date ? dateText(s.exam_date, lang) : t('no_exam_date')}</span>}
                </label></li>
              ))}
            </ul>
          </fieldset>
        ))}
        {(again || batch) && <>
          <div className="grid grid-cols-2 gap-3">
            <TextField label={t('exam_date')} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            <TextField label={t('time')} type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
          </div>
          {!f.date && <p className="text-sm text-muted-foreground">{t('exam_date_later')}</p>}
          <TextField label={t('exam_place')} maxLength={120} value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} />
          <Button size="lg" className="w-full" disabled={busy || !count} onClick={save}>{busy && <Spin />}{t('set_exam_for', { n: count })}</Button>
        </>}
      </div>
    </Sheet>
  );
}
