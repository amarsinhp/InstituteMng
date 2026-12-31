-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx). READ ONLY. Run after 04 and share the result.
-- Every row must say OK.
SELECT 'Table ' || t AS check_name,
       CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.' || t)) THEN 'OK' ELSE 'PROBLEM' END AS result
FROM unnest(ARRAY['branches', 'courses', 'batches', 'batch_teachers', 'enrollments', 'guardians', 'guardian_students']) t
UNION ALL
SELECT 'Role ' || r, CASE WHEN EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.app_role'::regtype AND enumlabel = r) THEN 'OK' ELSE 'PROBLEM' END
FROM unnest(ARRAY['teacher', 'student', 'parent']) r
UNION ALL
SELECT 'Guard ' || g, CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = g AND NOT tgisinternal) THEN 'OK' ELSE 'PROBLEM' END
FROM unnest(ARRAY['guard_plan_columns', 'guard_student_write', 'guard_guardian_login', 'guard_same_institute', 'guard_batch_capacity', 'write_activity_log']) g
UNION ALL
SELECT 'New tables closed for visitors without login',
       CASE WHEN has_table_privilege('anon', 'public.guardians', 'SELECT') OR has_table_privilege('anon', 'public.enrollments', 'SELECT') THEN 'PROBLEM' ELSE 'OK' END;
