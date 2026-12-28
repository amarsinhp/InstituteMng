import { useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, Download, X } from 'lucide-react';
import { format } from 'date-fns';
import type { Payment, PersonalInfo } from '@/types/database';

interface ReceiptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: Payment | null;
  organizationName?: string;
}

const paymentMethodLabels: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  bank_transfer: 'Bank Transfer',
  cheque: 'Cheque',
};

export function ReceiptDialog({ open, onOpenChange, payment, organizationName }: ReceiptDialogProps) {
  const receiptRef = useRef<HTMLDivElement>(null);

  if (!payment) return null;

  const getStudentName = (): string => {
    if (!payment.student) return 'Unknown';
    const info = payment.student.personal_info as PersonalInfo;
    return `${info.first_name} ${info.middle_name ? info.middle_name + ' ' : ''}${info.last_name}`;
  };

  const handlePrint = () => {
    const printContent = receiptRef.current;
    if (!printContent) return;

    const printWindow = window.open('', '', 'width=400,height=600');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Receipt - ${payment.receipt_number}</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 20px; margin: 0; }
            .receipt { max-width: 350px; margin: 0 auto; }
            .header { text-align: center; border-bottom: 2px dashed #ccc; padding-bottom: 15px; margin-bottom: 15px; }
            .title { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
            .subtitle { color: #666; font-size: 14px; }
            .receipt-no { font-size: 12px; color: #888; margin-top: 10px; }
            .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dotted #eee; }
            .label { color: #666; }
            .value { font-weight: 500; }
            .total-row { border-top: 2px solid #333; border-bottom: none; margin-top: 10px; padding-top: 15px; }
            .total-value { font-size: 24px; font-weight: bold; color: #16a34a; }
            .footer { text-align: center; margin-top: 20px; padding-top: 15px; border-top: 2px dashed #ccc; color: #888; font-size: 12px; }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            Payment Receipt
            <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
              <X className="w-4 h-4" />
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div ref={receiptRef} className="receipt bg-card rounded-lg p-6 border">
          <div className="header text-center border-b-2 border-dashed border-border pb-4 mb-4">
            <h2 className="title text-2xl font-bold">{organizationName || 'Organization'}</h2>
            <p className="subtitle text-muted-foreground text-sm">Payment Receipt</p>
            <p className="receipt-no text-xs text-muted-foreground/70 mt-2">
              Receipt No: {payment.receipt_number}
            </p>
          </div>

          <div className="space-y-2">
            <div className="row flex justify-between py-2 border-b border-dotted border-border/50">
              <span className="label text-muted-foreground">Date</span>
              <span className="value font-medium">
                {format(new Date(payment.payment_date), 'dd MMM yyyy, hh:mm a')}
              </span>
            </div>

            <div className="row flex justify-between py-2 border-b border-dotted border-border/50">
              <span className="label text-muted-foreground">Student</span>
              <span className="value font-medium">{getStudentName()}</span>
            </div>

            <div className="row flex justify-between py-2 border-b border-dotted border-border/50">
              <span className="label text-muted-foreground">Fee Type</span>
              <span className="value font-medium">{payment.fee?.fee_type?.name || 'N/A'}</span>
            </div>

            <div className="row flex justify-between py-2 border-b border-dotted border-border/50">
              <span className="label text-muted-foreground">Payment Method</span>
              <span className="value font-medium">{paymentMethodLabels[payment.payment_method]}</span>
            </div>

            {payment.reference_number && (
              <div className="row flex justify-between py-2 border-b border-dotted border-border/50">
                <span className="label text-muted-foreground">Reference No</span>
                <span className="value font-medium">{payment.reference_number}</span>
              </div>
            )}

            <div className="total-row flex justify-between pt-4 mt-3 border-t-2 border-foreground">
              <span className="text-lg font-semibold">Amount Paid</span>
              <span className="total-value text-2xl font-bold text-success">
                ₹{payment.amount.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="footer text-center mt-5 pt-4 border-t-2 border-dashed border-border text-muted-foreground/70 text-xs">
            <p>Thank you for your payment!</p>
            <p className="mt-1">This is a computer-generated receipt.</p>
          </div>
        </div>

        <div className="flex gap-3 mt-4">
          <Button variant="outline" className="flex-1" onClick={handlePrint}>
            <Printer className="w-4 h-4 mr-2" />
            Print
          </Button>
          <Button variant="outline" className="flex-1" onClick={handlePrint}>
            <Download className="w-4 h-4 mr-2" />
            Download
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
