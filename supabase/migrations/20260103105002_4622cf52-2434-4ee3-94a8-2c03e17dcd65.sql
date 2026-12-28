-- Create groups table for branches/centers management
CREATE TABLE public.groups (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'branch',
    location TEXT,
    contact_person TEXT,
    contact_phone TEXT,
    capacity INTEGER,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Create students table
CREATE TABLE public.students (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
    personal_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    contact_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    family_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    photo_url TEXT,
    documents_json JSONB DEFAULT '[]'::jsonb,
    enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX idx_groups_organization_id ON public.groups(organization_id);
CREATE INDEX idx_students_organization_id ON public.students(organization_id);
CREATE INDEX idx_students_group_id ON public.students(group_id);

-- Create triggers for updated_at
CREATE TRIGGER update_groups_updated_at
    BEFORE UPDATE ON public.groups
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_students_updated_at
    BEFORE UPDATE ON public.students
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies for groups table
CREATE POLICY "Users can view groups in their organization"
    ON public.groups FOR SELECT
    USING (organization_id = get_user_organization(auth.uid()) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Org admins can insert groups"
    ON public.groups FOR INSERT
    WITH CHECK (
        organization_id = get_user_organization(auth.uid()) 
        AND (has_role(auth.uid(), 'org_admin'::app_role, organization_id) OR has_role(auth.uid(), 'manager'::app_role, organization_id))
    );

CREATE POLICY "Org admins can update groups"
    ON public.groups FOR UPDATE
    USING (
        organization_id = get_user_organization(auth.uid())
        AND (has_role(auth.uid(), 'org_admin'::app_role, organization_id) OR has_role(auth.uid(), 'manager'::app_role, organization_id))
    );

CREATE POLICY "Org admins can delete groups"
    ON public.groups FOR DELETE
    USING (
        organization_id = get_user_organization(auth.uid())
        AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
    );

-- RLS Policies for students table
CREATE POLICY "Users can view students in their organization"
    ON public.students FOR SELECT
    USING (organization_id = get_user_organization(auth.uid()) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Staff can insert students"
    ON public.students FOR INSERT
    WITH CHECK (
        organization_id = get_user_organization(auth.uid())
        AND (
            has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
            OR has_role(auth.uid(), 'manager'::app_role, organization_id)
            OR has_role(auth.uid(), 'staff'::app_role, organization_id)
        )
    );

CREATE POLICY "Staff can update students"
    ON public.students FOR UPDATE
    USING (
        organization_id = get_user_organization(auth.uid())
        AND (
            has_role(auth.uid(), 'org_admin'::app_role, organization_id) 
            OR has_role(auth.uid(), 'manager'::app_role, organization_id)
            OR has_role(auth.uid(), 'staff'::app_role, organization_id)
        )
    );

CREATE POLICY "Admins can delete students"
    ON public.students FOR DELETE
    USING (
        organization_id = get_user_organization(auth.uid())
        AND has_role(auth.uid(), 'org_admin'::app_role, organization_id)
    );

-- Create storage bucket for student photos
INSERT INTO storage.buckets (id, name, public) VALUES ('student-photos', 'student-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for student photos
CREATE POLICY "Authenticated users can upload student photos"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'student-photos' AND auth.role() = 'authenticated');

CREATE POLICY "Anyone can view student photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'student-photos');

CREATE POLICY "Authenticated users can update student photos"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'student-photos' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete student photos"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'student-photos' AND auth.role() = 'authenticated');