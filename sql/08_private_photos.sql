-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Student photos become private. RUN THIS ONLY AFTER the new app code is live,
-- because the old app shows photos with public links and those links stop working here.
-- Deletes no file. Safe to run twice.
BEGIN;
UPDATE storage.buckets SET public = false WHERE id = 'student-photos';

CREATE OR REPLACE FUNCTION public.can_open_student_photo(_name TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT is_super_admin(auth.uid())
        OR (get_user_organization(auth.uid()) IS NOT NULL AND split_part(_name, '/', 1) = get_user_organization(auth.uid())::text)
        -- Any other photo (old uploads are in a folder named by the staff member): only if it belongs to a student this user may see.
        OR EXISTS (SELECT 1 FROM students s WHERE (s.photo_url = _name OR s.photo_url LIKE '%/student-photos/' || _name)
                   AND (s.organization_id = get_user_organization(auth.uid())
                        OR s.id IN (SELECT my_teaching_student_ids()) OR s.id IN (SELECT my_family_student_ids())))
$$;
REVOKE EXECUTE ON FUNCTION public.can_open_student_photo(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_open_student_photo(TEXT) TO authenticated, service_role;
CREATE INDEX IF NOT EXISTS idx_students_photo ON public.students (photo_url) WHERE photo_url IS NOT NULL;

DROP POLICY IF EXISTS "Staff can view photo files" ON storage.objects;
DROP POLICY IF EXISTS "Permitted users can view student photos" ON storage.objects;
CREATE POLICY "Permitted users can view student photos" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'student-photos' AND public.can_open_student_photo(name));

-- New uploads go only in the institute's own folder. Logos keep the old rule.
DROP POLICY IF EXISTS "Staff can upload photos and logos" ON storage.objects;
CREATE POLICY "Staff can upload photos and logos" ON storage.objects FOR INSERT TO authenticated
WITH CHECK ((bucket_id = 'logos' AND (public.get_user_organization(auth.uid()) IS NOT NULL OR public.is_super_admin(auth.uid())))
         OR (bucket_id = 'student-photos' AND split_part(name, '/', 1) = public.get_user_organization(auth.uid())::text));
-- Changing and deleting: before, staff of any institute could do it on every institute's file.
DROP POLICY IF EXISTS "Staff can update photos and logos" ON storage.objects;
CREATE POLICY "Staff can update photos and logos" ON storage.objects FOR UPDATE TO authenticated
USING (public.is_super_admin(auth.uid())
       OR (bucket_id = 'student-photos' AND public.get_user_organization(auth.uid()) IS NOT NULL AND public.can_open_student_photo(name)));
DROP POLICY IF EXISTS "Admins can delete photos and logos" ON storage.objects;
CREATE POLICY "Admins can delete photos and logos" ON storage.objects FOR DELETE TO authenticated
USING (public.is_super_admin(auth.uid())
       OR (bucket_id = 'student-photos' AND public.has_role(auth.uid(), 'org_admin', public.get_user_organization(auth.uid())) AND public.can_open_student_photo(name)));
COMMIT;
