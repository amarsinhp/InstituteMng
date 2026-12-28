-- Create schedules/timetable table
CREATE TABLE public.schedules (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    subject TEXT,
    teacher_name TEXT,
    day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    location TEXT,
    is_recurring BOOLEAN NOT NULL DEFAULT true,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create notification_logs table for tracking sent notifications
CREATE TABLE public.notification_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
    notification_type TEXT NOT NULL,
    recipient_phone TEXT,
    recipient_email TEXT,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- Schedules policies
CREATE POLICY "Users can view schedules in their organization" 
ON public.schedules 
FOR SELECT 
USING ((organization_id = get_user_organization(auth.uid())) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Admins can insert schedules" 
ON public.schedules 
FOR INSERT 
WITH CHECK ((organization_id = get_user_organization(auth.uid())) AND (has_role(auth.uid(), 'org_admin'::app_role, organization_id) OR has_role(auth.uid(), 'manager'::app_role, organization_id)));

CREATE POLICY "Admins can update schedules" 
ON public.schedules 
FOR UPDATE 
USING ((organization_id = get_user_organization(auth.uid())) AND (has_role(auth.uid(), 'org_admin'::app_role, organization_id) OR has_role(auth.uid(), 'manager'::app_role, organization_id)));

CREATE POLICY "Admins can delete schedules" 
ON public.schedules 
FOR DELETE 
USING ((organization_id = get_user_organization(auth.uid())) AND has_role(auth.uid(), 'org_admin'::app_role, organization_id));

-- Notification logs policies
CREATE POLICY "Users can view notification logs in their organization" 
ON public.notification_logs 
FOR SELECT 
USING ((organization_id = get_user_organization(auth.uid())) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Staff can insert notification logs" 
ON public.notification_logs 
FOR INSERT 
WITH CHECK ((organization_id = get_user_organization(auth.uid())) AND (has_role(auth.uid(), 'org_admin'::app_role, organization_id) OR has_role(auth.uid(), 'manager'::app_role, organization_id) OR has_role(auth.uid(), 'staff'::app_role, organization_id)));

-- Triggers for updated_at
CREATE TRIGGER update_schedules_updated_at
    BEFORE UPDATE ON public.schedules
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes for performance
CREATE INDEX idx_schedules_org_id ON public.schedules(organization_id);
CREATE INDEX idx_schedules_group_id ON public.schedules(group_id);
CREATE INDEX idx_schedules_day ON public.schedules(day_of_week);
CREATE INDEX idx_notification_logs_org_id ON public.notification_logs(organization_id);
CREATE INDEX idx_notification_logs_student_id ON public.notification_logs(student_id);