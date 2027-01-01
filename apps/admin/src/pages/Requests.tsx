import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useLang } from '@shared/hooks/useLang';
import { db } from '@shared/lib/rpc';
import { dateText, telLink } from '@shared/lib/format';
import { Page } from './Page';

interface Request { id: string; name: string; owner_name: string; mobile: string; village: string | null; note: string | null; created_at: string }

// Institutes that asked to join from our first page.
const Requests = () => {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['requests'], refetchOnMount: 'always', queryFn: async () => {
    const { data, error } = await db.from('institute_requests').select('*').eq('status', 'new').order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return data as Request[];
  } });
  const close = async (id: string) => {
    const { error } = await db.from('institute_requests').update({ status: 'closed' }).eq('id', id);
    if (error) { toast.error(error.message); return; }
    ['requests', 'admin-overview'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  };
  return (
    <Page title={t('requests')} sub={t('requests_sub')}>
      {isLoading ? <Loading /> : error ? <Problem error={error} retry={refetch} /> : !data?.length ? <Empty title={t('no_requests')} /> : data.map((r) => (
        <article key={r.id} className="flex flex-wrap items-center gap-2 rounded-tile bg-card p-4">
          <div className="min-w-[14rem] flex-1"><h2 className="text-base font-bold">{r.name}</h2><p className="text-[15px]">{[r.owner_name, r.village, r.note].filter(Boolean).join(', ')}</p><p className="text-sm text-muted-foreground">{dateText(r.created_at, lang)}</p></div>
          <Button asChild variant="ink"><a href={telLink(r.mobile)}>{t('call')}</a></Button><Button onClick={() => navigate(`/institutes/new?request=${r.id}`)}>{t('add')}</Button><Button variant="ghost" onClick={() => close(r.id)}>{t('close')}</Button>
        </article>
      ))}
    </Page>
  );
};
export default Requests;
