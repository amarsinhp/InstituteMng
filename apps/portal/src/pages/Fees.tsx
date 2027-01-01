import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Phone, Settings2 } from 'lucide-react';
import { Screen } from '@/components/app/Screen';
import { Sheet } from '@shared/components/app/Sheet';
import { Choice, TextField } from '@shared/components/app/Field';
import { Empty, Loading, Problem, Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { FeeRow, TakeFee } from '@shared/components/fees/TakeFee';
import { Receipt, ReceiptRow } from '@shared/components/fees/Receipt';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { dateText, isMobile, rupees, telLink, todayIn } from '@shared/lib/format';

const PAGE = 30;
type Tab = 'due' | 'overdue' | 'paid' | 'today';

const Fees = () => {
  const { t, lang } = useLang();
  const { isManager } = useInstitute();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('due');
  const [text, setText] = useState(() => new URLSearchParams(window.location.search).get('student') ?? '');
  const [q, setQ] = useState(text);
  const [limit, setLimit] = useState(PAGE);
  const [day, setDay] = useState(todayIn());
  const [fee, setFee] = useState<FeeRow | null>(null);
  const [receipt, setReceipt] = useState<ReceiptRow | null>(null);
  const [cancel, setCancel] = useState<ReceiptRow | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { const id = setTimeout(() => { setQ(text); setLimit(PAGE); }, 300); return () => clearTimeout(id); }, [text]);
  const list = useQuery({ queryKey: ['fee-list', tab, q, limit], enabled: tab !== 'today', placeholderData: keepPreviousData, queryFn: () => rpc<{ total: number; rows: FeeRow[] }>('fee_list', { _q: q, _show: tab, _limit: limit, _offset: 0 }) });
  const receipts = useQuery({ queryKey: ['receipts', day], enabled: tab === 'today', queryFn: () => rpc<ReceiptRow[]>('receipt_list', { _from: day, _to: day }) });
  const total = (receipts.data ?? []).filter((r) => !r.cancelled).reduce((s, r) => s + Number(r.amount), 0);

  const doCancel = async () => {
    setBusy(true);
    try {
      await rpc('cancel_payment', { _payment: cancel!.id, _reason: reason });
      ['fee-list', 'receipts', 'home', 'student'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(t('receipt_was_cancelled'));
      setCancel(null); setReceipt(null); setReason('');
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Screen title={t('nav_fees')} sub={t('fees_sub')} action={<Button asChild variant="outline" size="icon" className="border-0 bg-card"><Link to="/fees/setup" aria-label={t('fee_setup')}><Settings2 aria-hidden /></Link></Button>}>
      <Choice label={t('nav_fees')} value={tab} onChange={(v) => { setTab(v); setLimit(PAGE); }} options={[{ value: 'due', label: t('tab_due') }, { value: 'overdue', label: t('tab_overdue') }, { value: 'paid', label: t('tab_paid') }, { value: 'today', label: t('tab_receipts') }]} />
      {tab !== 'today' ? <>
        <Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('search_name_mobile')} aria-label={t('search_name_mobile')} />
        {list.isLoading ? <Loading /> : list.error && !list.data ? <Problem error={list.error} retry={list.refetch} /> : !list.data?.rows.length ? (
          <Empty title={q ? t('nothing_found') : tab === 'paid' ? t('no_paid') : t('no_dues')} text={q ? t('nothing_found_text') : undefined} />
        ) : <>
          <div className="rows-head grid-cols-[2fr_1.4fr_1.4fr_7rem_10rem] rounded-tile bg-card" aria-hidden><span>{t('student')}</span><span>{t('fee_for')}</span><span>{t('due_date')}</span><span className="text-right">{t('amount')}</span><span /></div>
          <div className="rows">{list.data.rows.map((f) => {
            const due = Number(f.amount) - Number(f.paid);
            const late = due > 0 && f.due_date < todayIn();
            return (
              <article key={f.id} className="row-card flex items-center gap-3 p-3 pl-4 lg:grid lg:grid-cols-[2fr_1.4fr_1.4fr_7rem_10rem] lg:gap-4 lg:px-5">
                <Link to={`/students/${f.student_id}`} className="min-w-0 flex-1 lg:contents">
                  <h2 className="truncate text-base font-semibold">{f.name}</h2>
                  <p className="text-sm text-muted-foreground lg:text-[15px]">{f.fee}</p>
                  <p className={late ? 'text-sm font-semibold text-destructive lg:text-[15px]' : 'text-sm text-muted-foreground lg:text-[15px]'}>{due > 0 ? t(late ? 'was_due' : 'is_due', { date: dateText(f.due_date, lang) }) : t('fully_paid')}</p>
                </Link>
                {due > 0 ? <div className="flex flex-col items-end gap-1.5 lg:contents">
                  <span className="text-right text-lg font-bold">{rupees(due)}</span>
                  <span className="flex justify-end gap-1.5">{late && isMobile(f.mobile) && <Button asChild variant="secondary" size="icon"><a href={telLink(f.mobile!)} aria-label={t('call_name', { name: f.name })}><Phone aria-hidden /></a></Button>}<Button onClick={() => setFee(f)}>{t('take')}</Button></span>
                </div> : <span className="text-right text-lg font-bold">{rupees(f.amount)}</span>}
              </article>
            );
          })}</div>
          {list.data.total > list.data.rows.length && <Button variant="outline" className="w-full border-0 bg-card" disabled={list.isFetching || limit >= 100} onClick={() => setLimit(limit + PAGE)}>{limit >= 100 ? t('search_more') : t('show_more', { n: list.data.total - list.data.rows.length })}</Button>}
        </>}
      </> : <>
        <section className="flex items-end justify-between gap-3 rounded-tile bg-tile-sky p-4">
          <div><p className="text-[28px] font-bold leading-tight">{rupees(total)}</p><p className="text-sm font-medium">{t('collected')}</p></div>
          <TextField label={t('date')} type="date" value={day} max={todayIn()} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </section>
        {receipts.isLoading ? <Loading /> : receipts.error ? <Problem error={receipts.error} retry={receipts.refetch} /> : !receipts.data?.length ? <Empty title={t('no_receipts')} /> : <div className="rows">{receipts.data.map((r) => (
          <button key={r.id} type="button" onClick={() => setReceipt(r)} className="row-card flex w-full items-center gap-3 p-4 text-left lg:px-5">
            <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{r.name}</span><span className="block text-sm text-muted-foreground">{r.no}, {t(`method_${r.method}` as 'method_cash')}</span></span>
            <span className={r.cancelled ? 'text-base font-semibold text-muted-foreground line-through' : 'text-lg font-bold'}>{rupees(r.amount)}</span>
            {r.cancelled && <span className="text-sm font-semibold text-destructive">{t('cancelled')}</span>}
          </button>
        ))}</div>}
      </>}

      {fee && <TakeFee fee={fee} onClose={() => setFee(null)} onDone={(r) => { setFee(null); setReceipt(r); }} />}
      {receipt && !cancel && <Receipt row={receipt} onClose={() => setReceipt(null)} onCancel={isManager ? () => setCancel(receipt) : undefined} />}
      {cancel && (
        <Sheet open onClose={() => setCancel(null)} title={t('cancel_receipt')} text={t('cancel_receipt_text', { no: cancel.no })}>
          <TextField label={t('reason')} value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button variant="destructive" size="lg" className="mt-4 w-full" disabled={busy || reason.trim().length < 3} onClick={doCancel}>{busy && <Spin />}{t('cancel_receipt')}</Button>
        </Sheet>
      )}
    </Screen>
  );
};
export default Fees;
