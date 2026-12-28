-- ================================================
-- FIX 1: Drop problematic recursive policies
-- ================================================

-- Drop the recursive profile policy
DROP POLICY IF EXISTS "Users can view profiles in same org" ON public.profiles;

-- Drop the problematic organizations SELECT policy
DROP POLICY IF EXISTS "Organizations are viewable by members" ON public.organizations;

-- Drop INSERT policy that blocks unauthenticated users
DROP POLICY IF EXISTS "Organizations can be created by authenticated users" ON public.organizations;

-- ================================================
-- FIX 2: Create security definer function to avoid recursion
-- ================================================

-- Function to get user's organization ID without recursion
CREATE OR REPLACE FUNCTION public.get_user_org_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id FROM public.profiles WHERE id = _user_id LIMIT 1
$$;

-- Function to check if user is super admin
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = _user_id AND role = 'super_admin'
  )
$$;

-- ================================================
-- FIX 3: Add subscription/approval columns to organizations
-- ================================================

-- Add subscription and approval tracking columns
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS subscription_plan text NOT NULL DEFAULT 'trial',
ADD COLUMN IF NOT EXISTS trial_ends_at timestamp with time zone DEFAULT (now() + interval '14 days'),
ADD COLUMN IF NOT EXISTS subscription_ends_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS max_students integer NOT NULL DEFAULT 50,
ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS approved_by uuid,
ADD COLUMN IF NOT EXISTS rejection_reason text;

-- Add constraint for subscription status
ALTER TABLE public.organizations 
DROP CONSTRAINT IF EXISTS organizations_subscription_status_check;

ALTER TABLE public.organizations 
ADD CONSTRAINT organizations_subscription_status_check 
CHECK (subscription_status IN ('pending', 'approved', 'rejected', 'suspended', 'expired'));

-- Add constraint for subscription plan
ALTER TABLE public.organizations 
DROP CONSTRAINT IF EXISTS organizations_subscription_plan_check;

ALTER TABLE public.organizations 
ADD CONSTRAINT organizations_subscription_plan_check 
CHECK (subscription_plan IN ('trial', 'basic', 'pro', 'enterprise'));

-- ================================================
-- FIX 4: Create proper non-recursive RLS policies
-- ================================================

-- Organizations: Allow unauthenticated users to insert (for registration)
CREATE POLICY "Anyone can register organization" 
ON public.organizations 
FOR INSERT 
WITH CHECK (true);

-- Organizations: Members and super admins can view their org
CREATE POLICY "Members can view their organization" 
ON public.organizations 
FOR SELECT 
USING (
  id = get_user_org_id(auth.uid()) 
  OR is_super_admin(auth.uid())
  OR auth.uid() IS NULL -- Allow during registration check
);

-- Organizations: Super admins can view all organizations
CREATE POLICY "Super admins can view all organizations" 
ON public.organizations 
FOR SELECT 
USING (is_super_admin(auth.uid()));

-- Organizations: Org admins and super admins can update
DROP POLICY IF EXISTS "Organizations can be updated by org admins" ON public.organizations;

CREATE POLICY "Admins can update organizations" 
ON public.organizations 
FOR UPDATE 
USING (
  has_role(auth.uid(), 'org_admin'::app_role, id) 
  OR is_super_admin(auth.uid())
);

-- Organizations: Super admins can delete
CREATE POLICY "Super admins can delete organizations" 
ON public.organizations 
FOR DELETE 
USING (is_super_admin(auth.uid()));

-- Profiles: Users can view profiles in same org (non-recursive)
CREATE POLICY "Users can view org profiles" 
ON public.profiles 
FOR SELECT 
USING (
  organization_id = get_user_org_id(auth.uid())
  OR is_super_admin(auth.uid())
);

-- ================================================
-- FIX 5: Create admin_settings table for platform config
-- ================================================

CREATE TABLE IF NOT EXISTS public.admin_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text UNIQUE NOT NULL,
  setting_value jsonb NOT NULL DEFAULT '{}',
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

-- Only super admins can manage admin settings
CREATE POLICY "Super admins can manage settings" 
ON public.admin_settings 
FOR ALL 
USING (is_super_admin(auth.uid()));

-- Insert default settings
INSERT INTO public.admin_settings (setting_key, setting_value, description)
VALUES 
  ('registration_enabled', 'true', 'Whether new organization registration is allowed'),
  ('trial_days', '14', 'Number of trial days for new organizations'),
  ('default_max_students', '50', 'Default max students for trial accounts'),
  ('require_approval', 'true', 'Whether new registrations require admin approval')
ON CONFLICT (setting_key) DO NOTHING;

-- ================================================
-- FIX 6: Fix storage policies for logos bucket
-- ================================================

-- Allow public uploads to logos bucket (for registration)
DROP POLICY IF EXISTS "Anyone can upload logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload logos" ON storage.objects;

CREATE POLICY "Public logo uploads" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'logos');

CREATE POLICY "Public logo access" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'logos');