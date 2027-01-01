import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronRight } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { useLang } from '@shared/hooks/useLang';
import { timeText } from '@shared/lib/format';
import { rpc } from '@shared/lib/rpc';
import type { HomeSummary } from '@shared/lib/tips';
import { cn } from '@shared/lib/utils';
import { MarkAttendance } from '@shared/screens/MarkAttendance';

function Batches() {
  const { t } = useLang();
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['home'], queryFn: () => rpc<HomeSummary>('home_summary', {}, { offline: true }), refetchOnMount: 'always' });
  return (
    <Screen title={t('nav_attendance')} sub={t('attendance_sub')}>
      {isLoading ? <Loading /> : error || !data ? <Problem error={error} retry={refetch} /> : !data.batches.length ? <Empty title={t('no_batch_today')} text={t('no_batch_today_text')} /> : data.batches.map((b) => (
        <Link key={b.id} to={`/attendance/${b.id}`} className={cn('flex min-h-[84px] items-center gap-4 rounded-tile px-4 py-3', b.marked ? 'bg-card' : 'bg-tile-sky')}>
          <span className="w-[4.75rem] shrink-0 text-lg font-bold leading-tight">{timeText(b.start)}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-lg font-semibold leading-tight">{b.name}</span><span className="block text-[15px]">{[t('n_students', { n: b.count }), b.room].filter(Boolean).join(', ')}</span></span>
          {b.marked ? <span className="flex items-center gap-1 text-[15px] font-semibold text-success"><Check className="h-5 w-5" strokeWidth={3} aria-hidden />{t('marked')}</span> : <ChevronRight className="shrink-0" aria-label={t('mark')} />}
        </Link>
      ))}
    </Screen>
  );
}
const Attendance = () => {
  const { batch } = useParams();
  return batch ? <MarkAttendance key={batch} batch={batch} Screen={Screen} /> : <Batches />;
};
export default Attendance;
