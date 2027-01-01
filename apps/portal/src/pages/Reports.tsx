import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, Printer } from 'lucide-react';
import { Screen } from '@/components/app/Screen';
import { Choice, TextField } from '@shared/components/app/Field';
import { Loading, Problem } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { Key, useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { download, toCsv } from '@shared/lib/csv';
import { dateText, rupees, todayIn } from '@shared/lib/format';
import type { ReceiptRow } from '@shared/components/fees/Receipt';
import type { FeeRow } from '@shared/components/fees/TakeFee';

interface Summary { admissions: number; enquiries: number; converted: number; collected: number; by_method: Record<string, number>; due_total: number; marked: number; present: number; sources: { source: string; enquiries: number; admitted: number }[] }

const shift = (d: string, days: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + days); return x.toISOString().slice(0, 10); };

const Reports = () => {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const today = todayIn();
  const [range, setRange] = useState<'today' | 'week' | 'month' | 'year' | 'own'>('month');
  const [own, setOwn] = useState({ from: today, to: today });
  const year = Number(today.slice(5, 7)) >= 4 ? today.slice(0, 4) : String(Number(today.slice(0, 4)) - 1);
  const { from, to } = range === 'own' ? own : { to: today, from: { today, week: shift(today, -6), month: `${today.slice(0, 8)}01`, year: `${year}-04-01` }[range] };
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['report', from, to], enabled: from <= to, queryFn: () => rpc<Summary>('report_summary', { _from: from, _to: to }) });
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '0%');

  const receipts = async () => {
    try {
      const rows: ReceiptRow[] = [];
      for (;;) { const r = await rpc<ReceiptRow[]>('receipt_list', { _from: from, _to: to, _offset: rows.length }); rows.push(...r); if (r.length < 1000) break; }
      download(`receipts ${from} ${to}.csv`, toCsv([t('receipt_no'), t('date'), t('student'), t('mobile'), t('fee_for'), t('amount'), t('paid_by'), t('reference'), t('cancelled')], rows.map((r) => [r.no, dateText(r.at, lang), r.name, r.mobile, r.fee, Number(r.amount), t(`method_${r.method}` as Key), r.ref, r.cancelled ? r.reason : ''])));
    } catch (e) { toast.error((e as Error).message); }
  };
  const dues = async () => {
    try {
      const all: FeeRow[] = [];
      for (let o = 0; ; o += 100) { const r = await rpc<{ total: number; rows: FeeRow[] }>('fee_list', { _show: 'due', _limit: 100, _offset: o }); all.push(...r.rows); if (all.length >= r.total || !r.rows.length) break; }
      download(`dues ${today}.csv`, toCsv([t('student'), t('mobile'), t('fee_for'), t('due_date'), t('fee_total'), t('paid'), t('due')], all.map((f) => [f.name, f.mobile, f.fee, dateText(f.due_date, lang), Number(f.amount), Number(f.paid), Number(f.amount) - Number(f.paid)])));
    } catch (e) { toast.error((e as Error).message); }
  };

  const tile = 'rounded-tile p-4';
  const big = 'text-[25px] font-bold leading-tight';
  return (
    <Screen title={t('nav_reports')} action={<Button variant="outline" size="icon" className="border-0 bg-card" aria-label={t('print')} onClick={() => window.print()}><Printer aria-hidden /></Button>}>
      <Choice label={t('nav_reports')} value={range} onChange={setRange} options={(['today', 'week', 'month', 'year', 'own'] as const).map((r) => ({ value: r, label: t(`range_${r}`) }))} />
      {range === 'own' && <div className="grid max-w-xl grid-cols-2 gap-3 rounded-tile bg-card p-4"><TextField label={t('from_date')} type="date" max={today} value={own.from} onChange={(e) => setOwn({ ...own, from: e.target.value })} error={own.from > own.to ? t('date_error') : undefined} /><TextField label={t('to_date')} type="date" max={today} value={own.to} onChange={(e) => setOwn({ ...own, to: e.target.value })} /></div>}
      {isLoading ? <Loading /> : error ? <Problem error={error} retry={refetch} /> : data && (
        <div className="print-area space-y-2.5">
          <p className="px-1 text-sm font-medium text-muted-foreground">{me?.org_name}, {dateText(from, lang)}{from !== to && ` ${t('till')} ${dateText(to, lang)}`}</p>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <section className={`${tile} bg-tile-sky`}><p className={big}>{rupees(data.collected)}</p><p className="text-sm font-medium">{t('collected')}</p></section>
            <section className={`${tile} bg-tile-rose`}><p className={big}>{rupees(data.due_total)}</p><p className="text-sm font-medium">{t('all_due_now')}</p></section>
            <section className={`${tile} bg-tile-lime`}><p className={big}>{data.admissions}</p><p className="text-sm font-medium">{t('admissions')}</p></section>
            <section className={`${tile} bg-tile-lilac`}><p className={big}>{data.marked ? pct(data.present, data.marked) : t('none')}</p><p className="text-sm font-medium">{t('attendance_rate')}</p></section>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            <section className={`${tile} bg-card`}><h2 className="mb-2 text-base font-bold">{t('how_paid')}</h2>
              {Object.keys(data.by_method).length ? <dl className="divide-y divide-border">{Object.entries(data.by_method).map(([m, v]) => <div key={m} className="flex justify-between py-2 text-[15px]"><dt>{t(`method_${m}` as Key)}</dt><dd className="font-bold">{rupees(v)}</dd></div>)}</dl> : <p className="text-[15px] text-muted-foreground">{t('no_receipts')}</p>}
            </section>
            <section className={`${tile} bg-card`}><h2 className="mb-2 text-base font-bold">{t('enquiry_to_admission')}</h2>
              {data.enquiries ? <table className="w-full text-[15px]"><thead><tr className="text-left text-sm text-muted-foreground"><th className="py-1 font-medium">{t('source')}</th><th className="text-right font-medium">{t('nav_enquiries')}</th><th className="text-right font-medium">{t('admitted_n')}</th></tr></thead>
                <tbody>{data.sources.map((s) => <tr key={s.source} className="border-t border-border"><td className="py-2">{t(`source_${s.source}` as Key)}</td><td className="text-right">{s.enquiries}</td><td className="text-right font-bold">{s.admitted}</td></tr>)}<tr className="border-t-2 border-foreground font-bold"><td className="py-2">{t('total')}</td><td className="text-right">{data.enquiries}</td><td className="text-right">{data.converted} ({pct(data.converted, data.enquiries)})</td></tr></tbody></table> : <p className="text-[15px] text-muted-foreground">{t('no_enquiries')}</p>}
            </section>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2"><Button variant="ink" onClick={receipts}><Download aria-hidden />{t('excel_receipts')}</Button><Button variant="ink" onClick={dues}><Download aria-hidden />{t('excel_dues')}</Button></div>
      <p className="px-1 text-sm text-muted-foreground">{t('pdf_hint')}</p>
    </Screen>
  );
};
export default Reports;
