-- Drop existing restrictive INSERT policy
DROP POLICY IF EXISTS "Anyone can register organization" ON public.organizations;

-- Create a PERMISSIVE INSERT policy that actually allows public registration
CREATE POLICY "Anyone can register organization" 
ON public.organizations 
FOR INSERT 
TO anon, authenticated
WITH CHECK (true);

-- Also ensure the SELECT policy allows viewing during registration
DROP POLICY IF EXISTS "Members can view their organization" ON public.organizations;
CREATE POLICY "Members can view their organization" 
ON public.organizations 
FOR SELECT 
TO anon, authenticated
USING ((id = get_user_org_id(auth.uid())) OR is_super_admin(auth.uid()) OR (auth.uid() IS NULL));