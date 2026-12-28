-- Update user_roles table to allow super admins to manage all roles
DROP POLICY IF EXISTS "Super admins can manage all roles" ON public.user_roles;
CREATE POLICY "Super admins can manage all roles" 
ON public.user_roles 
FOR ALL 
USING (is_super_admin(auth.uid()));

-- Allow super admins to update roles
DROP POLICY IF EXISTS "Super admins can update roles" ON public.user_roles;
CREATE POLICY "Super admins can update roles" 
ON public.user_roles 
FOR UPDATE 
USING (is_super_admin(auth.uid()));

-- Allow super admins to delete roles
DROP POLICY IF EXISTS "Super admins can delete roles" ON public.user_roles;
CREATE POLICY "Super admins can delete roles" 
ON public.user_roles 
FOR DELETE 
USING (is_super_admin(auth.uid()));