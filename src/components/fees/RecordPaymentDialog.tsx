import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, IndianRupee } from 'lucide-react';
import type { Fee, PaymentFormData, PaymentMethod, PersonalInfo } from '@/types/database';

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fee: Fee | null;
  paidAmount: number;
  onSubmit: (data: PaymentFormData) => Promise<void>;
}

const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
];

export function RecordPaymentDialog({ open, onOpenChange, fee, paidAmount, onSubmit }: RecordPaymentDialogProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<PaymentFormData>({
    fee_id: '',
    amount: 0,
    payment_method: 'cash',
    reference_number: '',
    notes: '',
  });

  const remainingAmount = fee ? fee.amount - paidAmount : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fee) return;
    
    setLoading(true);
    try {
      await onSubmit({ ...formData, fee_id: fee.id });
      onOpenChange(false);
      setFormData({
        fee_id: '',
        amount: 0,
        payment_method: 'cash',
        reference_number: '',
        notes: '',
      });
    } finally {
      setLoading(false);
    }
  };

  const getStudentName = (): string => {
    if (!fee?.student) return 'Unknown';
    const info = fee.student.personal_info as PersonalInfo;
    return `${info.first_name} ${info.last_name}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
        </DialogHeader>

        {fee && (
          <div className="glass rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Student</span>
              <span className="font-medium">{getStudentName()}</span>
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Fee Type</span>
              <span className="font-medium">{fee.fee_type?.name || 'Unknown'}</span>
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Total Amount</span>
              <span className="font-medium">₹{fee.amount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Already Paid</span>
              <span className="font-medium text-success">₹{paidAmount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border/50">
              <span className="text-sm font-medium">Remaining</span>
              <span className="font-bold text-primary">₹{remainingAmount.toLocaleString()}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="amount">Payment Amount (₹) *</Label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="amount"
                type="number"
                min="1"
                max={remainingAmount}
                step="0.01"
                value={formData.amount || ''}
                onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                className="pl-9"
                placeholder={`Max: ₹${remainingAmount}`}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="method">Payment Method *</Label>
            <Select
              value={formData.payment_method}
              onValueChange={(value) => setFormData({ ...formData, payment_method: value as PaymentMethod })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {paymentMethods.map((method) => (
                  <SelectItem key={method.value} value={method.value}>
                    {method.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {formData.payment_method !== 'cash' && (
            <div className="space-y-2">
              <Label htmlFor="reference">Reference/Transaction Number</Label>
              <Input
                id="reference"
                value={formData.reference_number}
                onChange={(e) => setFormData({ ...formData, reference_number: e.target.value })}
                placeholder="Transaction ID or Reference Number"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Optional notes"
              rows={2}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="flex-1 gradient-bg" 
              disabled={loading || formData.amount <= 0 || formData.amount > remainingAmount}
            >
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Record Payment
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
