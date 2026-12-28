-- =============================================
-- INQUIRY MANAGEMENT SYSTEM - DATABASE SCHEMA
-- =============================================

-- 1. Create school_masters table for source schools
CREATE TABLE public.school_masters (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address_json JSONB DEFAULT '{}'::jsonb,
    headmaster_name TEXT,
    headmaster_mobile TEXT,
    headmaster_email TEXT,
    contact_person TEXT,
    contact_phone TEXT,
    school_type TEXT DEFAULT 'secondary',
    board TEXT,
    student_count INTEGER,
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 2. Create sequence for inquiry numbers
CREATE SEQUENCE public.inquiry_number_seq START 1;

-- 3. Create inquiries table
CREATE TABLE public.inquiries (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    school_id UUID REFERENCES public.school_masters(id) ON DELETE SET NULL,
    group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
    inquiry_number TEXT NOT NULL UNIQUE,
    inquiry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    personal_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    contact_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    family_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    source TEXT DEFAULT 'walk_in',
    interested_in TEXT,
    expected_joining_date DATE,
    status TEXT NOT NULL DEFAULT 'new',
    priority TEXT DEFAULT 'warm',
    assigned_to UUID,
    notes TEXT,
    last_contact_date TIMESTAMP WITH TIME ZONE,
    next_follow_up_date DATE,
    next_follow_up_time TIME,
    follow_up_notes TEXT,
    admission_date DATE,
    student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 4. Create inquiry_follow_ups table
CREATE TABLE public.inquiry_follow_ups (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    follow_up_type TEXT NOT NULL DEFAULT 'call',
    follow_up_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    duration_minutes INTEGER,
    outcome TEXT,
    notes TEXT,
    next_action TEXT,
    next_follow_up_date DATE,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 5. Add inquiry-related columns to students table
ALTER TABLE public.students 
ADD COLUMN IF NOT EXISTS inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS inquiry_date DATE,
ADD COLUMN IF NOT EXISTS admission_date DATE,
ADD COLUMN IF NOT EXISTS admission_type TEXT DEFAULT 'direct',
ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES public.school_masters(id) ON DELETE SET NULL;

-- 6. Create function to generate inquiry number
CREATE OR REPLACE FUNCTION public.generate_inquiry_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    year_part TEXT;
    seq_num INTEGER;
BEGIN
    year_part := TO_CHAR(CURRENT_DATE, 'YYYY');
    seq_num := nextval('inquiry_number_seq');
    NEW.inquiry_number := 'INQ-' || year_part || '-' || LPAD(seq_num::TEXT, 5, '0');
    RETURN NEW;
END;
$$;

-- 7. Create trigger for auto-generating inquiry number
CREATE TRIGGER set_inquiry_number
    BEFORE INSERT ON public.inquiries
    FOR EACH ROW
    WHEN (NEW.inquiry_number IS NULL OR NEW.inquiry_number = '')
    EXECUTE FUNCTION public.generate_inquiry_number();

-- 8. Create update timestamp triggers
CREATE TRIGGER update_school_masters_updated_at
    BEFORE UPDATE ON public.school_masters
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_inquiries_updated_at
    BEFORE UPDATE ON public.inquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 9. Enable RLS on all tables
ALTER TABLE public.school_masters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_follow_ups ENABLE ROW LEVEL SECURITY;

-- 10. RLS Policies for school_masters
CREATE POLICY "Users can view schools in their organization"
ON public.school_masters FOR SELECT
USING (
    (organization_id = get_user_organization(auth.uid())) 
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Staff can insert schools"
ON public.school_masters FOR INSERT
WITH CHECK (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id) 
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Staff can update schools"
ON public.school_masters FOR UPDATE
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id) 
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Admins can delete schools"
ON public.school_masters FOR DELETE
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
);

-- 11. RLS Policies for inquiries
CREATE POLICY "Users can view inquiries in their organization"
ON public.inquiries FOR SELECT
USING (
    (organization_id = get_user_organization(auth.uid())) 
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Staff can insert inquiries"
ON public.inquiries FOR INSERT
WITH CHECK (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id) 
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Staff can update inquiries"
ON public.inquiries FOR UPDATE
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id) 
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Admins can delete inquiries"
ON public.inquiries FOR DELETE
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
);

-- 12. RLS Policies for inquiry_follow_ups
CREATE POLICY "Users can view follow-ups in their organization"
ON public.inquiry_follow_ups FOR SELECT
USING (
    (organization_id = get_user_organization(auth.uid())) 
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Staff can insert follow-ups"
ON public.inquiry_follow_ups FOR INSERT
WITH CHECK (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id) 
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Staff can update follow-ups"
ON public.inquiry_follow_ups FOR UPDATE
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id) 
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Admins can delete follow-ups"
ON public.inquiry_follow_ups FOR DELETE
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
);

-- 13. Create indexes for better performance
CREATE INDEX idx_school_masters_org ON public.school_masters(organization_id);
CREATE INDEX idx_school_masters_active ON public.school_masters(is_active);

CREATE INDEX idx_inquiries_org ON public.inquiries(organization_id);
CREATE INDEX idx_inquiries_school ON public.inquiries(school_id);
CREATE INDEX idx_inquiries_status ON public.inquiries(status);
CREATE INDEX idx_inquiries_priority ON public.inquiries(priority);
CREATE INDEX idx_inquiries_follow_up ON public.inquiries(next_follow_up_date);
CREATE INDEX idx_inquiries_active ON public.inquiries(is_active);

CREATE INDEX idx_inquiry_follow_ups_inquiry ON public.inquiry_follow_ups(inquiry_id);
CREATE INDEX idx_inquiry_follow_ups_org ON public.inquiry_follow_ups(organization_id);

CREATE INDEX idx_students_inquiry ON public.students(inquiry_id);
CREATE INDEX idx_students_school ON public.students(school_id);