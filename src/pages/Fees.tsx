import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Filter, DollarSign, Settings, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { PageLoader } from '@/components/ui/loading-skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { FeeTypeCard } from '@/components/fees/FeeTypeCard';
import { FeeTypeFormDialog } from '@/components/fees/FeeTypeFormDialog';
import { FeeCard } from '@/components/fees/FeeCard';
import { AssignFeeDialog } from '@/components/fees/AssignFeeDialog';
import { RecordPaymentDialog } from '@/components/fees/RecordPaymentDialog';
import { PaymentHistoryDialog } from '@/components/fees/PaymentHistoryDialog';
import { ReceiptDialog } from '@/components/fees/ReceiptDialog';
import type { FeeType, Fee, Payment, Student, FeeTypeFormData, FeeFormData, PaymentFormData, PersonalInfo, ContactInfo, FamilyInfo, FeeFrequency, FeeStatus, PaymentMethod } from '@/types/database';

const Fees = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [organizationName, setOrganizationName] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Data
  const [feeTypes, setFeeTypes] = useState<FeeType[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  // Dialogs
  const [feeTypeDialogOpen, setFeeTypeDialogOpen] = useState(false);
  const [editingFeeType, setEditingFeeType] = useState<FeeType | null>(null);
  const [assignFeeDialogOpen, setAssignFeeDialogOpen] = useState(false);
  const [recordPaymentDialogOpen, setRecordPaymentDialogOpen] = useState(false);
  const [selectedFee, setSelectedFee] = useState<Fee | null>(null);
  const [paymentHistoryDialogOpen, setPaymentHistoryDialogOpen] = useState(false);
  const [receiptDialogOpen, setReceiptDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
      return;
    }
    if (user) {
      fetchData();
    }
  }, [user, authLoading, navigate]);

  const fetchData = async () => {
    if (!user) return;

    try {
      // Get organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile?.organization_id) {
        setLoading(false);
        return;
      }

      setOrganizationId(profile.organization_id);

      // Fetch organization name
      const { data: org } = await supabase
        .from('organizations')
        .select('name')
        .eq('id', profile.organization_id)
        .maybeSingle();

      if (org) setOrganizationName(org.name);

      // Fetch all data in parallel
      const [feeTypesRes, feesRes, paymentsRes, studentsRes] = await Promise.all([
        supabase
          .from('fee_types')
          .select('*')
          .eq('organization_id', profile.organization_id)
          .order('created_at', { ascending: false }),
        supabase
          .from('fees')
          .select('*, fee_type:fee_types(*), student:students(*)')
          .eq('organization_id', profile.organization_id)
          .order('due_date', { ascending: true }),
        supabase
          .from('payments')
          .select('*, fee:fees(*, fee_type:fee_types(*)), student:students(*)')
          .eq('organization_id', profile.organization_id)
          .order('payment_date', { ascending: false }),
        supabase
          .from('students')
          .select('*')
          .eq('organization_id', profile.organization_id)
          .eq('is_active', true),
      ]);

      if (feeTypesRes.data) {
        setFeeTypes(feeTypesRes.data.map(ft => ({
          ...ft,
          default_amount: Number(ft.default_amount),
          frequency: ft.frequency as FeeFrequency
        })));
      }

      if (feesRes.data) {
        setFees(feesRes.data.map(f => ({
          ...f,
          amount: Number(f.amount),
          status: f.status as FeeStatus,
          fee_type: f.fee_type ? {
            ...f.fee_type,
            default_amount: Number(f.fee_type.default_amount),
            frequency: f.fee_type.frequency as FeeFrequency
          } : undefined,
          student: f.student ? {
            ...f.student,
            personal_info: f.student.personal_info as unknown as PersonalInfo,
            contact_info: f.student.contact_info as unknown as ContactInfo,
            family_info: f.student.family_info as unknown as FamilyInfo,
            documents_json: f.student.documents_json as unknown as string[]
          } as Student : undefined
        })));
      }

      if (paymentsRes.data) {
        setPayments(paymentsRes.data.map(p => ({
          ...p,
          amount: Number(p.amount),
          payment_method: p.payment_method as PaymentMethod,
          fee: p.fee ? {
            ...p.fee,
            amount: Number(p.fee.amount),
            status: p.fee.status as FeeStatus,
            fee_type: p.fee.fee_type ? {
              ...p.fee.fee_type,
              default_amount: Number(p.fee.fee_type.default_amount),
              frequency: p.fee.fee_type.frequency as FeeFrequency
            } : undefined
          } : undefined,
          student: p.student ? {
            ...p.student,
            personal_info: p.student.personal_info as unknown as PersonalInfo,
            contact_info: p.student.contact_info as unknown as ContactInfo,
            family_info: p.student.family_info as unknown as FamilyInfo,
            documents_json: p.student.documents_json as unknown as string[]
          } as Student : undefined
        })));
      }

      if (studentsRes.data) {
        setStudents(studentsRes.data.map(s => ({
          ...s,
          personal_info: s.personal_info as unknown as PersonalInfo,
          contact_info: s.contact_info as unknown as ContactInfo,
          family_info: s.family_info as unknown as FamilyInfo,
          documents_json: s.documents_json as unknown as string[]
        })) as Student[]);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load fee data');
    } finally {
      setLoading(false);
    }
  };

  // Fee Type CRUD
  const handleCreateFeeType = async (data: FeeTypeFormData) => {
    if (!organizationId) return;

    const { error } = await supabase.from('fee_types').insert({
      organization_id: organizationId,
      name: data.name,
      description: data.description,
      default_amount: data.default_amount,
      frequency: data.frequency,
      created_by: user?.id,
    });

    if (error) {
      toast.error('Failed to create fee type');
      throw error;
    }

    toast.success('Fee type created');
    fetchData();
  };

  const handleUpdateFeeType = async (data: FeeTypeFormData) => {
    if (!editingFeeType) return;

    const { error } = await supabase
      .from('fee_types')
      .update({
        name: data.name,
        description: data.description,
        default_amount: data.default_amount,
        frequency: data.frequency,
      })
      .eq('id', editingFeeType.id);

    if (error) {
      toast.error('Failed to update fee type');
      throw error;
    }

    toast.success('Fee type updated');
    setEditingFeeType(null);
    fetchData();
  };

  const handleDeleteFeeType = async (id: string) => {
    if (!confirm('Are you sure you want to delete this fee type?')) return;

    const { error } = await supabase.from('fee_types').delete().eq('id', id);

    if (error) {
      toast.error('Failed to delete fee type');
      return;
    }

    toast.success('Fee type deleted');
    fetchData();
  };

  // Fee Assignment
  const handleAssignFee = async (data: FeeFormData) => {
    if (!organizationId) return;

    const { error } = await supabase.from('fees').insert({
      organization_id: organizationId,
      student_id: data.student_id,
      fee_type_id: data.fee_type_id,
      amount: data.amount,
      due_date: data.due_date,
      notes: data.notes,
      created_by: user?.id,
    });

    if (error) {
      toast.error('Failed to assign fee');
      throw error;
    }

    toast.success('Fee assigned to student');
    fetchData();
  };

  // Payment Recording
  const handleRecordPayment = async (data: PaymentFormData) => {
    if (!organizationId || !selectedFee) return;

    const receiptNumber = `RCP-${Date.now().toString(36).toUpperCase()}`;

    const { error: paymentError } = await supabase.from('payments').insert({
      organization_id: organizationId,
      fee_id: data.fee_id,
      student_id: selectedFee.student_id,
      amount: data.amount,
      payment_method: data.payment_method,
      reference_number: data.reference_number,
      receipt_number: receiptNumber,
      notes: data.notes,
      created_by: user?.id,
    });

    if (paymentError) {
      toast.error('Failed to record payment');
      throw paymentError;
    }

    // Update fee status
    const paidAmount = getPaidAmount(selectedFee.id) + data.amount;
    const newStatus = paidAmount >= selectedFee.amount ? 'paid' : 'partial';

    await supabase
      .from('fees')
      .update({ status: newStatus })
      .eq('id', selectedFee.id);

    toast.success('Payment recorded successfully');
    fetchData();
  };

  const getPaidAmount = (feeId: string): number => {
    return payments
      .filter(p => p.fee_id === feeId)
      .reduce((sum, p) => sum + Number(p.amount), 0);
  };

  const handleViewPayments = (fee: Fee) => {
    setSelectedFee(fee);
    setPaymentHistoryDialogOpen(true);
  };

  const handleViewReceipt = (payment: Payment) => {
    setSelectedPayment(payment);
    setReceiptDialogOpen(true);
  };

  if (authLoading || loading) {
    return <PageLoader />;
  }

  // Stats
  const totalPending = fees.filter(f => f.status === 'pending' || f.status === 'partial').length;
  const totalOverdue = fees.filter(f => {
    const dueDate = new Date(f.due_date);
    return dueDate < new Date() && f.status !== 'paid';
  }).length;
  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount), 0);

  const filteredFees = fees.filter(fee => {
    if (!searchQuery) return true;
    const studentName = fee.student 
      ? `${(fee.student.personal_info as PersonalInfo).first_name} ${(fee.student.personal_info as PersonalInfo).last_name}`.toLowerCase()
      : '';
    return studentName.includes(searchQuery.toLowerCase()) ||
      fee.fee_type?.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header title="Fee Management" showBack />

      <main className="container px-4 py-6 max-w-6xl mx-auto">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-xl p-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-success" />
              <span className="text-xs text-muted-foreground">Collected</span>
            </div>
            <p className="text-xl font-bold text-success">₹{totalCollected.toLocaleString()}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass rounded-xl p-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-4 h-4 text-blue-500" />
              <span className="text-xs text-muted-foreground">Pending</span>
            </div>
            <p className="text-xl font-bold">{totalPending}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="glass rounded-xl p-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-destructive" />
              <span className="text-xs text-muted-foreground">Overdue</span>
            </div>
            <p className="text-xl font-bold text-destructive">{totalOverdue}</p>
          </motion.div>
        </div>

        <Tabs defaultValue="fees" className="space-y-4">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="fees">Student Fees</TabsTrigger>
            <TabsTrigger value="types">Fee Types</TabsTrigger>
          </TabsList>

          <TabsContent value="fees" className="space-y-4">
            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search by student or fee type..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button onClick={() => setAssignFeeDialogOpen(true)} className="gradient-bg">
                <Plus className="w-4 h-4 mr-2" />
                Assign Fee
              </Button>
            </div>

            {/* Fee Cards */}
            {filteredFees.length === 0 ? (
              <div className="glass rounded-xl p-12 text-center">
                <DollarSign className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-medium mb-2">No fees found</h3>
                <p className="text-muted-foreground mb-4">
                  Start by assigning fees to students
                </p>
                <Button onClick={() => setAssignFeeDialogOpen(true)} className="gradient-bg">
                  <Plus className="w-4 h-4 mr-2" />
                  Assign First Fee
                </Button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFees.map((fee) => (
                  <FeeCard
                    key={fee.id}
                    fee={fee}
                    paidAmount={getPaidAmount(fee.id)}
                    onRecordPayment={(f) => {
                      setSelectedFee(f);
                      setRecordPaymentDialogOpen(true);
                    }}
                    onViewPayments={handleViewPayments}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="types" className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setFeeTypeDialogOpen(true)} className="gradient-bg">
                <Plus className="w-4 h-4 mr-2" />
                Add Fee Type
              </Button>
            </div>

            {feeTypes.length === 0 ? (
              <div className="glass rounded-xl p-12 text-center">
                <Settings className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-medium mb-2">No fee types defined</h3>
                <p className="text-muted-foreground mb-4">
                  Create fee types like Tuition, Exam Fees, etc.
                </p>
                <Button onClick={() => setFeeTypeDialogOpen(true)} className="gradient-bg">
                  <Plus className="w-4 h-4 mr-2" />
                  Create First Fee Type
                </Button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {feeTypes.map((feeType) => (
                  <FeeTypeCard
                    key={feeType.id}
                    feeType={feeType}
                    onEdit={(ft) => {
                      setEditingFeeType(ft);
                      setFeeTypeDialogOpen(true);
                    }}
                    onDelete={handleDeleteFeeType}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <BottomNav />

      {/* Dialogs */}
      <FeeTypeFormDialog
        open={feeTypeDialogOpen}
        onOpenChange={(open) => {
          setFeeTypeDialogOpen(open);
          if (!open) setEditingFeeType(null);
        }}
        feeType={editingFeeType}
        onSubmit={editingFeeType ? handleUpdateFeeType : handleCreateFeeType}
      />

      <AssignFeeDialog
        open={assignFeeDialogOpen}
        onOpenChange={setAssignFeeDialogOpen}
        students={students}
        feeTypes={feeTypes}
        onSubmit={handleAssignFee}
      />

      <RecordPaymentDialog
        open={recordPaymentDialogOpen}
        onOpenChange={(open) => {
          setRecordPaymentDialogOpen(open);
          if (!open) setSelectedFee(null);
        }}
        fee={selectedFee}
        paidAmount={selectedFee ? getPaidAmount(selectedFee.id) : 0}
        onSubmit={handleRecordPayment}
      />

      <PaymentHistoryDialog
        open={paymentHistoryDialogOpen}
        onOpenChange={(open) => {
          setPaymentHistoryDialogOpen(open);
          if (!open) setSelectedFee(null);
        }}
        fee={selectedFee}
        payments={payments.filter(p => p.fee_id === selectedFee?.id)}
        onViewReceipt={handleViewReceipt}
      />

      <ReceiptDialog
        open={receiptDialogOpen}
        onOpenChange={(open) => {
          setReceiptDialogOpen(open);
          if (!open) setSelectedPayment(null);
        }}
        payment={selectedPayment}
        organizationName={organizationName}
      />
    </div>
  );
};

export default Fees;
