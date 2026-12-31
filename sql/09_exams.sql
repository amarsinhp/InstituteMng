-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Exams, results and certificates. Run after 06 and 07. It does not need 08.
-- Adds one new table. Changes and deletes nothing that exists. Safe to run twice.
BEGIN;

CREATE TABLE IF NOT EXISTS public.exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    student_id UUID NOT NULL,
    course_id UUID NOT NULL,
    exam_date DATE,                       -- empty = date not known yet
    exam_time TIME,
    place TEXT,
    seat_no TEXT,
    result TEXT NOT NULL DEFAULT 'waiting' CHECK (result IN ('waiting', 'pass', 'fail', 'absent', 'cancelled')),
    marks TEXT,                           -- as printed: 78, 78/100, A grade
    is_closed BOOLEAN NOT NULL DEFAULT false,   -- failed or absent, and a new exam is set or not wanted
    certificate_no TEXT,
    received_on DATE,                     -- certificate came to the institute
    given_on DATE,                        -- certificate given to the student
    given_to TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (student_id, organization_id) REFERENCES public.students (id, organization_id),
    FOREIGN KEY (course_id, organization_id) REFERENCES public.courses (id, organization_id)
);
-- One open or passed exam per student per course. Failed attempts stay as history.
CREATE UNIQUE INDEX IF NOT EXISTS exams_one_open ON public.exams (student_id, course_id) WHERE result IN ('waiting', 'pass');
CREATE INDEX IF NOT EXISTS idx_exams_org ON public.exams (organization_id, result, exam_date);
CREATE INDEX IF NOT EXISTS idx_exams_student ON public.exams (student_id);
CREATE INDEX IF NOT EXISTS idx_exams_course ON public.exams (course_id);

ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exams FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.exams TO authenticated;
GRANT ALL ON public.exams TO service_role;
DROP POLICY IF EXISTS "Office can view" ON public.exams;
CREATE POLICY "Office can view" ON public.exams FOR SELECT TO authenticated
    USING (organization_id = (SELECT public.get_user_organization(auth.uid())) OR (SELECT public.is_super_admin(auth.uid())));
DROP POLICY IF EXISTS "Office can add" ON public.exams;
CREATE POLICY "Office can add" ON public.exams FOR INSERT TO authenticated WITH CHECK (public.is_office(organization_id));
DROP POLICY IF EXISTS "Office can change" ON public.exams;
CREATE POLICY "Office can change" ON public.exams FOR UPDATE TO authenticated
    USING (public.is_office(organization_id)) WITH CHECK (public.is_office(organization_id));

-- The steps must be in order: exam day, result, certificate came, certificate given.
CREATE OR REPLACE FUNCTION public.guard_exam()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    NEW.place := nullif(btrim(NEW.place), ''); NEW.seat_no := nullif(btrim(NEW.seat_no), ''); NEW.marks := nullif(btrim(NEW.marks), '');
    NEW.certificate_no := nullif(btrim(NEW.certificate_no), ''); NEW.given_to := nullif(btrim(NEW.given_to), '');
    IF TG_OP = 'UPDATE' AND (NEW.student_id <> OLD.student_id OR NEW.course_id <> OLD.course_id) THEN
        RAISE EXCEPTION 'The student or course of an exam cannot be changed. Remove this entry and make a new one.' USING ERRCODE = 'P0001';
    END IF;
    IF NEW.result IN ('pass', 'fail', 'absent') AND (NEW.exam_date IS NULL OR NEW.exam_date > today_in()) THEN
        RAISE EXCEPTION 'The result can be saved only on or after the exam day.' USING ERRCODE = 'P0001';
    END IF;
    IF NEW.result <> 'pass' AND (NEW.received_on IS NOT NULL OR NEW.given_on IS NOT NULL OR NEW.certificate_no IS NOT NULL) THEN
        RAISE EXCEPTION 'Only a passed student can have a certificate.' USING ERRCODE = 'P0001';
    END IF;
    IF NEW.received_on < NEW.exam_date OR NEW.received_on > today_in() OR NEW.given_on < NEW.received_on OR NEW.given_on > today_in() THEN
        RAISE EXCEPTION 'Please check the certificate date.' USING ERRCODE = 'P0001';
    END IF;
    IF NEW.given_on IS NOT NULL AND (NEW.received_on IS NULL OR NEW.given_to IS NULL) THEN
        RAISE EXCEPTION 'Write when the certificate came and who took it.' USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_exam ON public.exams;
CREATE TRIGGER guard_exam BEFORE INSERT OR UPDATE ON public.exams FOR EACH ROW EXECUTE FUNCTION public.guard_exam();
DROP TRIGGER IF EXISTS update_exams_updated_at ON public.exams;
CREATE TRIGGER update_exams_updated_at BEFORE UPDATE ON public.exams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS write_activity_log ON public.exams;
CREATE TRIGGER write_activity_log AFTER INSERT OR UPDATE OR DELETE ON public.exams FOR EACH ROW EXECUTE FUNCTION public.write_activity_log();

-- Where an exam is now: exam, result, certificate or done.
CREATE OR REPLACE FUNCTION public.exam_step(_result TEXT, _date DATE, _closed BOOLEAN, _given DATE, _today DATE)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN _result = 'waiting' THEN CASE WHEN _date <= _today THEN 'result' ELSE 'exam' END
                WHEN _result IN ('fail', 'absent') THEN CASE WHEN _closed THEN 'done' ELSE 'exam' END
                WHEN _result = 'pass' THEN CASE WHEN _given IS NULL THEN 'certificate' ELSE 'done' END END
$$;

-- Students of a batch, also those who finished it, to choose for an exam.
CREATE OR REPLACE FUNCTION public.exam_students(_batch UUID)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', person_name(s.personal_info), 'mobile', s.contact_info->>'mobile',
            'result', x.result, 'exam_date', x.exam_date) ORDER BY person_name(s.personal_info)), '[]')
    FROM batches b JOIN students s ON s.is_active AND EXISTS (SELECT 1 FROM enrollments e WHERE e.batch_id = b.id AND e.student_id = s.id AND e.status IN ('active', 'completed'))
    LEFT JOIN exams x ON x.student_id = s.id AND x.course_id = b.course_id AND x.result IN ('waiting', 'pass')
    WHERE b.id = _batch AND b.organization_id = get_user_organization(auth.uid())
$$;

-- Sets one exam for many students. A waiting exam gets the new date. A passed student is left out.
CREATE OR REPLACE FUNCTION public.book_exams(_course UUID, _students UUID[], _date DATE, _time TIME, _place TEXT)
RETURNS INTEGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _org UUID := get_user_organization(auth.uid()); _n INTEGER;
BEGIN
    IF _org IS NULL OR NOT EXISTS (SELECT 1 FROM courses WHERE id = _course AND organization_id = _org) THEN
        RAISE EXCEPTION 'You cannot set an exam for this course.' USING ERRCODE = '42501';
    END IF;
    IF coalesce(cardinality(_students), 0) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Choose 1 to 200 students.' USING ERRCODE = 'P0001'; END IF;
    UPDATE exams SET is_closed = true WHERE organization_id = _org AND course_id = _course AND student_id = ANY (_students)
        AND result IN ('fail', 'absent') AND NOT is_closed;
    INSERT INTO exams AS x (organization_id, student_id, course_id, exam_date, exam_time, place, created_by)
    SELECT _org, i, _course, _date, _time, _place, auth.uid() FROM (SELECT DISTINCT unnest(_students) AS i) q
    ON CONFLICT (student_id, course_id) WHERE result IN ('waiting', 'pass')
        DO UPDATE SET exam_date = excluded.exam_date, exam_time = excluded.exam_time, place = excluded.place WHERE x.result = 'waiting';
    GET DIAGNOSTICS _n = ROW_COUNT;
    RETURN _n;
END $$;

CREATE OR REPLACE FUNCTION public.exam_list(_step TEXT DEFAULT NULL, _q TEXT DEFAULT '', _limit INTEGER DEFAULT 30, _offset INTEGER DEFAULT 0, _student UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    WITH d AS (SELECT today_in() AS day, get_user_organization(auth.uid()) AS org),
    m AS (
        SELECT x.id, x.student_id, x.course_id, x.exam_date, to_char(x.exam_time, 'HH24:MI') AS exam_time, x.place, x.seat_no, x.result, x.marks, x.is_closed,
               x.certificate_no, x.received_on, x.given_on, x.given_to, person_name(s.personal_info) AS name, s.contact_info->>'mobile' AS mobile, c.name AS course,
               exam_step(x.result, x.exam_date, x.is_closed, x.given_on, d.day) AS step, count(*) OVER () AS total,
               row_number() OVER (ORDER BY CASE WHEN _step = 'done' OR _step IS NULL THEN x.updated_at END DESC, CASE WHEN _step = 'certificate' AND x.received_on IS NULL THEN 1 ELSE 0 END,
                   CASE WHEN x.result = 'waiting' THEN 1 ELSE 0 END, x.exam_date NULLS FIRST, x.exam_time NULLS LAST, x.id) AS n
        FROM d JOIN exams x ON x.organization_id = d.org AND x.result <> 'cancelled' JOIN students s ON s.id = x.student_id JOIN courses c ON c.id = x.course_id
        WHERE (_step IS NULL OR exam_step(x.result, x.exam_date, x.is_closed, x.given_on, d.day) = _step)
          AND (_student IS NULL OR x.student_id = _student)
          AND (btrim(_q) = '' OR person_name(s.personal_info) ILIKE '%' || replace(replace(btrim(_q), '%', ''), '_', '') || '%' OR s.contact_info->>'mobile' LIKE '%' || replace(btrim(_q), '%', '') || '%')
        ORDER BY n LIMIT least(_limit, 100) OFFSET _offset)
    SELECT jsonb_build_object('total', coalesce(max(m.total), 0), 'rows', coalesce(jsonb_agg(to_jsonb(m) - 'total' - 'n' || jsonb_build_object('fee_due',
        (SELECT coalesce(sum(f.amount - coalesce((SELECT sum(p.amount) FROM payments p WHERE p.fee_id = f.id AND p.cancelled_at IS NULL), 0)), 0)
           FROM fees f WHERE f.student_id = m.student_id AND f.status <> 'paid')) ORDER BY m.n), '[]')) FROM m
$$;

CREATE OR REPLACE FUNCTION public.exam_counts()
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object(
        'next_7_days', count(*) FILTER (WHERE x.result = 'waiting' AND x.exam_date BETWEEN d.day + 1 AND d.day + 7),
        'no_date', count(*) FILTER (WHERE x.result = 'waiting' AND x.exam_date IS NULL),
        'result', count(*) FILTER (WHERE x.result = 'waiting' AND x.exam_date <= d.day),
        'again', count(*) FILTER (WHERE x.result IN ('fail', 'absent') AND NOT x.is_closed),
        'to_come', count(*) FILTER (WHERE x.result = 'pass' AND x.received_on IS NULL),
        'to_give', count(*) FILTER (WHERE x.result = 'pass' AND x.received_on IS NOT NULL AND x.given_on IS NULL))
    FROM (SELECT today_in() AS day, get_user_organization(auth.uid()) AS org) d LEFT JOIN exams x ON x.organization_id = d.org
$$;

DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['exam_students(uuid)', 'book_exams(uuid,uuid[],date,time,text)', 'exam_list(text,text,integer,integer,uuid)', 'exam_counts()'] LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
    END LOOP;
END $$;
COMMIT;
