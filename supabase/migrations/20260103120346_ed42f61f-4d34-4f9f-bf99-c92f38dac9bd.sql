-- Create fee_types table for different fee categories
CREATE TABLE public.fee_types (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    default_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    frequency TEXT NOT NULL DEFAULT 'one_time', -- one_time, monthly, quarterly, yearly
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Create fees table for student fee assignments
CREATE TABLE public.fees (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    fee_type_id UUID NOT NULL REFERENCES public.fee_types(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    due_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- pending, partial, paid, overdue
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Create payments table for tracking payments
CREATE TABLE public.payments (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    fee_id UUID NOT NULL REFERENCES public.fees(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    payment_method TEXT NOT NULL DEFAULT 'cash', -- cash, upi, card, bank_transfer, cheque
    reference_number TEXT,
    receipt_number TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.fee_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for fee_types
CREATE POLICY "Users can view fee types in their organization"
ON public.fee_types FOR SELECT
USING (
    organization_id = get_user_organization(auth.uid())
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Admins can insert fee types"
ON public.fee_types FOR INSERT
WITH CHECK (
    organization_id = get_user_organization(auth.uid())
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id)
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
    )
);

CREATE POLICY "Admins can update fee types"
ON public.fee_types FOR UPDATE
USING (
    organization_id = get_user_organization(auth.uid())
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id)
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
    )
);

CREATE POLICY "Admins can delete fee types"
ON public.fee_types FOR DELETE
USING (
    organization_id = get_user_organization(auth.uid())
    AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
);

-- RLS Policies for fees
CREATE POLICY "Users can view fees in their organization"
ON public.fees FOR SELECT
USING (
    organization_id = get_user_organization(auth.uid())
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Staff can insert fees"
ON public.fees FOR INSERT
WITH CHECK (
    organization_id = get_user_organization(auth.uid())
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id)
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Staff can update fees"
ON public.fees FOR UPDATE
USING (
    organization_id = get_user_organization(auth.uid())
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id)
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Admins can delete fees"
ON public.fees FOR DELETE
USING (
    organization_id = get_user_organization(auth.uid())
    AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
);

-- RLS Policies for payments
CREATE POLICY "Users can view payments in their organization"
ON public.payments FOR SELECT
USING (
    organization_id = get_user_organization(auth.uid())
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Staff can insert payments"
ON public.payments FOR INSERT
WITH CHECK (
    organization_id = get_user_organization(auth.uid())
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id)
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

-- Payments should not be updated or deleted for audit trail
-- Only super_admin could delete if absolutely necessary

-- Triggers for updated_at
CREATE TRIGGER update_fee_types_updated_at
BEFORE UPDATE ON public.fee_types
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_fees_updated_at
BEFORE UPDATE ON public.fees
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better query performance
CREATE INDEX idx_fees_student_id ON public.fees(student_id);
CREATE INDEX idx_fees_due_date ON public.fees(due_date);
CREATE INDEX idx_fees_status ON public.fees(status);
CREATE INDEX idx_payments_fee_id ON public.payments(fee_id);
CREATE INDEX idx_payments_student_id ON public.payments(student_id);
CREATE INDEX idx_payments_payment_date ON public.payments(payment_date);