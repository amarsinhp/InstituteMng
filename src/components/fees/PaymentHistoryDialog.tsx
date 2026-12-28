import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Receipt, Calendar, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import type { Payment, Fee, PersonalInfo } from '@/types/database';

interface PaymentHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fee: Fee | null;
  payments: Payment[];
  onViewReceipt: (payment: Payment) => void;
}

const paymentMethodLabels: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
  cheque: 'Cheque',
};

export function PaymentHistoryDialog({ open, onOpenChange, fee, payments, onViewReceipt }: PaymentHistoryDialogProps) {
  if (!fee) return null;

  const getStudentName = (): string => {
    if (!fee.student) return 'Unknown';
    const info = fee.student.personal_info as PersonalInfo;
    return `${info.first_name} ${info.last_name}`;
  };

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const remaining = fee.amount - totalPaid;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Payment History</DialogTitle>
        </DialogHeader>

        <div className="glass rounded-lg p-4 mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Student</span>
            <span className="font-medium">{getStudentName()}</span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Fee Type</span>
            <span className="font-medium">{fee.fee_type?.name}</span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Due Date</span>
            <span className="font-medium">{format(new Date(fee.due_date), 'dd MMM yyyy')}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/50 mt-3">
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-semibold">₹{fee.amount.toLocaleString()}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Paid</p>
              <p className="font-semibold text-success">₹{totalPaid.toLocaleString()}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Remaining</p>
              <p className="font-semibold text-destructive">₹{remaining.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="space-y-3 max-h-[300px] overflow-y-auto">
          {payments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No payments recorded yet</p>
            </div>
          ) : (
            payments.map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-success" />
                  </div>
                  <div>
                    <p className="font-medium">₹{Number(payment.amount).toLocaleString()}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(payment.payment_date), 'dd MMM yyyy, hh:mm a')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    {paymentMethodLabels[payment.payment_method]}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onViewReceipt(payment)}
                  >
                    <Receipt className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
