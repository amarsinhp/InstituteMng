import { motion } from 'framer-motion';
import { DollarSign, Edit2, Trash2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { FeeType } from '@/types/database';

interface FeeTypeCardProps {
  feeType: FeeType;
  onEdit: (feeType: FeeType) => void;
  onDelete: (id: string) => void;
}

const frequencyLabels: Record<string, string> = {
  one_time: 'One Time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

export function FeeTypeCard({ feeType, onEdit, onDelete }: FeeTypeCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-xl p-5 hover:shadow-lg transition-shadow"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl gradient-bg flex items-center justify-center">
            <DollarSign className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h3 className="font-semibold text-lg">{feeType.name}</h3>
            {feeType.description && (
              <p className="text-sm text-muted-foreground line-clamp-1">
                {feeType.description}
              </p>
            )}
          </div>
        </div>
        <Badge variant={feeType.is_active ? 'default' : 'secondary'}>
          {feeType.is_active ? 'Active' : 'Inactive'}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="flex items-center gap-2 text-sm">
          <DollarSign className="w-4 h-4 text-muted-foreground" />
          <span className="text-muted-foreground">Amount:</span>
          <span className="font-medium">₹{feeType.default_amount.toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Clock className="w-4 h-4 text-muted-foreground" />
          <span className="text-muted-foreground">Frequency:</span>
          <span className="font-medium">{frequencyLabels[feeType.frequency]}</span>
        </div>
      </div>

      <div className="flex gap-2 pt-3 border-t border-border/50">
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => onEdit(feeType)}
        >
          <Edit2 className="w-4 h-4 mr-1" />
          Edit
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={() => onDelete(feeType.id)}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </motion.div>
  );
}
