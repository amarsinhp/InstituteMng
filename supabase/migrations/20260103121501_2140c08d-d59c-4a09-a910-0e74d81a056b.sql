-- Create attendance table
CREATE TABLE public.attendance (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    check_in_time TIME,
    check_out_time TIME,
    status TEXT NOT NULL DEFAULT 'absent' CHECK (status IN ('present', 'absent', 'late', 'half_day', 'holiday', 'leave')),
    notes TEXT,
    marked_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(student_id, date)
);

-- Enable RLS
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view attendance in their organization"
ON public.attendance FOR SELECT
USING (
    (organization_id = get_user_organization(auth.uid()))
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Staff can insert attendance"
ON public.attendance FOR INSERT
WITH CHECK (
    (organization_id = get_user_organization(auth.uid()))
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id)
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Staff can update attendance"
ON public.attendance FOR UPDATE
USING (
    (organization_id = get_user_organization(auth.uid()))
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id)
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

CREATE POLICY "Admins can delete attendance"
ON public.attendance FOR DELETE
USING (
    (organization_id = get_user_organization(auth.uid()))
    AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
);

-- Create trigger for updated_at
CREATE TRIGGER update_attendance_updated_at
    BEFORE UPDATE ON public.attendance
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_attendance_organization ON public.attendance(organization_id);
CREATE INDEX idx_attendance_student ON public.attendance(student_id);
CREATE INDEX idx_attendance_date ON public.attendance(date);
CREATE INDEX idx_attendance_group ON public.attendance(group_id);
CREATE INDEX idx_attendance_status ON public.attendance(status);