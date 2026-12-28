import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import type { FeeType, FeeFormData, Student, PersonalInfo } from '@/types/database';

interface AssignFeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: Student[];
  feeTypes: FeeType[];
  onSubmit: (data: FeeFormData) => Promise<void>;
}

export function AssignFeeDialog({ open, onOpenChange, students, feeTypes, onSubmit }: AssignFeeDialogProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<FeeFormData>({
    student_id: '',
    fee_type_id: '',
    amount: 0,
    due_date: new Date().toISOString().split('T')[0],
    notes: '',
  });

  useEffect(() => {
    if (formData.fee_type_id) {
      const feeType = feeTypes.find(ft => ft.id === formData.fee_type_id);
      if (feeType) {
        setFormData(prev => ({ ...prev, amount: feeType.default_amount }));
      }
    }
  }, [formData.fee_type_id, feeTypes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(formData);
      onOpenChange(false);
      setFormData({
        student_id: '',
        fee_type_id: '',
        amount: 0,
        due_date: new Date().toISOString().split('T')[0],
        notes: '',
      });
    } finally {
      setLoading(false);
    }
  };

  const getStudentName = (student: Student): string => {
    const info = student.personal_info as PersonalInfo;
    return `${info.first_name} ${info.last_name}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Fee to Student</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="student">Select Student *</Label>
            <Select
              value={formData.student_id}
              onValueChange={(value) => setFormData({ ...formData, student_id: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose a student" />
              </SelectTrigger>
              <SelectContent>
                {students.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {getStudentName(student)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="feeType">Fee Type *</Label>
            <Select
              value={formData.fee_type_id}
              onValueChange={(value) => setFormData({ ...formData, fee_type_id: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose fee type" />
              </SelectTrigger>
              <SelectContent>
                {feeTypes.filter(ft => ft.is_active).map((feeType) => (
                  <SelectItem key={feeType.id} value={feeType.id}>
                    {feeType.name} - ₹{feeType.default_amount}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (₹) *</Label>
              <Input
                id="amount"
                type="number"
                min="0"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dueDate">Due Date *</Label>
              <Input
                id="dueDate"
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                required
              />
            </div>
          </div>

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
              disabled={loading || !formData.student_id || !formData.fee_type_id}
            >
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Assign Fee
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
