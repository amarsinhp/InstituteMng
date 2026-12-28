import { motion } from 'framer-motion';
import { Calendar, IndianRupee, CreditCard, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { format, isPast, isToday } from 'date-fns';
import { cn } from '@/lib/utils';
import type { Fee, PersonalInfo } from '@/types/database';

interface FeeCardProps {
  fee: Fee;
  paidAmount: number;
  onRecordPayment: (fee: Fee) => void;
  onViewPayments: (fee: Fee) => void;
}

const statusConfig: Record<string, { color: string; icon: typeof CheckCircle; label: string }> = {
  paid: { color: 'bg-success/10 text-success', icon: CheckCircle, label: 'Paid' },
  partial: { color: 'bg-amber-500/10 text-amber-500', icon: Clock, label: 'Partial' },
  pending: { color: 'bg-blue-500/10 text-blue-500', icon: Clock, label: 'Pending' },
  overdue: { color: 'bg-destructive/10 text-destructive', icon: AlertCircle, label: 'Overdue' },
};

export function FeeCard({ fee, paidAmount, onRecordPayment, onViewPayments }: FeeCardProps) {
  const dueDate = new Date(fee.due_date);
  const isOverdue = isPast(dueDate) && !isToday(dueDate) && fee.status !== 'paid';
  const remainingAmount = fee.amount - paidAmount;
  const progressPercent = (paidAmount / fee.amount) * 100;

  const effectiveStatus = isOverdue && fee.status !== 'paid' ? 'overdue' : fee.status;
  const { color, icon: StatusIcon, label } = statusConfig[effectiveStatus] || statusConfig.pending;

  const getStudentName = (): string => {
    if (!fee.student) return 'Unknown Student';
    const info = fee.student.personal_info as PersonalInfo;
    return `${info.first_name} ${info.last_name}`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "glass rounded-xl p-5 hover:shadow-lg transition-shadow",
        isOverdue && "border-l-4 border-l-destructive"
      )}
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-semibold text-lg">{getStudentName()}</h3>
          <p className="text-sm text-muted-foreground">{fee.fee_type?.name || 'Unknown Fee'}</p>
        </div>
        <Badge className={color}>
          <StatusIcon className="w-3 h-3 mr-1" />
          {label}
        </Badge>
      </div>

      <div className="space-y-3 mb-4">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <IndianRupee className="w-4 h-4" />
            <span>Total Amount</span>
          </div>
          <span className="font-semibold">₹{fee.amount.toLocaleString()}</span>
        </div>

        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="w-4 h-4" />
            <span>Due Date</span>
          </div>
          <span className={cn("font-medium", isOverdue && "text-destructive")}>
            {format(dueDate, 'dd MMM yyyy')}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Payment Progress</span>
            <span className="font-medium">{Math.round(progressPercent)}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div 
              className={cn(
                "h-full rounded-full transition-all duration-500",
                effectiveStatus === 'paid' ? 'bg-success' : 
                effectiveStatus === 'overdue' ? 'bg-destructive' : 
                'bg-primary'
              )}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Paid: ₹{paidAmount.toLocaleString()}</span>
            <span>Remaining: ₹{remainingAmount.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-2 pt-3 border-t border-border/50">
        {fee.status !== 'paid' && (
          <Button
            size="sm"
            className="flex-1 gradient-bg"
            onClick={() => onRecordPayment(fee)}
          >
            <CreditCard className="w-4 h-4 mr-1" />
            Record Payment
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => onViewPayments(fee)}
        >
          View History
        </Button>
      </div>
    </motion.div>
  );
}
