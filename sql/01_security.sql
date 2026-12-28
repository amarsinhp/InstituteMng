-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Security fix. Changes rules only. Deletes no table, row, file or function. Safe to run twice.

BEGIN;

-- 1. Roles: a user can no longer give a role to himself.
--    Super admins keep full control through their existing policy.
--    An institute admin can add only manager, staff or user, and only in his own institute.
DROP POLICY IF EXISTS "Org admins can insert roles" ON public.user_roles;
CREATE POLICY "Org admins can insert roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
    organization_id IS NOT NULL
    AND role IN ('manager', 'staff', 'user')
    AND public.has_role(auth.uid(), 'org_admin', organization_id)
);

-- 2. Student, fee, attendance, enquiry and message data: being linked to an institute is not enough,
--    the user must also hold a working role there. All data policies already call this function.
CREATE OR REPLACE FUNCTION public.get_user_organization(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p.organization_id
    FROM public.profiles p
    WHERE p.id = _user_id
      AND EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id = p.id
            AND r.organization_id = p.organization_id
            AND r.role IN ('org_admin', 'manager', 'staff')
      )
$$;

-- 3. Profiles: a user cannot link himself to any institute he likes.
--    Allowed: super admin, server-side work, an institute where he already holds a role,
--    or the institute registered with his own login email.
CREATE OR REPLACE FUNCTION public.guard_profile_organization()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.organization_id IS NULL OR auth.uid() IS NULL OR public.is_super_admin(auth.uid()) THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.organization_id IS NOT DISTINCT FROM OLD.organization_id THEN
        RETURN NEW;
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_roles
               WHERE user_id = auth.uid() AND organization_id = NEW.organization_id)
       OR EXISTS (SELECT 1 FROM public.organizations
                  WHERE id = NEW.organization_id AND lower(email) = lower(auth.jwt() ->> 'email')) THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'You are not allowed to join this institute. Ask the institute admin.'
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_organization ON public.profiles;
CREATE TRIGGER guard_profile_organization
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.guard_profile_organization();

-- 4. Institutes: public registration closed. Only a super admin can add an institute.
DROP POLICY IF EXISTS "Anyone can register organization" ON public.organizations;
DROP POLICY IF EXISTS "Super admins can add organizations" ON public.organizations;
CREATE POLICY "Super admins can add organizations"
ON public.organizations FOR INSERT TO authenticated
WITH CHECK (public.is_super_admin(auth.uid()));

-- 5. Audit log: nobody can write false entries from the app.
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;

-- 6. Photos and logos: only staff can upload or change, only an admin can delete.
--    Listing all student photos is closed. Existing photo links keep working.
DROP POLICY IF EXISTS "Anyone can view student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete student photos" ON storage.objects;
DROP POLICY IF EXISTS "Public logo uploads" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their org logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their org logos" ON storage.objects;

DROP POLICY IF EXISTS "Staff can view photo files" ON storage.objects;
CREATE POLICY "Staff can view photo files"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'student-photos' AND (public.get_user_organization(auth.uid()) IS NOT NULL OR public.is_super_admin(auth.uid())));

DROP POLICY IF EXISTS "Staff can upload photos and logos" ON storage.objects;
CREATE POLICY "Staff can upload photos and logos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id IN ('student-photos', 'logos') AND (public.get_user_organization(auth.uid()) IS NOT NULL OR public.is_super_admin(auth.uid())));

DROP POLICY IF EXISTS "Staff can update photos and logos" ON storage.objects;
CREATE POLICY "Staff can update photos and logos"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id IN ('student-photos', 'logos') AND (public.get_user_organization(auth.uid()) IS NOT NULL OR public.is_super_admin(auth.uid())));

DROP POLICY IF EXISTS "Admins can delete photos and logos" ON storage.objects;
CREATE POLICY "Admins can delete photos and logos"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id IN ('student-photos', 'logos')
       AND (public.has_role(auth.uid(), 'org_admin', public.get_user_organization(auth.uid())) AND public.get_user_organization(auth.uid()) IS NOT NULL
            OR public.is_super_admin(auth.uid())));

COMMIT;
