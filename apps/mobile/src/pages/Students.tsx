import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { CallButtons } from '@/components/Person';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { StudentPhoto } from '@shared/components/app/StudentPhoto';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { useLang } from '@shared/hooks/useLang';
import { rupees } from '@shared/lib/format';
import { rpc } from '@shared/lib/rpc';

interface Row { id: string; name: string; mobile: string | null; photo_url: string | null; batches: string | null; due: number }
const PAGE = 25;

export function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useLang();
  return <div className="relative"><Search className="pointer-events-none absolute left-4 top-4 h-5 w-5 text-muted-foreground" aria-hidden /><Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={t('search_name_mobile')} aria-label={t('search_name_mobile')} className="h-[52px] rounded-2xl border-0 pl-12" /></div>;
}
// Waits until the person stops typing.
export function useTyped(first = ''): [string, (v: string) => void, string] {
  const [text, setText] = useState(first);
  const [q, setQ] = useState(first);
  useEffect(() => { const id = setTimeout(() => setQ(text), 300); return () => clearTimeout(id); }, [text]);
  return [text, setText, q];
}

const Students = () => {
  const { t } = useLang();
  const [text, setText, q] = useTyped();
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [q]);
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['students', 'app', q, limit], placeholderData: keepPreviousData, refetchOnMount: 'always',
    queryFn: () => rpc<{ total: number; rows: Row[] }>('search_students', { _q: q, _active: true, _limit: limit, _offset: 0 }, { offline: true }),
  });
  return (
    <Screen title={t('nav_students')} sub={data ? t('n_students', { n: data.total }) : undefined} action={<Button asChild><Link to="/admit">{t('admit')}</Link></Button>}>
      <SearchBox value={text} onChange={setText} />
      {isLoading ? <Loading /> : error && !data ? <Problem error={error} retry={refetch} /> : !data?.rows.length ? <Empty title={t(q ? 'nothing_found' : 'no_students')} text={t(q ? 'nothing_found_text' : 'no_students_text')} /> : <>
        <ul aria-busy={isFetching} className="divide-y divide-border rounded-tile bg-card px-4">{data.rows.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3">
            <Link to={`/students/${s.id}`} className="flex min-w-0 flex-1 items-center gap-3"><StudentPhoto url={s.photo_url} name={s.name} /><span className="min-w-0"><span className="block truncate text-base font-semibold">{s.name || t('no_name')}</span><span className="block truncate text-sm text-muted-foreground">{s.batches || t('no_batch')}</span>{Number(s.due) > 0 && <span className="block text-sm font-bold text-destructive">{t('due_n', { amount: rupees(s.due) })}</span>}</span></Link>
            <CallButtons name={s.name} mobile={s.mobile} />
          </li>))}</ul>
        {data.total > data.rows.length && <Button variant="outline" className="w-full border-0 bg-card" disabled={isFetching || limit >= 100} onClick={() => setLimit(limit + PAGE)}>{limit >= 100 ? t('search_more') : t('show_more', { n: data.total - data.rows.length })}</Button>}
      </>}
    </Screen>
  );
};
export default Students;
