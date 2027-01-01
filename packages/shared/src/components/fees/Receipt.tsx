import { Printer, MessageCircle } from 'lucide-react';
import { Sheet } from '@shared/components/app/Sheet';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { Key, useLang } from '@shared/hooks/useLang';
import { dateText, isMobile, rupees, waLink } from '@shared/lib/format';

export interface ReceiptRow { id: string; no: string; at: string; amount: number; method: string; ref: string | null; name: string; mobile: string | null; fee: string; cancelled: boolean; reason: string | null }

export function Receipt({ row, onClose, onCancel }: { row: ReceiptRow; onClose: () => void; onCancel?: () => void }) {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const lines: [string, string][] = [
    [t('receipt_no'), row.no], [t('date'), dateText(row.at, lang)], [t('student'), row.name], [t('fee_for'), row.fee],
    [t('paid_by'), `${t(`method_${row.method}` as Key)}${row.ref ? ` (${row.ref})` : ''}`],
  ];
  return (
    <Sheet open onClose={onClose} title={t('receipt')}>
      <div className="print-area rounded-2xl bg-background p-5">
        <div className="text-center"><h3 className="text-xl font-bold">{me?.org_name}</h3>{me?.phone && <p className="text-sm">{me.phone}</p>}</div>
        {row.cancelled && <p className="mt-3 rounded-xl bg-tile-rose p-2.5 text-center text-[15px] font-bold">{t('receipt_cancelled', { reason: row.reason ?? '' })}</p>}
        <dl className="mt-4 divide-y divide-border">
          {lines.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5 text-[15px]"><dt>{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
        </dl>
        <p className="mt-3 flex items-baseline justify-between border-t-2 border-foreground pt-3"><span className="text-base font-semibold">{t('amount_paid')}</span><span className="text-[28px] font-bold">{rupees(row.amount)}</span></p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="ink" onClick={() => window.print()}><Printer aria-hidden />{t('print')}</Button>
        {isMobile(row.mobile) && !row.cancelled && <Button asChild><a target="_blank" rel="noreferrer" href={waLink(row.mobile!, t('msg_receipt', { name: row.name, amount: rupees(row.amount), no: row.no, date: dateText(row.at, lang), institute: me?.org_name ?? '' }))}><MessageCircle aria-hidden />{t('send_whatsapp')}</a></Button>}
        {onCancel && !row.cancelled && <Button variant="ghost" className="ml-auto text-destructive" onClick={onCancel}>{t('cancel_receipt')}</Button>}
      </div>
    </Sheet>
  );
}
