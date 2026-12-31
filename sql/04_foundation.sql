-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Phase 1 foundation: branches, courses, batches, teachers, enrolments, guardians, and their access rules.
-- Run after 01, 02 (check) and 03. Deletes no table, row or function. Safe to run twice.

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations'
                   AND policyname = 'Super admins can add organizations') THEN
        RAISE EXCEPTION 'Run sql/01_security.sql first.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.app_role'::regtype AND enumlabel = 'parent') THEN
        RAISE EXCEPTION 'Run sql/03_new_roles.sql first.';
    END IF;
END $$;

-- =====================================================================
-- 1. TABLES
-- Every link carries organization_id, so the database itself refuses a link between two institutes.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    phone TEXT,
    address_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_main BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, organization_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS branches_one_main ON public.branches (organization_id) WHERE is_main AND is_active;

CREATE TABLE IF NOT EXISTS public.courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    code TEXT,
    description TEXT,
    duration_text TEXT,
    fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (fee_amount >= 0),
    syllabus JSONB NOT NULL DEFAULT '[]'::jsonb,
    show_on_website BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, organization_id)
);

CREATE TABLE IF NOT EXISTS public.batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    branch_id UUID,
    course_id UUID NOT NULL,
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    room TEXT,
    days_of_week SMALLINT[] NOT NULL DEFAULT '{}' CHECK (days_of_week <@ ARRAY[0,1,2,3,4,5,6]::smallint[]),
    start_time TIME,
    end_time TIME,
    start_date DATE,
    end_date DATE,
    capacity INTEGER CHECK (capacity > 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, organization_id),
    FOREIGN KEY (branch_id, organization_id) REFERENCES public.branches (id, organization_id),
    FOREIGN KEY (course_id, organization_id) REFERENCES public.courses (id, organization_id),
    CHECK (end_time IS NULL OR start_time IS NULL OR end_time > start_time),
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.batch_teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    batch_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (batch_id, user_id),
    FOREIGN KEY (batch_id, organization_id) REFERENCES public.batches (id, organization_id)
);

-- Existing students table: add what is missing, change nothing that is there.
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS branch_id UUID;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'students_id_org_key') THEN
        ALTER TABLE public.students ADD CONSTRAINT students_id_org_key UNIQUE (id, organization_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'students_branch_fkey') THEN
        ALTER TABLE public.students ADD CONSTRAINT students_branch_fkey
            FOREIGN KEY (branch_id, organization_id) REFERENCES public.branches (id, organization_id);
    END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS students_one_login ON public.students (organization_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_students_user ON public.students (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_students_org_list ON public.students (organization_id, is_active, enrollment_date DESC, id);

CREATE TABLE IF NOT EXISTS public.enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    student_id UUID NOT NULL,
    batch_id UUID NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('waiting', 'active', 'completed', 'left', 'transferred')),
    joined_on DATE NOT NULL DEFAULT CURRENT_DATE,
    left_on DATE,
    leave_reason TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (student_id, organization_id) REFERENCES public.students (id, organization_id),
    FOREIGN KEY (batch_id, organization_id) REFERENCES public.batches (id, organization_id)
);
-- One open place per student per batch. Old rows stay as history, so re-admission works.
CREATE UNIQUE INDEX IF NOT EXISTS enrollments_one_open ON public.enrollments (student_id, batch_id) WHERE status IN ('waiting', 'active');

CREATE TABLE IF NOT EXISTS public.guardians (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    full_name TEXT NOT NULL CHECK (btrim(full_name) <> ''),
    mobile TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, organization_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS guardians_one_login ON public.guardians (organization_id, user_id) WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.guardian_students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    guardian_id UUID NOT NULL,
    student_id UUID NOT NULL,
    relation TEXT NOT NULL DEFAULT 'parent',
    is_primary BOOLEAN NOT NULL DEFAULT false,
    consent_given_at TIMESTAMPTZ,
    consent_taken_by UUID REFERENCES auth.users(id),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (guardian_id, student_id),
    FOREIGN KEY (guardian_id, organization_id) REFERENCES public.guardians (id, organization_id),
    FOREIGN KEY (student_id, organization_id) REFERENCES public.students (id, organization_id)
);

-- Attendance: one entry per student, per day, PER BATCH. Entries without a batch work exactly as before.
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS batch_id UUID;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_batch_fkey') THEN
        ALTER TABLE public.attendance ADD CONSTRAINT attendance_batch_fkey
            FOREIGN KEY (batch_id, organization_id) REFERENCES public.batches (id, organization_id);
    END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS attendance_student_day_batch
    ON public.attendance (student_id, date, batch_id) NULLS NOT DISTINCT;
ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS attendance_student_id_date_key;

CREATE INDEX IF NOT EXISTS idx_courses_org ON public.courses (organization_id);
CREATE INDEX IF NOT EXISTS idx_batches_org ON public.batches (organization_id);
CREATE INDEX IF NOT EXISTS idx_batches_course ON public.batches (course_id);
CREATE INDEX IF NOT EXISTS idx_batch_teachers_user ON public.batch_teachers (user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_org ON public.enrollments (organization_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_batch ON public.enrollments (batch_id, status);
CREATE INDEX IF NOT EXISTS idx_guardians_org ON public.guardians (organization_id);
CREATE INDEX IF NOT EXISTS idx_guardians_user ON public.guardians (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_guardian_students_student ON public.guardian_students (student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_batch_date ON public.attendance (batch_id, date);

DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['branches', 'courses', 'batches', 'enrollments', 'guardians'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS update_%1$s_updated_at ON public.%1$I', t);
        EXECUTE format('CREATE TRIGGER update_%1$s_updated_at BEFORE UPDATE ON public.%1$I
                        FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t);
    END LOOP;
END $$;

-- =====================================================================
-- 2. WHO IS ASKING. These answer only for the logged-in user.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.my_role_org_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT organization_id FROM user_roles WHERE user_id = auth.uid() AND organization_id IS NOT NULL
$$;

CREATE OR REPLACE FUNCTION public.my_teaching_batch_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT bt.batch_id
    FROM batch_teachers bt
    JOIN user_roles r ON r.user_id = bt.user_id AND r.organization_id = bt.organization_id AND r.role = 'teacher'
    WHERE bt.user_id = auth.uid() AND bt.is_active
$$;

CREATE OR REPLACE FUNCTION public.my_teaching_student_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT e.student_id FROM enrollments e
    WHERE e.status = 'active' AND e.batch_id IN (SELECT my_teaching_batch_ids())
$$;

-- A student gets his own id. A parent gets the ids of linked children.
CREATE OR REPLACE FUNCTION public.my_family_student_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT s.id FROM students s
    JOIN user_roles r ON r.user_id = s.user_id AND r.organization_id = s.organization_id AND r.role = 'student'
    WHERE s.user_id = auth.uid()
    UNION
    SELECT gs.student_id FROM guardians g
    JOIN user_roles r ON r.user_id = g.user_id AND r.organization_id = g.organization_id AND r.role = 'parent'
    JOIN guardian_students gs ON gs.guardian_id = g.id AND gs.is_active
    WHERE g.user_id = auth.uid() AND g.is_active
$$;

CREATE OR REPLACE FUNCTION public.my_family_batch_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT batch_id FROM enrollments WHERE student_id IN (SELECT my_family_student_ids())
$$;

-- Office team of one institute (owner, manager, office staff).
CREATE OR REPLACE FUNCTION public.is_office(_org UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT _org IS NOT NULL AND _org = get_user_organization(auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.is_manager(_org UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT is_office(_org) AND (has_role(auth.uid(), 'org_admin', _org) OR has_role(auth.uid(), 'manager', _org))
$$;

-- =====================================================================
-- 3. ACCESS RULES
-- =====================================================================

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_students ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.branches, public.courses, public.batches, public.batch_teachers,
              public.enrollments, public.guardians, public.guardian_students FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.branches, public.courses, public.batches, public.batch_teachers,
              public.enrollments, public.guardians, public.guardian_students TO authenticated;
GRANT ALL ON public.branches, public.courses, public.batches, public.batch_teachers,
              public.enrollments, public.guardians, public.guardian_students TO service_role;

DO $$
DECLARE t TEXT;
BEGIN
    -- Office can see. Super admin can see.
    FOREACH t IN ARRAY ARRAY['branches', 'courses', 'batches', 'batch_teachers', 'enrollments', 'guardians', 'guardian_students'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Office can view" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Office can view" ON public.%I FOR SELECT TO authenticated
            USING (organization_id = (SELECT public.get_user_organization(auth.uid())) OR (SELECT public.is_super_admin(auth.uid())))', t);
    END LOOP;
    -- Set-up tables: only owner and manager can change.
    FOREACH t IN ARRAY ARRAY['branches', 'courses', 'batches', 'batch_teachers'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Managers can add" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Managers can add" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_manager(organization_id))', t);
        EXECUTE format('DROP POLICY IF EXISTS "Managers can change" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Managers can change" ON public.%I FOR UPDATE TO authenticated
            USING (public.is_manager(organization_id)) WITH CHECK (public.is_manager(organization_id))', t);
    END LOOP;
    -- Daily work tables: all office staff can change.
    FOREACH t IN ARRAY ARRAY['enrollments', 'guardians', 'guardian_students'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Office can add" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Office can add" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_office(organization_id))', t);
        EXECUTE format('DROP POLICY IF EXISTS "Office can change" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Office can change" ON public.%I FOR UPDATE TO authenticated
            USING (public.is_office(organization_id)) WITH CHECK (public.is_office(organization_id))', t);
    END LOOP;
    -- Any login of the institute can read its branches and courses.
    FOREACH t IN ARRAY ARRAY['branches', 'courses'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Members can view" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Members can view" ON public.%I FOR SELECT TO authenticated
            USING (organization_id IN (SELECT public.my_role_org_ids()))', t);
    END LOOP;
END $$;

-- Teacher: own batches only.
DROP POLICY IF EXISTS "Teachers can view own batches" ON public.batches;
CREATE POLICY "Teachers can view own batches" ON public.batches FOR SELECT TO authenticated
USING (id IN (SELECT public.my_teaching_batch_ids()));
DROP POLICY IF EXISTS "Teachers can view own assignment" ON public.batch_teachers;
CREATE POLICY "Teachers can view own assignment" ON public.batch_teachers FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Teachers can view own enrolments" ON public.enrollments;
CREATE POLICY "Teachers can view own enrolments" ON public.enrollments FOR SELECT TO authenticated
USING (batch_id IN (SELECT public.my_teaching_batch_ids()));
DROP POLICY IF EXISTS "Teachers can view own students" ON public.students;
CREATE POLICY "Teachers can view own students" ON public.students FOR SELECT TO authenticated
USING (id IN (SELECT public.my_teaching_student_ids()));
DROP POLICY IF EXISTS "Teachers can view own attendance" ON public.attendance;
CREATE POLICY "Teachers can view own attendance" ON public.attendance FOR SELECT TO authenticated
USING (batch_id IN (SELECT public.my_teaching_batch_ids()));
DROP POLICY IF EXISTS "Teachers can mark attendance" ON public.attendance;
CREATE POLICY "Teachers can mark attendance" ON public.attendance FOR INSERT TO authenticated
WITH CHECK (marked_by = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.enrollments e WHERE e.student_id = attendance.student_id
                AND e.batch_id = attendance.batch_id AND e.status = 'active'
                AND e.batch_id IN (SELECT public.my_teaching_batch_ids())));
DROP POLICY IF EXISTS "Teachers can correct attendance" ON public.attendance;
CREATE POLICY "Teachers can correct attendance" ON public.attendance FOR UPDATE TO authenticated
USING (batch_id IN (SELECT public.my_teaching_batch_ids()))
WITH CHECK (marked_by = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.enrollments e WHERE e.student_id = attendance.student_id
                AND e.batch_id = attendance.batch_id AND e.batch_id IN (SELECT public.my_teaching_batch_ids())));

-- Student and parent: own or linked record only. No change is possible.
DROP POLICY IF EXISTS "Family can view student" ON public.students;
CREATE POLICY "Family can view student" ON public.students FOR SELECT TO authenticated
USING (id IN (SELECT public.my_family_student_ids()));
DROP POLICY IF EXISTS "Family can view enrolments" ON public.enrollments;
CREATE POLICY "Family can view enrolments" ON public.enrollments FOR SELECT TO authenticated
USING (student_id IN (SELECT public.my_family_student_ids()));
DROP POLICY IF EXISTS "Family can view batches" ON public.batches;
CREATE POLICY "Family can view batches" ON public.batches FOR SELECT TO authenticated
USING (id IN (SELECT public.my_family_batch_ids()));

-- Attendance and fees reach the family through these two functions, so office notes stay private.
CREATE OR REPLACE FUNCTION public.family_attendance(_from DATE, _to DATE)
RETURNS TABLE (student_id UUID, date DATE, batch_name TEXT, status TEXT, check_in_time TIME, check_out_time TIME)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT a.student_id, a.date, b.name, a.status, a.check_in_time, a.check_out_time
    FROM attendance a LEFT JOIN batches b ON b.id = a.batch_id
    WHERE a.student_id IN (SELECT my_family_student_ids()) AND a.date BETWEEN _from AND _to
    ORDER BY a.date DESC
$$;

CREATE OR REPLACE FUNCTION public.family_fees()
RETURNS TABLE (student_id UUID, fee_id UUID, fee_name TEXT, amount NUMERIC, paid NUMERIC, due NUMERIC, due_date DATE)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT f.student_id, f.id, t.name, f.amount, p.paid, greatest(f.amount - p.paid, 0), f.due_date
    FROM fees f
    JOIN fee_types t ON t.id = f.fee_type_id
    CROSS JOIN LATERAL (SELECT coalesce(sum(x.amount), 0) AS paid FROM payments x WHERE x.fee_id = f.id) p
    WHERE f.student_id IN (SELECT my_family_student_ids())
    ORDER BY f.due_date
$$;

-- Names and phones of institute users: office only. A parent login must not list other parents.
DROP POLICY IF EXISTS "Users can view org profiles" ON public.profiles;
CREATE POLICY "Users can view org profiles" ON public.profiles FOR SELECT
USING (organization_id = (SELECT public.get_user_organization(auth.uid())) OR (SELECT public.is_super_admin(auth.uid())));

-- Same viewing rule as before on the big tables, but worked out once per query instead of once per row.
DO $$
DECLARE p RECORD;
BEGIN
    FOR p IN SELECT * FROM (VALUES
        ('students', 'Users can view students in their organization'),
        ('attendance', 'Users can view attendance in their organization'),
        ('fees', 'Users can view fees in their organization'),
        ('payments', 'Users can view payments in their organization'),
        ('inquiries', 'Users can view inquiries in their organization'),
        ('inquiry_follow_ups', 'Users can view follow-ups in their organization'),
        ('communication_logs', 'Users can view communication logs in their org'),
        ('notification_logs', 'Users can view notification logs in their organization')
    ) AS x(tbl, pol) LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.pol, p.tbl);
        EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT
            USING (organization_id = (SELECT public.get_user_organization(auth.uid())) OR (SELECT public.is_super_admin(auth.uid())))', p.pol, p.tbl);
    END LOOP;
END $$;

-- Owner can add a teacher too, and can remove a role when someone leaves. Never his own, never an owner role.
DROP POLICY IF EXISTS "Org admins can insert roles" ON public.user_roles;
CREATE POLICY "Org admins can insert roles" ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (organization_id IS NOT NULL
    AND role::text IN ('manager', 'staff', 'teacher', 'user')
    AND public.has_role(auth.uid(), 'org_admin', organization_id));
DROP POLICY IF EXISTS "Org admins can remove roles" ON public.user_roles;
CREATE POLICY "Org admins can remove roles" ON public.user_roles FOR DELETE TO authenticated
USING (organization_id IS NOT NULL AND user_id <> auth.uid()
    AND role::text IN ('manager', 'staff', 'teacher', 'user', 'student', 'parent')
    AND public.has_role(auth.uid(), 'org_admin', organization_id));

-- =====================================================================
-- 4. GUARDS. auth.uid() is empty for the SQL editor and for server functions, so those keep working.
-- =====================================================================

-- An institute cannot raise its own plan, trial or student limit.
CREATE OR REPLACE FUNCTION public.guard_plan_columns()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF auth.uid() IS NULL OR is_super_admin(auth.uid()) THEN RETURN NEW; END IF;
    IF (NEW.subscription_status, NEW.subscription_plan, NEW.trial_ends_at, NEW.subscription_ends_at, NEW.max_students,
        NEW.approved_at, NEW.approved_by, NEW.rejection_reason, NEW.is_active)
       IS DISTINCT FROM
       (OLD.subscription_status, OLD.subscription_plan, OLD.trial_ends_at, OLD.subscription_ends_at, OLD.max_students,
        OLD.approved_at, OLD.approved_by, OLD.rejection_reason, OLD.is_active) THEN
        RAISE EXCEPTION 'Only the platform owner can change the plan or limits.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_plan_columns ON public.organizations;
CREATE TRIGGER guard_plan_columns BEFORE UPDATE ON public.organizations
    FOR EACH ROW EXECUTE FUNCTION public.guard_plan_columns();

-- Student limit, checked in the database. Also: a login can be linked to a student only by the server.
CREATE OR REPLACE FUNCTION public.guard_student_write()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _limit INTEGER; _status TEXT;
BEGIN
    IF auth.uid() IS NULL OR is_super_admin(auth.uid()) THEN RETURN NEW; END IF;
    IF (TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL)
       OR (TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
        RAISE EXCEPTION 'A login is linked with the joining code only.' USING ERRCODE = '42501';
    END IF;
    IF NEW.is_active AND (TG_OP = 'INSERT' OR NOT OLD.is_active) THEN
        SELECT max_students, subscription_status INTO _limit, _status
        FROM organizations WHERE id = NEW.organization_id FOR UPDATE;
        IF _status <> 'approved' THEN
            RAISE EXCEPTION 'This institute is not approved for new admissions.' USING ERRCODE = 'P0001';
        END IF;
        IF (SELECT count(*) FROM students WHERE organization_id = NEW.organization_id AND is_active) >= _limit THEN
            RAISE EXCEPTION 'Student limit of % reached. Ask the platform owner to increase it.', _limit USING ERRCODE = 'P0001';
        END IF;
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_student_write ON public.students;
CREATE TRIGGER guard_student_write BEFORE INSERT OR UPDATE ON public.students
    FOR EACH ROW EXECUTE FUNCTION public.guard_student_write();

CREATE OR REPLACE FUNCTION public.guard_guardian_login()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF auth.uid() IS NULL OR is_super_admin(auth.uid()) THEN RETURN NEW; END IF;
    IF (TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL)
       OR (TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
        RAISE EXCEPTION 'A login is linked with the joining code only.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_guardian_login ON public.guardians;
CREATE TRIGGER guard_guardian_login BEFORE INSERT OR UPDATE ON public.guardians
    FOR EACH ROW EXECUTE FUNCTION public.guard_guardian_login();

-- Attendance, fee and payment must belong to a student of the same institute.
CREATE OR REPLACE FUNCTION public.guard_same_institute()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM students WHERE id = NEW.student_id AND organization_id = NEW.organization_id) THEN
        RAISE EXCEPTION 'This student is not in your institute.' USING ERRCODE = '42501';
    END IF;
    IF TG_TABLE_NAME = 'payments' THEN
        IF NOT EXISTS (SELECT 1 FROM fees WHERE id = NEW.fee_id AND student_id = NEW.student_id
                       AND organization_id = NEW.organization_id) THEN
            RAISE EXCEPTION 'This fee does not belong to this student.' USING ERRCODE = '42501';
        END IF;
    END IF;
    RETURN NEW;
END $$;
DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['attendance', 'fees', 'payments'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS guard_same_institute ON public.%I', t);
        EXECUTE format('CREATE TRIGGER guard_same_institute BEFORE INSERT OR UPDATE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION public.guard_same_institute()', t);
    END LOOP;
END $$;

-- A full batch does not take one more. Use the waiting list.
CREATE OR REPLACE FUNCTION public.guard_batch_capacity()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _capacity INTEGER;
BEGIN
    IF NEW.status = 'active' AND (TG_OP = 'INSERT' OR OLD.status <> 'active' OR OLD.batch_id <> NEW.batch_id) THEN
        SELECT capacity INTO _capacity FROM batches WHERE id = NEW.batch_id FOR UPDATE;
        IF _capacity IS NOT NULL
           AND (SELECT count(*) FROM enrollments WHERE batch_id = NEW.batch_id AND status = 'active') >= _capacity THEN
            RAISE EXCEPTION 'This batch is full. Add the student to the waiting list.' USING ERRCODE = 'P0001';
        END IF;
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_batch_capacity ON public.enrollments;
CREATE TRIGGER guard_batch_capacity BEFORE INSERT OR UPDATE ON public.enrollments
    FOR EACH ROW EXECUTE FUNCTION public.guard_batch_capacity();

-- =====================================================================
-- 5. ACTIVITY LOG. Written by the database, so no user can skip or edit it.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.write_activity_log()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _old JSONB; _new JSONB; _row JSONB;
BEGIN
    IF TG_OP <> 'INSERT' THEN _old := to_jsonb(OLD); END IF;
    IF TG_OP <> 'DELETE' THEN _new := to_jsonb(NEW); END IF;
    _row := coalesce(_new, _old);
    INSERT INTO audit_logs (organization_id, user_id, action, table_name, record_id, old_data, new_data)
    VALUES ((SELECT id FROM organizations WHERE id = (_row ->> 'organization_id')::uuid),
            coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'),  -- zeros = SQL editor or server
            TG_OP, TG_TABLE_NAME, (_row ->> 'id')::uuid, _old, _new);
    RETURN NULL;
END $$;
DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['fees', 'payments', 'fee_types', 'user_roles', 'enrollments', 'guardian_students', 'batch_teachers'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS write_activity_log ON public.%I', t);
        EXECUTE format('CREATE TRIGGER write_activity_log AFTER INSERT OR UPDATE OR DELETE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION public.write_activity_log()', t);
    END LOOP;
    DROP TRIGGER IF EXISTS write_activity_log ON public.students;
    CREATE TRIGGER write_activity_log AFTER UPDATE OR DELETE ON public.students
        FOR EACH ROW EXECUTE FUNCTION public.write_activity_log();
    DROP TRIGGER IF EXISTS write_activity_log ON public.attendance;
    CREATE TRIGGER write_activity_log AFTER UPDATE OR DELETE ON public.attendance
        FOR EACH ROW EXECUTE FUNCTION public.write_activity_log();
END $$;

-- =====================================================================
-- 6. FUNCTION PERMISSIONS. Nothing here can be called without login.
-- =====================================================================
REVOKE EXECUTE ON FUNCTION public.my_role_org_ids(), public.my_teaching_batch_ids(), public.my_teaching_student_ids(),
    public.my_family_student_ids(), public.my_family_batch_ids(), public.is_office(UUID), public.is_manager(UUID),
    public.family_attendance(DATE, DATE), public.family_fees() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_role_org_ids(), public.my_teaching_batch_ids(), public.my_teaching_student_ids(),
    public.my_family_student_ids(), public.my_family_batch_ids(), public.is_office(UUID), public.is_manager(UUID),
    public.family_attendance(DATE, DATE), public.family_fees() TO authenticated, service_role;

COMMIT;
