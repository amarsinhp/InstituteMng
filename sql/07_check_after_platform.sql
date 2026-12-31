-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx). READ ONLY. Run after 06 and share the result.
-- Every row must say OK.
SELECT 'Table ' || t AS check_name,
       CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.' || t)) THEN 'OK' ELSE 'PROBLEM' END AS result
FROM unnest(ARRAY['course_catalog', 'org_sites', 'site_domains', 'site_photos', 'receipt_counters', 'ai_usage']) t
UNION ALL
SELECT 'Ready courses loaded', CASE WHEN (SELECT count(*) FROM public.course_catalog) >= 10 THEN 'OK' ELSE 'PROBLEM' END
UNION ALL
SELECT 'Guard ' || g, CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = g AND NOT tgisinternal) THEN 'OK' ELSE 'PROBLEM' END
FROM unnest(ARRAY['guard_site', 'guard_course', 'guard_payment', 'sync_fee_status', 'guard_fee_delete']) g
UNION ALL
SELECT 'Visitor can open a website', CASE WHEN has_function_privilege('anon', 'public.get_public_site(text)', 'EXECUTE') THEN 'OK' ELSE 'PROBLEM' END
UNION ALL
SELECT 'Visitor cannot call ' || f, CASE WHEN has_function_privilege('anon', 'public.' || f, 'EXECUTE') THEN 'PROBLEM' ELSE 'OK' END
FROM unnest(ARRAY['admit_student(jsonb)', 'create_institute(jsonb)', 'cancel_payment(uuid,text)', 'home_summary()']) f;
