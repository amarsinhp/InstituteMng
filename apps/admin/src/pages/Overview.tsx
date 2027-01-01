import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { Loading, Problem } from '@shared/components/app/States';
import { Key, useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { dateText, todayIn } from '@shared/lib/format';
import { Page } from './Page';

export interface AdminOverview {
  institutes: number; working: number; paused: number; live: number; new_30_days: number; students: number; requests: number; work_total: number;
  work: { kind: 'pending' | 'no_login' | 'code' | 'ending'; id: string; name: string; day: string | null }[];
}

const Overview = () => {
  const { t, lang } = useLang();
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['admin-overview'], refetchOnMount: 'always', queryFn: () => rpc<AdminOverview>('admin_overview') });
  if (isLoading) return <Page title={t('overview')}><Loading /></Page>;
  if (error || !data) return <Page title={t('overview')}><Problem error={error} retry={refetch} /></Page>;
  const tiles: [string, Key, string, string][] = [
    [String(data.working), 'working_institutes', 'bg-tile-lime', '/institutes?status=approved'], [data.students.toLocaleString('en-IN'), 'students_all', 'bg-tile-sky', '/institutes'],
    [String(data.live), 'live_websites', 'bg-tile-lilac', '/institutes'], [String(data.paused), 'paused_institutes', 'bg-tile-rose', '/institutes?status=suspended'],
  ];
  return (
    <Page title={t('overview')} sub={t('overview_sub', { n: data.institutes, m: data.new_30_days })}>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:gap-4">{tiles.map(([n, k, c, to]) => <Link key={k} to={to} className={`rounded-tile p-4 ${c}`}><p className="text-[28px] font-bold leading-tight lg:text-[40px]">{n}</p><p className="text-sm font-medium">{t(k)}</p></Link>)}</div>
      <h2 className="px-1 pt-4 text-lg font-bold">{t('to_do')}</h2>
      {data.requests > 0 && <Link to="/requests" className="flex min-h-[60px] items-center gap-3 rounded-tile bg-card px-4 text-base font-semibold"><span className="flex-1">{t('n_requests', { n: data.requests })}</span><ChevronRight aria-hidden /></Link>}
      {data.work.length > 0 && <div className="grid gap-2.5 lg:grid-cols-2 lg:gap-3.5">{data.work.map((w) => (
        <Link key={w.kind + w.id} to={`/institutes/${w.id}`} className="flex min-h-[60px] items-center gap-3 rounded-tile bg-card px-4 py-2.5">
          <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{w.name}</span><span className="block text-sm text-muted-foreground">{t(w.kind === 'ending' && w.day && w.day < todayIn() ? 'work_ended' : `work_${w.kind}`, { date: dateText(w.day, lang) })}</span></span><ChevronRight aria-hidden />
        </Link>
      ))}</div>}
      {data.work_total > data.work.length && <p className="px-1 text-[15px]">{t('and_more', { n: data.work_total - data.work.length })}</p>}
      {!data.requests && !data.work.length && <p className="rounded-tile bg-card p-5 text-[15px]">{t('nothing_to_do')}</p>}
    </Page>
  );
};
export default Overview;
