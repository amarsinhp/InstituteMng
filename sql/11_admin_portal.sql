-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Admin portal: real pause and start of an institute, and fast lists for the platform owner.
-- Run after 06. Changes no table and no data. Safe to run twice.
-- If 01, 04 or 06 is ever run again, run this file again after it.
BEGIN;

-- A paused or refused institute is closed for its whole team until the platform owner starts it again. Its data stays.
CREATE OR REPLACE FUNCTION public.institute_open(_org UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (SELECT 1 FROM organizations WHERE id = _org AND subscription_status NOT IN ('suspended', 'rejected'))
$$;

CREATE OR REPLACE FUNCTION public.get_user_organization(_user_id UUID)
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT p.organization_id
    FROM public.profiles p
    WHERE p.id = _user_id
      AND EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id = p.id
            AND r.organization_id = p.organization_id
            AND r.role IN ('org_admin', 'manager', 'staff')
      )
      AND institute_open(p.organization_id)
$$;
CREATE OR REPLACE FUNCTION public.my_role_org_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT organization_id FROM user_roles WHERE user_id = auth.uid() AND organization_id IS NOT NULL AND institute_open(organization_id)
$$;
CREATE OR REPLACE FUNCTION public.my_teaching_batch_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT bt.batch_id
    FROM batch_teachers bt
    JOIN user_roles r ON r.user_id = bt.user_id AND r.organization_id = bt.organization_id AND r.role = 'teacher'
    WHERE bt.user_id = auth.uid() AND bt.is_active AND institute_open(bt.organization_id)
$$;
CREATE OR REPLACE FUNCTION public.my_family_student_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT s.id FROM students s
    JOIN user_roles r ON r.user_id = s.user_id AND r.organization_id = s.organization_id AND r.role = 'student'
    WHERE s.user_id = auth.uid() AND institute_open(s.organization_id)
    UNION
    SELECT gs.student_id FROM guardians g
    JOIN user_roles r ON r.user_id = g.user_id AND r.organization_id = g.organization_id AND r.role = 'parent'
    JOIN guardian_students gs ON gs.guardian_id = g.id AND gs.is_active
    WHERE g.user_id = auth.uid() AND g.is_active AND institute_open(g.organization_id)
$$;

-- Two more web names nobody can take, because they are our own addresses.
CREATE OR REPLACE FUNCTION public.slug_problem(_slug TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN _slug IS NULL OR _slug !~ '^[a-z0-9]+(-[a-z0-9]+)?$' THEN 'letters'
        WHEN char_length(_slug) NOT BETWEEN 3 AND 15 THEN 'length'
        WHEN _slug ~ '-app$' OR _slug = ANY (ARRAY['admin','www','api','app','login','mail','ftp','cdn','help','support','status','blog','shop','pay','test','demo','static','assets','portal','partner'])
            THEN 'reserved'
        WHEN _slug ~ '(mscit|ms-cit|mkcl|klic|gov|sarthi|msbte)' THEN 'protected'
    END
$$;

-- Everything below answers only the platform owner. It gives numbers, not names of students.
CREATE OR REPLACE FUNCTION public.admin_check() RETURNS VOID LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT coalesce(is_super_admin(auth.uid()), false) THEN RAISE EXCEPTION 'Only the platform owner can open this.' USING ERRCODE = '42501'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_overview()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM admin_check();
    RETURN (
        WITH o AS (
            SELECT g.id, g.name, g.subscription_status AS status, g.subscription_plan AS plan, g.trial_ends_at, g.subscription_ends_at, g.created_at,
                   EXISTS (SELECT 1 FROM user_roles r WHERE r.organization_id = g.id AND r.role = 'org_admin') AS has_login,
                   EXISTS (SELECT 1 FROM org_sites s WHERE s.organization_id = g.id AND s.is_published) AS live,
                   EXISTS (SELECT 1 FROM courses c WHERE c.organization_id = g.id AND c.is_active AND nullif(c.center_code, '') IS NOT NULL AND NOT c.center_code_ok
                           AND course_needs_code(c.catalog_id, c.name)) AS code_waiting
            FROM organizations g),
        work AS (
            SELECT 1 AS rank, 'pending' AS kind, id, name, NULL::date AS day FROM o WHERE status = 'pending'
            UNION ALL SELECT 2, 'no_login', id, name, NULL FROM o WHERE status = 'approved' AND NOT has_login
            UNION ALL SELECT 3, 'code', id, name, NULL FROM o WHERE status = 'approved' AND code_waiting
            UNION ALL SELECT 4, 'ending', id, name, (CASE WHEN plan = 'trial' THEN trial_ends_at ELSE subscription_ends_at END AT TIME ZONE 'Asia/Kolkata')::date FROM o
                WHERE status = 'approved' AND CASE WHEN plan = 'trial' THEN trial_ends_at ELSE subscription_ends_at END < now() + interval '14 days')
        SELECT jsonb_build_object('institutes', count(*), 'working', count(*) FILTER (WHERE status = 'approved'), 'paused', count(*) FILTER (WHERE status = 'suspended'),
            'live', count(*) FILTER (WHERE live), 'new_30_days', count(*) FILTER (WHERE created_at > now() - interval '30 days'),
            'students', (SELECT count(*) FROM students WHERE is_active),
            'requests', (SELECT count(*) FROM institute_requests WHERE status = 'new'),
            'work_total', (SELECT count(*) FROM work),
            'work', coalesce((SELECT jsonb_agg(to_jsonb(w) - 'rank' ORDER BY w.rank, w.day, w.name) FROM (SELECT * FROM work ORDER BY rank, day, name LIMIT 20) w), '[]'))
        FROM o);
END $$;

CREATE OR REPLACE FUNCTION public.admin_institutes(_q TEXT DEFAULT '', _status TEXT DEFAULT NULL, _limit INTEGER DEFAULT 30, _offset INTEGER DEFAULT 0)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM admin_check();
    RETURN (
        WITH m AS (
            SELECT g.id, g.name, g.owner_name, g.phone, g.logo_url, g.address_json->>'city' AS city, g.subscription_status AS status, g.subscription_plan AS plan, g.max_students,
                   s.slug, coalesce(s.is_published, false) AS live, g.created_at, count(*) OVER () AS total
            FROM organizations g LEFT JOIN org_sites s ON s.organization_id = g.id
            WHERE (_status IS NULL OR g.subscription_status = _status)
              AND (btrim(_q) = '' OR concat_ws(' ', g.name, g.owner_name, g.email, g.phone, g.address_json->>'city', s.slug) ILIKE '%' || replace(replace(btrim(_q), '%', ''), '_', '') || '%')
            ORDER BY g.created_at DESC, g.id LIMIT least(_limit, 100) OFFSET _offset)
        SELECT jsonb_build_object('total', coalesce(max(m.total), 0), 'rows', coalesce(jsonb_agg(to_jsonb(m) - 'total' || jsonb_build_object(
            'students', (SELECT count(*) FROM students x WHERE x.organization_id = m.id AND x.is_active)) ORDER BY m.created_at DESC, m.id), '[]')) FROM m);
END $$;

CREATE OR REPLACE FUNCTION public.admin_institute_numbers(_org UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    PERFORM admin_check();
    RETURN jsonb_build_object(
        'students', (SELECT count(*) FROM students WHERE organization_id = _org AND is_active),
        'team', (SELECT count(DISTINCT user_id) FROM user_roles WHERE organization_id = _org AND role IN ('org_admin', 'manager', 'staff', 'teacher')),
        'batches', (SELECT count(*) FROM batches WHERE organization_id = _org AND is_active),
        'enquiries_30_days', (SELECT count(*) FROM inquiries WHERE organization_id = _org AND created_at > now() - interval '30 days'),
        'last_used', (SELECT max(created_at) FROM audit_logs WHERE organization_id = _org),
        'ai_30_days', (SELECT coalesce(sum(calls), 0) FROM ai_usage WHERE organization_id = _org AND day > today_in() - 30),
        'owners', coalesce((SELECT jsonb_agg(jsonb_build_object('id', u.id, 'name', p.full_name, 'email', u.email, 'last_login', u.last_sign_in_at) ORDER BY r.created_at)
            FROM user_roles r JOIN auth.users u ON u.id = r.user_id LEFT JOIN profiles p ON p.id = u.id WHERE r.organization_id = _org AND r.role = 'org_admin'), '[]'));
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_time ON public.audit_logs (organization_id, created_at DESC);

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['admin_check()', 'admin_overview()', 'admin_institutes(text,text,integer,integer)', 'admin_institute_numbers(uuid)', 'institute_open(uuid)'] LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
    END LOOP;
END $$;
COMMIT;
