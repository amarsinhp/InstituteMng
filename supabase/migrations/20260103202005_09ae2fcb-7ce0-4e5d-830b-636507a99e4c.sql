-- Fix organizations SELECT RLS: remove public access and allow users to discover their org by email

-- 1) Replace overly-permissive policy (it currently allows auth.uid() IS NULL)
DROP POLICY IF EXISTS "Members can view their organization" ON public.organizations;

CREATE POLICY "Members can view their organization"
ON public.organizations
FOR SELECT
USING (
  (id = public.get_user_org_id(auth.uid()))
  OR public.is_super_admin(auth.uid())
);

-- 2) Allow authenticated users to SELECT organization rows that match their auth email.
-- This unblocks onboarding when profiles.organization_id is not yet set.
DROP POLICY IF EXISTS "Users can view organizations by email" ON public.organizations;

CREATE POLICY "Users can view organizations by email"
ON public.organizations
FOR SELECT
USING (
  auth.uid() IS NOT NULL
  AND email = (auth.jwt() ->> 'email')
);
