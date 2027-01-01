import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Sheet } from '@shared/components/app/Sheet';
import { Choice, TextField } from '@shared/components/app/Field';
import { Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { db, rpc } from '@shared/lib/rpc';
import { dateText, rupees, todayIn } from '@shared/lib/format';
import type { ReceiptRow } from './Receipt';

export interface FeeRow { id: string; student_id: string; amount: number; paid: number; due_date: string; fee: string; name: string; mobile: string | null }
export type Method = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'cheque';
export const METHODS: Method[] = ['cash', 'upi', 'bank_transfer', 'cheque', 'card'];

export function TakeFee({ fee, onClose, onDone }: { fee: FeeRow; onClose: () => void; onDone: (r: ReceiptRow) => void }) {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const qc = useQueryClient();
  const due = Number(fee.amount) - Number(fee.paid);
  const [amount, setAmount] = useState(String(due));
  const [method, setMethod] = useState<Method>('cash');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(amount);
  const bad = !(n > 0) || n > due;

  const save = async () => {
    setBusy(true);
    // The database checks the due amount and gives the receipt number.
    const { data, error } = await db.from('payments').insert({ organization_id: me!.org_id, fee_id: fee.id, student_id: fee.student_id, amount: n, payment_method: method, reference_number: ref.trim() || null, receipt_number: '' }).select('id').single();
    setBusy(false);
    if (error) { toast.error(navigator.onLine ? error.message : t('fee_needs_internet')); return; }
    ['fee-list', 'receipts', 'home', 'student'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    const list = await rpc<ReceiptRow[]>('receipt_list', { _from: todayIn(), _to: todayIn(), _student: fee.student_id }).catch(() => []);
    const row = list.find((r) => r.id === data.id);
    toast.success(t('fee_saved'));
    if (row) onDone(row); else onClose();
  };

  return (
    <Sheet open onClose={onClose} title={fee.name} text={`${fee.fee}. ${t('due_on', { due: rupees(due), date: dateText(fee.due_date, lang) })}`}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!bad && !busy) save(); }}>
        <TextField label={t('amount')} type="number" inputMode="decimal" min={1} max={due} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} error={amount && bad ? t('amount_error', { due: rupees(due) }) : undefined} className="[&_input]:h-14 [&_input]:text-2xl [&_input]:font-bold" />
        <div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('paid_by')}</p>
          <div className="[&_button[aria-checked=false]]:bg-background"><Choice label={t('paid_by')} value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m, label: t(`method_${m}`) }))} /></div></div>
        {method !== 'cash' && <TextField label={t('reference')} value={ref} onChange={(e) => setRef(e.target.value)} />}
        <Button type="submit" size="lg" className="w-full" disabled={bad || busy}>{busy && <Spin />}{t('take_amount', { amount: rupees(n || 0) })}</Button>
      </form>
    </Sheet>
  );
}
