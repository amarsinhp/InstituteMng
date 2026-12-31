-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx). READ ONLY. Run after 09 and share the result.
-- Every row must say OK.
SELECT 'Table exams is protected' AS check_name, CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.exams')) THEN 'OK' ELSE 'PROBLEM' END AS result
UNION ALL
SELECT 'Access rules', CASE WHEN (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'exams') = 3 THEN 'OK' ELSE 'PROBLEM' END
UNION ALL
SELECT 'Guard ' || g, CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = g AND tgrelid = to_regclass('public.exams')) THEN 'OK' ELSE 'PROBLEM' END
FROM unnest(ARRAY['guard_exam', 'write_activity_log']) g
UNION ALL
SELECT 'Visitor cannot call ' || f, CASE WHEN has_function_privilege('anon', 'public.' || f, 'EXECUTE') THEN 'PROBLEM' ELSE 'OK' END
FROM unnest(ARRAY['exam_list(text,text,integer,integer,uuid)', 'book_exams(uuid,uuid[],date,time,text)', 'exam_counts()']) f
UNION ALL
SELECT 'Nobody can delete an exam', CASE WHEN has_table_privilege('authenticated', 'public.exams', 'DELETE') THEN 'PROBLEM' ELSE 'OK' END;
