import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Screen } from '@/components/app/Screen';
import { Choice } from '@shared/components/app/Field';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { StudentPhoto } from '@shared/components/app/StudentPhoto';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { rupees } from '@shared/lib/format';

const PAGE = 30;
interface Row { id: string; name: string; mobile: string | null; photo_url: string | null; batches: string | null; due: number }

const Students = () => {
  const { t } = useLang();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [show, setShow] = useState<'active' | 'old'>('active');
  useEffect(() => { const id = setTimeout(() => { setQ(text); setPage(0); }, 300); return () => clearTimeout(id); }, [text]);

  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['students', q, show, page], placeholderData: keepPreviousData, refetchOnMount: 'always',
    queryFn: () => rpc<{ total: number; rows: Row[] }>('search_students', { _q: q, _active: show === 'active', _limit: PAGE, _offset: page * PAGE }),
  });
  const last = data ? Math.max(0, Math.ceil(data.total / PAGE) - 1) : 0;

  return (
    <Screen title={t('nav_students')} sub={data ? t('n_students', { n: data.total }) : undefined} action={<Button asChild><Link to="/admit">{t('admit')}</Link></Button>}>
      <div className="tools"><Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('search_name_mobile')} aria-label={t('search_name_mobile')} />
      <Choice label={t('nav_students')} value={show} onChange={(v) => { setShow(v); setPage(0); }} options={[{ value: 'active', label: t('active') }, { value: 'old', label: t('left_students') }]} /></div>
      {isLoading ? <Loading /> : error && !data ? <Problem error={error} retry={refetch} /> : !data?.rows.length ? (
        q ? <Empty title={t('nothing_found')} text={t('nothing_found_text')} /> : <Empty title={t('no_students')} text={t('no_students_text')}>{show === 'active' && <Button asChild><Link to="/admit">{t('admit_student')}</Link></Button>}</Empty>
      ) : <>
        <div className="rows-head grid-cols-[2.75rem_2fr_1fr_2fr_7rem] rounded-tile bg-card" aria-hidden><span /><span>{t('student')}</span><span>{t('mobile')}</span><span>{t('batch')}</span><span className="text-right">{t('due')}</span></div>
        <ul className="rows" aria-busy={isFetching}>
          {data.rows.map((s) => (
            <li key={s.id}><Link to={`/students/${s.id}`} className="row-card flex items-center gap-3 p-3 lg:grid lg:grid-cols-[2.75rem_2fr_1fr_2fr_7rem] lg:gap-4 lg:px-5">
              <StudentPhoto url={s.photo_url} name={s.name} />
              <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{s.name || t('no_name')}</span><span className="block truncate text-sm text-muted-foreground lg:hidden">{s.batches || t('no_batch')}</span></span>
              <span className="hidden text-[15px] lg:block">{s.mobile}</span><span className="hidden truncate text-[15px] lg:block">{s.batches || t('no_batch')}</span>
              {Number(s.due) > 0 && <span className="text-right"><span className="block text-base font-bold">{rupees(s.due)}</span><span className="block text-xs font-medium text-muted-foreground lg:hidden">{t('due')}</span></span>}
            </Link></li>
          ))}
        </ul>
        {last > 0 && <nav aria-label={t('pages')} className="flex items-center justify-between pt-1">
          <Button variant="outline" className="border-0 bg-card" disabled={!page} onClick={() => { setPage(page - 1); scrollTo(0, 0); }}>{t('previous')}</Button>
          <span className="text-sm font-semibold">{page + 1} / {last + 1}</span>
          <Button variant="outline" className="border-0 bg-card" disabled={page >= last} onClick={() => { setPage(page + 1); scrollTo(0, 0); }}>{t('next')}</Button>
        </nav>}
      </>}
    </Screen>
  );
};
export default Students;
