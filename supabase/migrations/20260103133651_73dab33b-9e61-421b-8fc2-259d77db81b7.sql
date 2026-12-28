-- Create audit_logs table for tracking all CRUD operations
CREATE TABLE public.audit_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID REFERENCES public.organizations(id),
    user_id UUID NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    old_data JSONB,
    new_data JSONB,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Create index for efficient querying
CREATE INDEX idx_audit_logs_org_id ON public.audit_logs(organization_id);
CREATE INDEX idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX idx_audit_logs_table_name ON public.audit_logs(table_name);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- RLS Policies - Only org admins can view audit logs
CREATE POLICY "Admins can view audit logs"
ON public.audit_logs
FOR SELECT
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
);

-- Allow system to insert audit logs
CREATE POLICY "System can insert audit logs"
ON public.audit_logs
FOR INSERT
WITH CHECK (true);

-- Create communication_logs table
CREATE TABLE public.communication_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    communication_type TEXT NOT NULL CHECK (communication_type IN ('call', 'whatsapp', 'telegram', 'sms', 'email')),
    recipient_phone TEXT,
    recipient_email TEXT,
    message_template TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.communication_logs ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX idx_comm_logs_student ON public.communication_logs(student_id);
CREATE INDEX idx_comm_logs_org ON public.communication_logs(organization_id);
CREATE INDEX idx_comm_logs_created ON public.communication_logs(created_at DESC);

-- RLS Policies
CREATE POLICY "Users can view communication logs in their org"
ON public.communication_logs
FOR SELECT
USING (
    (organization_id = get_user_organization(auth.uid())) 
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Staff can insert communication logs"
ON public.communication_logs
FOR INSERT
WITH CHECK (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id) 
        OR has_role(auth.uid(), 'staff'::app_role, organization_id)
    )
);

-- Create message_templates table
CREATE TABLE public.message_templates (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    name TEXT NOT NULL,
    template_type TEXT NOT NULL CHECK (template_type IN ('whatsapp', 'telegram', 'sms', 'email')),
    content TEXT NOT NULL,
    variables TEXT[] DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX idx_msg_templates_org ON public.message_templates(organization_id);
CREATE INDEX idx_msg_templates_type ON public.message_templates(template_type);

-- RLS Policies
CREATE POLICY "Users can view templates in their org"
ON public.message_templates
FOR SELECT
USING (
    (organization_id = get_user_organization(auth.uid())) 
    OR has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "Admins can manage templates"
ON public.message_templates
FOR ALL
USING (
    (organization_id = get_user_organization(auth.uid())) 
    AND (
        has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
        OR has_role(auth.uid(), 'manager'::app_role, organization_id)
    )
);

-- Create trigger for updated_at
CREATE TRIGGER update_message_templates_updated_at
BEFORE UPDATE ON public.message_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default message templates
INSERT INTO public.message_templates (organization_id, name, template_type, content, variables)
SELECT 
    id as organization_id,
    'Welcome Message' as name,
    'whatsapp' as template_type,
    'Hello! Welcome to {{organization_name}}. We are excited to have {{student_name}} as part of our family.' as content,
    ARRAY['organization_name', 'student_name'] as variables
FROM public.organizations
ON CONFLICT DO NOTHING;

INSERT INTO public.message_templates (organization_id, name, template_type, content, variables)
SELECT 
    id as organization_id,
    'Fee Reminder' as name,
    'whatsapp' as template_type,
    'Dear Parent, this is a friendly reminder that the fee of ₹{{amount}} for {{student_name}} is due on {{due_date}}. Please make the payment at your earliest convenience.' as content,
    ARRAY['amount', 'student_name', 'due_date'] as variables
FROM public.organizations
ON CONFLICT DO NOTHING;

INSERT INTO public.message_templates (organization_id, name, template_type, content, variables)
SELECT 
    id as organization_id,
    'Absence Notification' as name,
    'whatsapp' as template_type,
    'Dear Parent, we noticed that {{student_name}} was absent today ({{date}}). Please let us know if everything is okay.' as content,
    ARRAY['student_name', 'date'] as variables
FROM public.organizations
ON CONFLICT DO NOTHING;