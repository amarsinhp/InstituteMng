-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx). READ ONLY. Run first and share the result.
-- Shows every login, its institute and its roles. Any super_admin you do not recognise is a problem.
SELECT u.email, u.created_at::date AS joined, p.organization_id, o.name AS institute,
       coalesce(string_agg(r.role::text, ', '), 'NO ROLE') AS roles
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
LEFT JOIN public.organizations o ON o.id = p.organization_id
LEFT JOIN public.user_roles r ON r.user_id = u.id
GROUP BY 1, 2, 3, 4
ORDER BY 2;
