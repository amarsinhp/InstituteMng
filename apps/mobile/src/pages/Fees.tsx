import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Screen } from '@/components/Screen';
import { Choice } from '@shared/components/app/Field';
import { Empty, Loading, Problem } from '@shared/components/app/States';
import { Receipt, ReceiptRow } from '@shared/components/fees/Receipt';
import { FeeRow, TakeFee } from '@shared/components/fees/TakeFee';
import { Button } from '@shared/components/ui/button';
import { useLang } from '@shared/hooks/useLang';
import { dateText, rupees, todayIn } from '@shared/lib/format';
import { rpc } from '@shared/lib/rpc';
import { cn } from '@shared/lib/utils';
import { SearchBox, useTyped } from './Students';

const PAGE = 25;
type Tab = 'due' | 'overdue' | 'today';

// Find the student, take the fee, send the receipt. Cancelling a receipt is in the partner portal.
const Fees = () => {
  const { t, lang } = useLang();
  const params = useSearchParams()[0];
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'today' ? 'today' : 'due');
  const [text, setText, q] = useTyped(params.get('student') ?? '');
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [q, tab]);
  const [fee, setFee] = useState<FeeRow | null>(null);
  const [receipt, setReceipt] = useState<ReceiptRow | null>(null);
  const list = useQuery({ queryKey: ['fee-list', tab, q, limit, 'app'], enabled: tab !== 'today', placeholderData: keepPreviousData, refetchOnMount: 'always', queryFn: () => rpc<{ total: number; rows: FeeRow[] }>('fee_list', { _q: q, _show: tab, _limit: limit, _offset: 0 }) });
  const receipts = useQuery({ queryKey: ['receipts', todayIn()], enabled: tab === 'today', refetchOnMount: 'always', queryFn: () => rpc<ReceiptRow[]>('receipt_list', { _from: todayIn(), _to: todayIn() }) });
  const total = (receipts.data ?? []).filter((r) => !r.cancelled).reduce((s, r) => s + Number(r.amount), 0);
  return (
    <Screen title={t('nav_fees')}>
      {tab !== 'today' && <SearchBox value={text} onChange={setText} />}
      <Choice label={t('nav_fees')} value={tab} onChange={setTab} options={[{ value: 'due', label: t('tab_due') }, { value: 'overdue', label: t('tab_overdue') }, { value: 'today', label: t('today_receipts') }]} />
      {tab !== 'today' ? (list.isLoading ? <Loading /> : list.error && !list.data ? <Problem error={list.error} retry={list.refetch} /> : !list.data?.rows.length ? <Empty title={t(q ? 'nothing_found' : 'no_dues')} text={q ? t('nothing_found_text') : undefined} /> : <>
        <ul aria-busy={list.isFetching} className="divide-y divide-border rounded-tile bg-card pl-4 pr-3">{list.data.rows.map((f) => { const late = f.due_date < todayIn(); return (
          <li key={f.id} className="flex items-center gap-3 py-3"><Link to={`/students/${f.student_id}`} className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{f.name}</span><span className="block text-lg font-bold leading-tight">{rupees(Number(f.amount) - Number(f.paid))}</span><span className={cn('text-sm', late ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{t(late ? 'was_due' : 'is_due', { date: dateText(f.due_date, lang) })}</span></Link><Button size="lg" onClick={() => setFee(f)}>{t('take')}</Button></li>
        ); })}</ul>
        {list.data.total > list.data.rows.length && <Button variant="outline" className="w-full border-0 bg-card" disabled={list.isFetching || limit >= 100} onClick={() => setLimit(limit + PAGE)}>{limit >= 100 ? t('search_more') : t('show_more', { n: list.data.total - list.data.rows.length })}</Button>}
      </>) : receipts.isLoading ? <Loading /> : receipts.error ? <Problem error={receipts.error} retry={receipts.refetch} /> : <>
        <section className="rounded-tile bg-tile-sky p-5"><p className="text-[34px] font-bold leading-none">{rupees(total)}</p><p className="mt-1 text-base">{t('collected_today')}</p></section>
        {!receipts.data?.length ? <Empty title={t('no_receipts')} /> : <ul className="divide-y divide-border rounded-tile bg-card px-4">{receipts.data.map((r) => (
          <li key={r.id}><button type="button" onClick={() => setReceipt(r)} className="flex min-h-[64px] w-full items-center gap-3 py-2.5 text-left"><span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{r.name}</span><span className="text-sm text-muted-foreground">{r.no}, {t(`method_${r.method}` as 'method_cash')}</span></span><span className={cn('text-lg font-bold', r.cancelled && 'text-muted-foreground line-through')}>{rupees(r.amount)}</span></button></li>
        ))}</ul>}
      </>}
      {fee && <TakeFee fee={fee} onClose={() => setFee(null)} onDone={(r) => { setFee(null); setReceipt(r); }} />}
      {receipt && <Receipt row={receipt} onClose={() => setReceipt(null)} />}
    </Screen>
  );
};
export default Fees;
