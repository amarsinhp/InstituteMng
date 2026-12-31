-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx). READ ONLY. Changes nothing.
-- Run before 03 and 04, and share the result. One row per check.
SELECT '1. Security file 01 applied' AS check_name,
       CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations'
                         AND policyname = 'Super admins can add organizations')
            THEN 'YES' ELSE 'NO - run sql/01_security.sql first' END AS result
UNION ALL
SELECT '2. Database version (must be 15 or higher)', current_setting('server_version')
UNION ALL
SELECT '3. Institute: ' || o.name,
       'status ' || o.subscription_status || ', plan ' || o.subscription_plan || ', active students '
       || (SELECT count(*) FROM public.students s WHERE s.organization_id = o.id AND s.is_active)
       || ' of limit ' || o.max_students || ', trial ends ' || coalesce(o.trial_ends_at::date::text, 'not set')
FROM public.organizations o
UNION ALL
SELECT '4. Attendance rows whose student is in another institute (must be 0)', count(*)::text
FROM public.attendance a JOIN public.students s ON s.id = a.student_id WHERE s.organization_id <> a.organization_id
UNION ALL
SELECT '5. Fee rows whose student is in another institute (must be 0)', count(*)::text
FROM public.fees f JOIN public.students s ON s.id = f.student_id WHERE s.organization_id <> f.organization_id
UNION ALL
SELECT '6. Super admins', count(*)::text FROM public.user_roles WHERE role = 'super_admin'
UNION ALL
SELECT '7. Table without row level security: ' || c.relname, 'PROBLEM'
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
ORDER BY 1;
