-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx). READ ONLY. Run after 11 and share the result.
-- Every row must say OK.
SELECT 'Pause really stops the team' AS check_name, CASE WHEN pg_get_functiondef('public.get_user_organization(uuid)'::regprocedure) LIKE '%institute_open%' THEN 'OK' ELSE 'PROBLEM' END AS result
UNION ALL
SELECT 'Function ' || f, CASE WHEN to_regprocedure('public.' || f) IS NOT NULL THEN 'OK' ELSE 'PROBLEM' END
FROM unnest(ARRAY['admin_overview()', 'admin_institutes(text,text,integer,integer)', 'admin_institute_numbers(uuid)']) f
UNION ALL
SELECT 'Visitor cannot call ' || f, CASE WHEN has_function_privilege('anon', 'public.' || f, 'EXECUTE') THEN 'PROBLEM' ELSE 'OK' END
FROM unnest(ARRAY['admin_overview()', 'admin_institutes(text,text,integer,integer)', 'admin_institute_numbers(uuid)']) f
UNION ALL
SELECT 'A platform owner login exists', CASE WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'super_admin') THEN 'OK' ELSE 'PROBLEM: open /admin/setup' END;
