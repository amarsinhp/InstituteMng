import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { Screen } from '@/components/app/Screen';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { timeText } from '@shared/lib/format';
import type { HomeSummary } from '@shared/lib/tips';
import { MarkAttendance } from '@shared/screens/MarkAttendance';

// List of today's batches.
function Today() {
  const { t } = useLang();
  const { isOffice, isManager } = useInstitute();
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['home'], queryFn: () => rpc<HomeSummary>('home_summary', {}, { offline: true }), refetchOnMount: 'always' });
  return (
    <Screen title={t('nav_attendance')} sub={t('attendance_sub')} back="/dashboard">
      {isLoading ? <Loading /> : error || !data ? <Problem error={error} retry={refetch} /> : data.batches.length === 0 ? (
        <Empty title={t('no_batch_today')} text={t('no_batch_today_text')}>{isManager && <Button asChild><Link to="/batches">{t('make_batch')}</Link></Button>}</Empty>
      ) : <div className="grid gap-2.5 md:grid-cols-2 lg:gap-3.5 xl:grid-cols-3">{data.batches.map((b) => (
        <Link key={b.id} to={`/attendance/${b.id}`} className="flex min-h-[68px] items-center gap-3 rounded-tile bg-card px-4 py-3">
          <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{b.name}</span><span className="block text-sm text-muted-foreground">{[timeText(b.start), b.course, t('n_students', { n: b.count })].filter(Boolean).join(', ')}</span></span>
          {b.marked ? <span className="flex items-center gap-1 text-sm font-semibold text-success"><Check className="h-4 w-4" aria-hidden />{t('marked')}</span> : <span className="text-sm font-semibold text-primary">{t('mark')}</span>}
        </Link>
      ))}</div>}
      {isOffice && <Button asChild variant="ghost" className="w-full"><Link to="/attendance/records">{t('old_records')}</Link></Button>}
    </Screen>
  );
}

const Attendance = () => {
  const { batch } = useParams();
  return batch ? <MarkAttendance key={batch} batch={batch} Screen={Screen} /> : <Today />;
};
export default Attendance;
