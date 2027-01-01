import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { CallButtons } from '@/components/Person';
import { Choice, TextField } from '@shared/components/app/Field';
import { Sheet } from '@shared/components/app/Sheet';
import { Empty, Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { dateText, todayIn } from '@shared/lib/format';
import { db } from '@shared/lib/rpc';
import { cn } from '@shared/lib/utils';
import { CLOSED, COLUMNS, Enquiry, inDays, nameOf, saveCall } from './enquiry';
import { CallOn } from './NewEnquiry';
import { SearchBox, useTyped } from './Students';

const PAGE = 25;
type Tab = 'new' | 'today' | 'all';

// One enquiry: call, then write in two taps what happened.
function EnquirySheet({ e, onClose }: { e: Enquiry; onClose: () => void }) {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [on, setOn] = useState(inDays(3));
  const [busy, setBusy] = useState(false);
  const name = nameOf(e), mobile = e.contact_info?.mobile ?? null;
  const save = async () => {
    setBusy(true);
    try { await saveCall(me!.org_id!, user!.id, e, { status, note, call_on: status === 'not_interested' ? '' : on }); ['home', 'enquiries'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success(t('saved')); onClose(); }
    catch (x) { toast.error(navigator.onLine ? (x as Error).message : t('no_internet_text')); setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title={name} text={[e.interested_in, e.contact_info?.address?.city, dateText(e.inquiry_date, lang)].filter(Boolean).join(', ')}>
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-2xl bg-background p-3 pl-4"><span className="text-lg font-bold">{mobile}</span><CallButtons name={name} mobile={mobile} message={t('msg_enquiry', { name, institute: me?.org_name ?? '' })} /></div>
        {e.notes && <p className="text-[15px]">{e.notes}</p>}
        {e.student_id ? <Button asChild className="w-full"><Link to={`/students/${e.student_id}`}>{t('open')}</Link></Button> : <>
          <Button asChild size="lg" className="w-full"><Link to={`/admit?enquiry=${e.id}`}>{t('admit_student')}</Link></Button>
          <div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('what_said')}</p><div className="[&_button[aria-checked=false]]:bg-background"><Choice<string> label={t('what_said')} value={status} onChange={setStatus} options={[{ value: 'interested', label: t('said_yes') }, { value: 'follow_up', label: t('said_later') }, { value: 'contacted', label: t('said_nothing') }, { value: 'not_interested', label: t('said_no') }]} /></div></div>
          {status && <>{status !== 'not_interested' && <CallOn value={on} onChange={setOn} />}<TextField label={t('note')} value={note} onChange={(x) => setNote(x.target.value)} /><Button variant="ink" size="lg" className="w-full" disabled={busy} onClick={save}>{busy && <Spin />}{t('save')}</Button></>}
        </>}
      </div>
    </Sheet>
  );
}

const Enquiries = () => {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('new');
  const [text, setText, q] = useTyped();
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [q, tab]);
  const list = useQuery({ queryKey: ['enquiries', tab, q, limit], placeholderData: keepPreviousData, refetchOnMount: 'always', queryFn: async () => {
    let x = db.from('inquiries').select(COLUMNS, { count: 'exact' }).eq('organization_id', me!.org_id).eq('is_active', true);
    const words = q.replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean);
    // A search looks in all enquiries. Every word must be found in the name or the mobile number.
    if (words.length) for (const w of words) x = x.or(`personal_info->>first_name.ilike.*${w}*,personal_info->>last_name.ilike.*${w}*,contact_info->>mobile.like.*${w}*`);
    else if (tab === 'new') x = x.eq('status', 'new');
    else if (tab === 'today') x = x.lte('next_follow_up_date', todayIn()).not('status', 'in', `(${CLOSED.join(',')})`);
    const { data, error, count } = await x.order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return { rows: data as unknown as Enquiry[], total: count ?? 0 };
  } });
  const one = useQuery({ queryKey: ['enquiries', 'one', id], enabled: !!id, queryFn: async () => { const { data, error } = await db.from('inquiries').select(COLUMNS).eq('id', id).maybeSingle(); if (error) throw error; return data as unknown as Enquiry | null; } });
  const { data, error, isLoading, isFetching, refetch } = list;
  return (
    <Screen title={t('nav_enquiries')} action={<Button asChild><Link to="/inquiries/new"><Plus aria-hidden />{t('add')}</Link></Button>}>
      <SearchBox value={text} onChange={setText} />
      {!q && <Choice label={t('nav_enquiries')} value={tab} onChange={setTab} options={[{ value: 'new', label: t('tab_new') }, { value: 'today', label: t('call_today') }, { value: 'all', label: t('tab_all') }]} />}
      {isLoading ? <Loading /> : error && !data ? <Problem error={error} retry={refetch} /> : !data?.rows.length ? <Empty title={t(q ? 'nothing_found' : tab === 'today' ? 'no_calls_today' : 'no_enquiries')} text={q ? t('nothing_found_text') : undefined} /> : <>
        <ul aria-busy={isFetching} className="divide-y divide-border rounded-tile bg-card px-4">{data.rows.map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-3"><Link to={`/inquiries/${e.id}`} className="min-w-0 flex-1"><span className={cn('block truncate text-base font-semibold', e.status === 'not_interested' && 'text-muted-foreground')}>{nameOf(e) || t('no_name')}</span><span className="block truncate text-sm text-muted-foreground">{[e.interested_in, e.contact_info?.address?.city].filter(Boolean).join(', ')}</span><span className="text-sm font-semibold">{e.status === 'admitted' ? t('admitted_n') : e.next_follow_up_date && !CLOSED.includes(e.status) ? t('call_on', { date: dateText(e.next_follow_up_date, lang, { day: 'numeric', month: 'short' }) }) : dateText(e.inquiry_date, lang, { day: 'numeric', month: 'short' })}</span></Link><CallButtons name={nameOf(e)} mobile={e.contact_info?.mobile} message={t('msg_enquiry', { name: nameOf(e), institute: me?.org_name ?? '' })} /></li>
        ))}</ul>
        {data.total > data.rows.length && <Button variant="outline" className="w-full border-0 bg-card" disabled={isFetching || limit >= 100} onClick={() => setLimit(limit + PAGE)}>{limit >= 100 ? t('search_more') : t('show_more', { n: data.total - data.rows.length })}</Button>}
      </>}
      {id && one.data && <EnquirySheet key={id} e={one.data} onClose={() => navigate('/inquiries', { replace: true })} />}
    </Screen>
  );
};
export default Enquiries;
