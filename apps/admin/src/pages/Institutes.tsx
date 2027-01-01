import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Choice } from '@shared/components/app/Field';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { brandInitials } from '@shared/lib/format';
import { cn } from '@shared/lib/utils';
import { Page } from './Page';

export type Status = 'pending' | 'approved' | 'rejected' | 'suspended' | 'expired';
export type Plan = 'trial' | 'basic' | 'pro' | 'enterprise';
interface Row { id: string; name: string; owner_name: string; phone: string; logo_url: string | null; city: string | null; status: Status; plan: Plan; max_students: number; students: number; slug: string | null; live: boolean }
const PAGE = 30;

const Institutes = () => {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const status = (['pending', 'approved', 'suspended'] as const).find((s) => s === params.get('status')) ?? 'all';
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => { const id = setTimeout(() => { setQ(text); setPage(0); }, 300); return () => clearTimeout(id); }, [text]);
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['admin-institutes', status, q, page], placeholderData: keepPreviousData, refetchOnMount: 'always',
    queryFn: () => rpc<{ total: number; rows: Row[] }>('admin_institutes', { _q: q, _status: status === 'all' ? null : status, _limit: PAGE, _offset: page * PAGE }),
  });
  const last = data ? Math.max(0, Math.ceil(data.total / PAGE) - 1) : 0;
  return (
    <Page title={t('institutes')} sub={data ? t('n_institutes', { n: data.total }) : undefined} action={<Button asChild><Link to="/institutes/new">{t('add_institute')}</Link></Button>}>
      <div className="tools"><Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('search_institute')} aria-label={t('search_institute')} />
      <Choice label={t('status')} value={status} onChange={(v) => { setParams(v === 'all' ? {} : { status: v }); setPage(0); }} options={(['all', 'approved', 'pending', 'suspended'] as const).map((s) => ({ value: s, label: t(`status_${s}`) }))} /></div>
      {isLoading ? <Loading /> : error && !data ? <Problem error={error} retry={refetch} /> : !data?.rows.length ? <Empty title={t('nothing_found')} /> : <>
        <ul className="rows">{data.rows.map((r) => (
          <li key={r.id}><Link to={`/institutes/${r.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 row-card p-3.5 md:grid-cols-[auto_2fr_1fr_1fr_8rem] lg:gap-x-6 lg:px-5">
            {r.logo_url ? <img src={r.logo_url} alt="" className="h-11 w-11 rounded-2xl bg-background object-contain" /> : <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tile-sky font-bold">{brandInitials(r.name)}</span>}
            <span className="min-w-0"><span className="block truncate text-base font-semibold">{r.name}</span><span className="block truncate text-sm text-muted-foreground">{[r.owner_name, r.city].filter(Boolean).join(', ')}</span></span>
            <span className="hidden text-[15px] md:block"><b>{r.students}</b> / {r.max_students}<span className="block text-sm text-muted-foreground">{t('nav_students')}</span></span>
            <span className="hidden text-[15px] md:block">{t(`plan_${r.plan}`)}<span className="block truncate text-sm text-muted-foreground">{r.live ? r.slug : t('no_live_site')}</span></span>
            <span className={cn('justify-self-end rounded-full px-3 py-1 text-sm font-semibold', r.status === 'approved' ? 'bg-tile-lime' : r.status === 'pending' ? 'bg-tile-lilac' : 'bg-tile-rose')}>{t(`status_${r.status}`)}</span>
          </Link></li>
        ))}</ul>
        {last > 0 && <nav aria-label={t('pages')} className="flex items-center justify-between pt-1"><Button variant="outline" className="border-0 bg-card" disabled={!page} onClick={() => setPage(page - 1)}>{t('previous')}</Button><span className="text-sm font-semibold">{page + 1} / {last + 1}</span><Button variant="outline" className="border-0 bg-card" disabled={page >= last} onClick={() => setPage(page + 1)}>{t('next')}</Button></nav>}
      </>}
    </Page>
  );
};
export default Institutes;
