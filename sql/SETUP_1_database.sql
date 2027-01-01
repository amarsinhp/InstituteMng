-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- SETUP 1 OF 2: the full database for the new app, in one paste.
-- It is files 01, 03, 04, 06, 09, 11, 13 and 08 joined, in the right order. If you run this, do not run those files.
-- Deletes no table, row or function. Safe to run again.
-- The last result is a check list. Every row must say OK.

-- Stops here if this is another project.
DO $$
BEGIN
    IF to_regclass('public.inquiries') IS NULL OR to_regclass('public.fee_types') IS NULL OR to_regclass('public.user_roles') IS NULL OR to_regclass('public.farmers') IS NOT NULL THEN
        RAISE EXCEPTION 'This is not the AP-TECH project. Nothing was changed. Open project kskotvdsmzcylqrvafvx and try again.';
    END IF;
END $$;


-- #####################################################################
-- 01_security.sql
-- #####################################################################
-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Security fix. Changes rules only. Deletes no table, row, file or function. Safe to run twice.

BEGIN;

-- 1. Roles: a user can no longer give a role to himself.
--    Super admins keep full control through their existing policy.
--    An institute admin can add only manager, staff or user, and only in his own institute.
DROP POLICY IF EXISTS "Org admins can insert roles" ON public.user_roles;
CREATE POLICY "Org admins can insert roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
    organization_id IS NOT NULL
    AND role IN ('manager', 'staff', 'user')
    AND public.has_role(auth.uid(), 'org_admin', organization_id)
);

-- 2. Student, fee, attendance, enquiry and message data: being linked to an institute is not enough,
--    the user must also hold a working role there. All data policies already call this function.
CREATE OR REPLACE FUNCTION public.get_user_organization(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p.organization_id
    FROM public.profiles p
    WHERE p.id = _user_id
      AND EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id = p.id
            AND r.organization_id = p.organization_id
            AND r.role IN ('org_admin', 'manager', 'staff')
      )
$$;

-- 3. Profiles: a user cannot link himself to any institute he likes.
--    Allowed: super admin, server-side work, an institute where he already holds a role,
--    or the institute registered with his own login email.
CREATE OR REPLACE FUNCTION public.guard_profile_organization()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.organization_id IS NULL OR auth.uid() IS NULL OR public.is_super_admin(auth.uid()) THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.organization_id IS NOT DISTINCT FROM OLD.organization_id THEN
        RETURN NEW;
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_roles
               WHERE user_id = auth.uid() AND organization_id = NEW.organization_id)
       OR EXISTS (SELECT 1 FROM public.organizations
                  WHERE id = NEW.organization_id AND lower(email) = lower(auth.jwt() ->> 'email')) THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'You are not allowed to join this institute. Ask the institute admin.'
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_organization ON public.profiles;
CREATE TRIGGER guard_profile_organization
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.guard_profile_organization();

-- 4. Institutes: public registration closed. Only a super admin can add an institute.
DROP POLICY IF EXISTS "Anyone can register organization" ON public.organizations;
DROP POLICY IF EXISTS "Super admins can add organizations" ON public.organizations;
CREATE POLICY "Super admins can add organizations"
ON public.organizations FOR INSERT TO authenticated
WITH CHECK (public.is_super_admin(auth.uid()));

-- 5. Audit log: nobody can write false entries from the app.
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;

-- 6. Photos and logos: only staff can upload or change, only an admin can delete.
--    Listing all student photos is closed. Existing photo links keep working.
DROP POLICY IF EXISTS "Anyone can view student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update student photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete student photos" ON storage.objects;
DROP POLICY IF EXISTS "Public logo uploads" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their org logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their org logos" ON storage.objects;

DROP POLICY IF EXISTS "Staff can view photo files" ON storage.objects;
CREATE POLICY "Staff can view photo files"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'student-photos' AND (public.get_user_organization(auth.uid()) IS NOT NULL OR public.is_super_admin(auth.uid())));

DROP POLICY IF EXISTS "Staff can upload photos and logos" ON storage.objects;
CREATE POLICY "Staff can upload photos and logos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id IN ('student-photos', 'logos') AND (public.get_user_organization(auth.uid()) IS NOT NULL OR public.is_super_admin(auth.uid())));

DROP POLICY IF EXISTS "Staff can update photos and logos" ON storage.objects;
CREATE POLICY "Staff can update photos and logos"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id IN ('student-photos', 'logos') AND (public.get_user_organization(auth.uid()) IS NOT NULL OR public.is_super_admin(auth.uid())));

DROP POLICY IF EXISTS "Admins can delete photos and logos" ON storage.objects;
CREATE POLICY "Admins can delete photos and logos"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id IN ('student-photos', 'logos')
       AND (public.has_role(auth.uid(), 'org_admin', public.get_user_organization(auth.uid())) AND public.get_user_organization(auth.uid()) IS NOT NULL
            OR public.is_super_admin(auth.uid())));

COMMIT;

-- #####################################################################
-- 03_new_roles.sql
-- #####################################################################
-- New roles must be saved before the next part can use them.
BEGIN;
-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Adds three login types. Run this file ALONE, before 04. Safe to run twice.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'teacher';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'student';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'parent';
COMMIT;

-- #####################################################################
-- 04_foundation.sql
-- #####################################################################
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

-- #####################################################################
-- 06_platform.sql
-- #####################################################################
-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Phase 1b: institute website, web address, branding, ready course list, new-institute set-up,
-- server-side receipts, one-step admission, fast attendance, and the screens' data functions.
-- Run after 04 and 05. Deletes no table, row or function. Safe to run twice.

BEGIN;

DO $$ BEGIN
    IF to_regclass('public.enrollments') IS NULL THEN RAISE EXCEPTION 'Run sql/04_foundation.sql first.'; END IF;
END $$;

-- India date. The server clock is UTC, so before 5:30 am CURRENT_DATE would still be yesterday.
CREATE OR REPLACE FUNCTION public.today_in() RETURNS DATE LANGUAGE sql STABLE AS $$
    SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date
$$;

-- =====================================================================
-- 1. TABLES
-- =====================================================================

-- Ready course list of the platform. An institute gets its own COPY, so its fee and text can differ.
CREATE TABLE IF NOT EXISTS public.course_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    name_mr TEXT,
    description TEXT,
    description_mr TEXT,
    duration_text TEXT,
    needs_center_code BOOLEAN NOT NULL DEFAULT false,  -- shown on a website only after the platform owner checks the centre code
    sort_order INTEGER NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO public.course_catalog (code, name, name_mr, description, description_mr, duration_text, needs_center_code, sort_order) VALUES
 ('ms-cit', 'MS-CIT', 'एमएस-सीआयटी', 'Computer and internet skills from the basics.', 'संगणक आणि इंटरनेटची सुरुवातीपासून ओळख.', '120 hours, 2 months', true, 10),
 ('klic-tally', 'KLiC Tally Prime with GST', 'KLiC टॅली प्राईम, जीएसटीसह', 'Accounts, vouchers, stock and GST reports in Tally Prime.', 'टॅली प्राईममध्ये हिशोब, व्हाउचर, स्टॉक आणि जीएसटी रिपोर्ट.', '120 hours, 2 months', true, 20),
 ('klic-excel', 'KLiC Advanced Excel', 'KLiC अ‍ॅडव्हान्स एक्सेल', 'Collect, clean and study data, and make reports that an office can use.', 'माहिती गोळा करणे, तपासणे आणि ऑफिससाठी रिपोर्ट बनवणे.', '120 hours, 2 months', true, 30),
 ('gcc-tbc', 'Computer Typing (GCC-TBC)', 'संगणक टायपिंग (GCC-TBC)', 'Government typing course in English, Hindi and Marathi.', 'इंग्रजी, हिंदी आणि मराठीचा शासकीय टायपिंग कोर्स.', '6 months', true, 40),
 ('klic-data-entry', 'KLiC Data Entry and Data Management', 'KLiC डेटा एंट्री आणि डेटा मॅनेजमेंट', 'Fast, correct data entry with spreadsheets and online forms.', 'स्प्रेडशीट आणि ऑनलाइन फॉर्ममध्ये जलद आणि अचूक डेटा एंट्री.', NULL, true, 50),
 ('csms-deep', 'CSMS-DEEP', 'CSMS-DEEP', 'Skill course by SARTHI with MKCL, for eligible students.', 'पात्र विद्यार्थ्यांसाठी सारथी आणि एमकेसीएलचा कौशल्य कोर्स.', NULL, true, 60),
 ('basic-computer', 'Basic Computer', 'बेसिक कॉम्प्युटर', 'Windows, files, internet and email for beginners.', 'नवशिक्यांसाठी विंडोज, फाईल, इंटरनेट आणि ईमेल.', NULL, false, 70),
 ('ms-office', 'MS Office', 'एमएस ऑफिस', 'Word, Excel and PowerPoint for study and office work.', 'अभ्यास आणि ऑफिसच्या कामासाठी वर्ड, एक्सेल आणि पॉवरपॉइंट.', NULL, false, 80),
 ('dtp', 'DTP and Graphic Design', 'डीटीपी आणि ग्राफिक डिझाईन', 'Design cards, banners and advertisements.', 'कार्ड, बॅनर आणि जाहिरात डिझाईन.', NULL, false, 90),
 ('web-design', 'Web Design', 'वेब डिझाईन', 'Make web pages with HTML, CSS and JavaScript.', 'HTML, CSS आणि JavaScript वापरून वेब पेज बनवणे.', NULL, false, 100)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS catalog_id UUID REFERENCES public.course_catalog(id);
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS name_mr TEXT;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS description_mr TEXT;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS center_code TEXT;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS center_code_ok BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS courses_one_per_catalog ON public.courses (organization_id, catalog_id) WHERE catalog_id IS NOT NULL;

-- Everything an institute can change on its public website, and its app name and colour.
CREATE TABLE IF NOT EXISTS public.org_sites (
    organization_id UUID PRIMARY KEY REFERENCES public.organizations(id),
    slug TEXT NOT NULL UNIQUE,                         -- short web name
    short_name TEXT NOT NULL CHECK (char_length(btrim(short_name)) BETWEEN 2 AND 12),  -- name under the phone icon
    template TEXT NOT NULL DEFAULT 'keys' CHECK (template IN ('keys', 'plain')),
    accent TEXT NOT NULL DEFAULT '#5430D6' CHECK (accent ~ '^#[0-9A-Fa-f]{6}$'),
    tagline TEXT, tagline_mr TEXT,
    about TEXT, about_mr TEXT,
    services TEXT, services_mr TEXT,
    hours TEXT, hours_mr TEXT,
    public_phone TEXT,
    whatsapp TEXT,
    map_url TEXT CHECK (map_url IS NULL OR map_url ~ '^https://'),
    is_published BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT org_sites_slug_rule CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)?$' AND char_length(slug) BETWEEN 3 AND 15 AND slug !~ '-app$')
);

-- An institute's own domain. One row for the website, one for the app.
CREATE TABLE IF NOT EXISTS public.site_domains (
    host TEXT PRIMARY KEY CHECK (host = lower(host) AND host ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    kind TEXT NOT NULL CHECK (kind IN ('website', 'app')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_site_domains_org ON public.site_domains (organization_id);

CREATE TABLE IF NOT EXISTS public.site_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    path TEXT NOT NULL,
    caption TEXT, caption_mr TEXT,
    sort_order INTEGER NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (path LIKE organization_id::text || '/%')
);
CREATE INDEX IF NOT EXISTS idx_site_photos_org ON public.site_photos (organization_id);

ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS receipt_prefix TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS public.receipt_counters (
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    fin_year TEXT NOT NULL,
    last_number INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (organization_id, fin_year)
);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES auth.users(id);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
CREATE INDEX IF NOT EXISTS idx_payments_org_date ON public.payments (organization_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_fees_org_due ON public.fees (organization_id, due_date);
CREATE INDEX IF NOT EXISTS idx_inquiries_org_created ON public.inquiries (organization_id, created_at DESC);

DROP TRIGGER IF EXISTS update_org_sites_updated_at ON public.org_sites;
CREATE TRIGGER update_org_sites_updated_at BEFORE UPDATE ON public.org_sites
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================================
-- 2. ACCESS RULES
-- =====================================================================
ALTER TABLE public.course_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_counters ENABLE ROW LEVEL SECURITY;   -- no policy: only the receipt function touches it

REVOKE ALL ON public.course_catalog, public.org_sites, public.site_domains, public.site_photos, public.receipt_counters FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.course_catalog, public.org_sites, public.site_domains, public.site_photos TO authenticated;
GRANT ALL ON public.course_catalog, public.org_sites, public.site_domains, public.site_photos, public.receipt_counters TO service_role;

DROP POLICY IF EXISTS "Logged-in users can view" ON public.course_catalog;
CREATE POLICY "Logged-in users can view" ON public.course_catalog FOR SELECT TO authenticated USING (true);
DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['course_catalog', 'org_sites', 'site_domains'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Platform owner can add" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Platform owner can add" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_super_admin(auth.uid()))', t);
        EXECUTE format('DROP POLICY IF EXISTS "Platform owner can change" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Platform owner can change" ON public.%I FOR UPDATE TO authenticated
            USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()))', t);
    END LOOP;
    FOREACH t IN ARRAY ARRAY['org_sites', 'site_domains', 'site_photos'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Office can view" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Office can view" ON public.%I FOR SELECT TO authenticated
            USING (organization_id = (SELECT public.get_user_organization(auth.uid())) OR (SELECT public.is_super_admin(auth.uid())))', t);
    END LOOP;
    FOREACH t IN ARRAY ARRAY['org_sites', 'site_photos'] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Managers can change" ON public.%I', t);
        EXECUTE format('CREATE POLICY "Managers can change" ON public.%I FOR UPDATE TO authenticated
            USING (public.is_manager(organization_id)) WITH CHECK (public.is_manager(organization_id))', t);
    END LOOP;
END $$;
DROP POLICY IF EXISTS "Managers can add" ON public.site_photos;
CREATE POLICY "Managers can add" ON public.site_photos FOR INSERT TO authenticated WITH CHECK (public.is_manager(organization_id));

-- Website photos: a public place, separate from student photos. Each institute writes only in its own folder.
INSERT INTO storage.buckets (id, name, public) VALUES ('site-photos', 'site-photos', true) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "Managers can upload website photos" ON storage.objects;
CREATE POLICY "Managers can upload website photos" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'site-photos' AND public.is_manager(public.get_user_organization(auth.uid()))
            AND split_part(name, '/', 1) = public.get_user_organization(auth.uid())::text);

-- =====================================================================
-- 3. GUARDS
-- =====================================================================
CREATE OR REPLACE FUNCTION public.slug_problem(_slug TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN _slug IS NULL OR _slug !~ '^[a-z0-9]+(-[a-z0-9]+)?$' THEN 'letters'
        WHEN char_length(_slug) NOT BETWEEN 3 AND 15 THEN 'length'
        WHEN _slug ~ '-app$' OR _slug = ANY (ARRAY['admin','www','api','app','login','mail','ftp','cdn','help','support','status','blog','shop','pay','test','demo','static','assets'])
            THEN 'reserved'
        WHEN _slug ~ '(mscit|ms-cit|mkcl|klic|gov|sarthi|msbte)' THEN 'protected'
    END
$$;

-- The web name, live status and centre-code approval belong to the platform owner.
CREATE OR REPLACE FUNCTION public.guard_site()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF (TG_OP = 'INSERT' OR NEW.slug IS DISTINCT FROM OLD.slug) AND slug_problem(NEW.slug) IS NOT NULL THEN
        RAISE EXCEPTION 'This web name cannot be used.' USING ERRCODE = 'P0001';
    END IF;
    IF auth.uid() IS NULL OR is_super_admin(auth.uid()) THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' OR (NEW.slug, NEW.is_published, NEW.organization_id) IS DISTINCT FROM (OLD.slug, OLD.is_published, OLD.organization_id) THEN
        RAISE EXCEPTION 'Only the platform owner can change the web name or live status.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_site ON public.org_sites;
CREATE TRIGGER guard_site BEFORE INSERT OR UPDATE ON public.org_sites FOR EACH ROW EXECUTE FUNCTION public.guard_site();

CREATE OR REPLACE FUNCTION public.course_needs_code(_catalog UUID, _name TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT coalesce((SELECT needs_center_code FROM course_catalog WHERE id = _catalog), false)
        OR _name ~* '(ms[ -]?cit|klic|mkcl|gcc[ -]?tbc|csms|sarthi)'
$$;

CREATE OR REPLACE FUNCTION public.guard_course()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF auth.uid() IS NULL OR is_super_admin(auth.uid()) THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' THEN
        NEW.center_code_ok := false;
    ELSIF NEW.center_code IS DISTINCT FROM OLD.center_code OR NEW.name IS DISTINCT FROM OLD.name OR NEW.catalog_id IS DISTINCT FROM OLD.catalog_id THEN
        NEW.center_code_ok := false;       -- changed, so it must be checked again
    ELSE
        NEW.center_code_ok := OLD.center_code_ok;
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_course ON public.courses;
CREATE TRIGGER guard_course BEFORE INSERT OR UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.guard_course();
-- Platform owner approves the centre code.
DROP POLICY IF EXISTS "Platform owner can change" ON public.courses;
CREATE POLICY "Platform owner can change" ON public.courses FOR UPDATE TO authenticated
    USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));

-- Receipt: the DATABASE gives the number and checks the amount. The phone cannot choose either.
CREATE OR REPLACE FUNCTION public.guard_payment()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _due NUMERIC; _fy TEXT; _no INTEGER; _prefix TEXT; _d DATE := today_in();
BEGIN
    IF auth.uid() IS NULL THEN RETURN NEW; END IF;   -- old-data import from the SQL editor keeps its own numbers
    SELECT f.amount - coalesce((SELECT sum(p.amount) FROM payments p WHERE p.fee_id = f.id AND p.cancelled_at IS NULL), 0)
      INTO _due FROM fees f WHERE f.id = NEW.fee_id AND f.organization_id = NEW.organization_id FOR UPDATE;
    IF NEW.amount IS NULL OR NEW.amount <= 0 THEN RAISE EXCEPTION 'Enter an amount above zero.' USING ERRCODE = 'P0001'; END IF;
    IF NEW.amount > coalesce(_due, 0) THEN RAISE EXCEPTION 'Only % is due on this fee.', coalesce(_due, 0) USING ERRCODE = 'P0001'; END IF;
    _fy := CASE WHEN extract(month FROM _d) >= 4 THEN to_char(_d, 'YYYY') || '-' || to_char(_d + interval '1 year', 'YY')
                ELSE to_char(_d - interval '1 year', 'YYYY') || '-' || to_char(_d, 'YY') END;
    INSERT INTO receipt_counters AS c (organization_id, fin_year, last_number) VALUES (NEW.organization_id, _fy, 1)
        ON CONFLICT (organization_id, fin_year) DO UPDATE SET last_number = c.last_number + 1 RETURNING last_number INTO _no;
    SELECT receipt_prefix INTO _prefix FROM organizations WHERE id = NEW.organization_id;
    NEW.receipt_number := coalesce(_prefix, '') || _fy || '/' || lpad(_no::text, 5, '0');
    NEW.payment_date := now();
    NEW.created_by := auth.uid();
    NEW.cancelled_at := NULL; NEW.cancelled_by := NULL; NEW.cancel_reason := NULL;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_payment ON public.payments;
CREATE TRIGGER guard_payment BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.guard_payment();

CREATE OR REPLACE FUNCTION public.sync_fee_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    UPDATE fees f SET status = CASE WHEN p.paid >= f.amount THEN 'paid' WHEN p.paid > 0 THEN 'partial' ELSE 'pending' END
    FROM (SELECT coalesce(sum(amount), 0) AS paid FROM payments WHERE fee_id = NEW.fee_id AND cancelled_at IS NULL) p
    WHERE f.id = NEW.fee_id;
    RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS sync_fee_status ON public.payments;
CREATE TRIGGER sync_fee_status AFTER INSERT OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.sync_fee_status();

-- Deleting a fee or fee type used to delete its receipts too. Now refused when money was taken on it.
CREATE OR REPLACE FUNCTION public.guard_fee_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF auth.uid() IS NULL THEN RETURN OLD; END IF;
    IF (TG_TABLE_NAME = 'fees' AND EXISTS (SELECT 1 FROM payments WHERE fee_id = OLD.id))
       OR (TG_TABLE_NAME = 'fee_types' AND EXISTS (SELECT 1 FROM fees WHERE fee_type_id = OLD.id)) THEN
        RAISE EXCEPTION 'This is already in use, so it cannot be deleted. Mark it inactive.' USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS guard_fee_delete ON public.fees;
CREATE TRIGGER guard_fee_delete BEFORE DELETE ON public.fees FOR EACH ROW EXECUTE FUNCTION public.guard_fee_delete();
DROP TRIGGER IF EXISTS guard_fee_delete ON public.fee_types;
CREATE TRIGGER guard_fee_delete BEFORE DELETE ON public.fee_types FOR EACH ROW EXECUTE FUNCTION public.guard_fee_delete();

CREATE OR REPLACE FUNCTION public.cancel_payment(_payment UUID, _reason TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF char_length(btrim(coalesce(_reason, ''))) < 3 THEN RAISE EXCEPTION 'Write the reason.' USING ERRCODE = 'P0001'; END IF;
    UPDATE payments SET cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = btrim(_reason)
     WHERE id = _payment AND cancelled_at IS NULL AND is_manager(organization_id);
    IF NOT FOUND THEN RAISE EXCEPTION 'Only the owner or manager can cancel this receipt.' USING ERRCODE = '42501'; END IF;
END $$;

-- Same function as in 04, now without cancelled receipts.
CREATE OR REPLACE FUNCTION public.family_fees()
RETURNS TABLE (student_id UUID, fee_id UUID, fee_name TEXT, amount NUMERIC, paid NUMERIC, due NUMERIC, due_date DATE)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT f.student_id, f.id, t.name, f.amount, p.paid, greatest(f.amount - p.paid, 0), f.due_date
    FROM fees f
    JOIN fee_types t ON t.id = f.fee_type_id
    CROSS JOIN LATERAL (SELECT coalesce(sum(x.amount), 0) AS paid FROM payments x WHERE x.fee_id = f.id AND x.cancelled_at IS NULL) p
    WHERE f.student_id IN (SELECT my_family_student_ids())
    ORDER BY f.due_date
$$;

-- =====================================================================
-- 4. PUBLIC WEBSITE. A visitor without login can call these two, and request_institute below. Nothing else.
-- =====================================================================

-- _key is a web name or a full host. Gives published content only. Office staff also get their own unpublished site, for preview.
CREATE OR REPLACE FUNCTION public.get_public_site(_key TEXT)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID; _kind TEXT; _s org_sites; _o organizations; _full BOOLEAN; _out JSONB;
BEGIN
    _key := lower(btrim(coalesce(_key, '')));
    SELECT organization_id, kind INTO _org, _kind FROM site_domains WHERE host = _key AND is_active;
    SELECT * INTO _s FROM org_sites WHERE organization_id = _org OR (_org IS NULL AND slug = _key);
    IF _s.organization_id IS NULL THEN RETURN NULL; END IF;
    SELECT * INTO _o FROM organizations WHERE id = _s.organization_id;
    _full := _s.is_published AND _o.is_active AND _o.subscription_status = 'approved';
    IF NOT _full AND auth.uid() IS NOT NULL THEN
        _full := is_office(_s.organization_id) OR is_super_admin(auth.uid());
    END IF;
    IF NOT _full AND NOT (_o.is_active AND _o.subscription_status = 'approved') THEN RETURN NULL; END IF;
    _out := jsonb_build_object('slug', _s.slug, 'kind', coalesce(_kind, 'website'), 'published', _s.is_published,
        'name', _o.name, 'short_name', _s.short_name, 'logo_url', _o.logo_url, 'accent', _s.accent,
        'website_host', (SELECT host FROM site_domains WHERE organization_id = _o.id AND kind = 'website' AND is_active LIMIT 1),
        'app_host', (SELECT host FROM site_domains WHERE organization_id = _o.id AND kind = 'app' AND is_active LIMIT 1));
    IF NOT _full THEN RETURN _out; END IF;
    RETURN _out || jsonb_build_object('template', _s.template,
        'tagline', _s.tagline, 'tagline_mr', _s.tagline_mr, 'about', _s.about, 'about_mr', _s.about_mr,
        'services', _s.services, 'services_mr', _s.services_mr, 'hours', _s.hours, 'hours_mr', _s.hours_mr,
        'phone', coalesce(_s.public_phone, _o.phone), 'whatsapp', _s.whatsapp, 'map_url', _s.map_url,
        'address', jsonb_build_object('street', _o.address_json->>'street', 'city', _o.address_json->>'city', 'taluka', _o.address_json->>'taluka',
            'district', _o.address_json->>'district', 'state', _o.address_json->>'state', 'pincode', _o.address_json->>'pincode'),
        'branches', coalesce((SELECT jsonb_agg(jsonb_build_object('name', b.name, 'phone', b.phone) ORDER BY b.name) FROM branches b
            WHERE b.organization_id = _o.id AND b.is_active AND NOT b.is_main), '[]'),
        'courses', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'name_mr', c.name_mr, 'description', c.description,
                'description_mr', c.description_mr, 'duration', c.duration_text) ORDER BY c.sort_order, c.name) FROM courses c
            WHERE c.organization_id = _o.id AND c.is_active AND c.show_on_website
              AND (c.center_code_ok OR NOT course_needs_code(c.catalog_id, c.name))), '[]'),
        'photos', coalesce((SELECT jsonb_agg(jsonb_build_object('path', p.path, 'caption', p.caption, 'caption_mr', p.caption_mr) ORDER BY p.sort_order, p.created_at)
            FROM site_photos p WHERE p.organization_id = _o.id AND p.is_active), '[]'));
END $$;

-- Enquiry form. Spam checks: hidden box, valid Indian mobile, same number once a day, 60 an hour for one institute.
CREATE OR REPLACE FUNCTION public.submit_enquiry(_slug TEXT, _name TEXT, _mobile TEXT, _village TEXT, _course TEXT, _question TEXT, _trap TEXT DEFAULT NULL)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID; _m TEXT := right(regexp_replace(coalesce(_mobile, ''), '\D', '', 'g'), 10); _parts TEXT[];
BEGIN
    IF coalesce(_trap, '') <> '' THEN RETURN 'ok'; END IF;
    IF _m !~ '^[6-9][0-9]{9}$' THEN RETURN 'mobile'; END IF;
    IF char_length(btrim(coalesce(_name, ''))) NOT BETWEEN 2 AND 80 THEN RETURN 'name'; END IF;
    SELECT s.organization_id INTO _org FROM org_sites s JOIN organizations o ON o.id = s.organization_id
     WHERE s.slug = lower(_slug) AND s.is_published AND o.is_active AND o.subscription_status = 'approved';
    IF _org IS NULL THEN RETURN 'closed'; END IF;
    PERFORM pg_advisory_xact_lock(hashtext(_org::text));
    IF EXISTS (SELECT 1 FROM inquiries WHERE organization_id = _org AND source = 'website' AND contact_info->>'mobile' = _m
               AND created_at > now() - interval '1 day') THEN RETURN 'ok'; END IF;
    IF (SELECT count(*) FROM inquiries WHERE organization_id = _org AND source = 'website' AND created_at > now() - interval '1 hour') >= 60 THEN RETURN 'busy'; END IF;
    _parts := regexp_split_to_array(btrim(_name), '\s+');
    INSERT INTO inquiries (organization_id, inquiry_number, personal_info, contact_info, source, interested_in, notes, status, inquiry_date)
    VALUES (_org, '', jsonb_build_object('first_name', _parts[1], 'last_name', coalesce(array_to_string(_parts[2:], ' '), '')),
        jsonb_build_object('mobile', _m, 'address', jsonb_build_object('city', left(btrim(coalesce(_village, '')), 80))),
        'website', nullif(left(btrim(coalesce(_course, '')), 120), ''), nullif(left(btrim(coalesce(_question, '')), 500), ''), 'new', today_in());
    RETURN 'ok';
END $$;

-- =====================================================================
-- 5. NEW INSTITUTE. One call makes everything. No separate build.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.check_slug(_slug TEXT)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT coalesce(slug_problem(_slug), CASE WHEN EXISTS (SELECT 1 FROM org_sites WHERE slug = _slug) THEN 'taken' END, 'ok')
$$;

-- With organization_id it adds the website to an institute that already exists (AP-TECH). Without it, a new institute is made.
CREATE OR REPLACE FUNCTION public.create_institute(_d JSONB)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID := nullif(_d->>'organization_id', '')::uuid; _c JSONB;
BEGIN
    IF NOT is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Only the platform owner can add an institute.' USING ERRCODE = '42501'; END IF;
    IF check_slug(_d->>'slug') <> 'ok' THEN RAISE EXCEPTION 'This web name cannot be used.' USING ERRCODE = 'P0001'; END IF;
    IF _org IS NULL THEN
        INSERT INTO organizations (name, owner_name, email, phone, address_json, logo_url, business_type, subscription_status, max_students)
        VALUES (btrim(_d->>'name'), btrim(_d->>'owner_name'), lower(btrim(_d->>'email')), btrim(_d->>'phone'), coalesce(_d->'address', '{}'),
                nullif(_d->>'logo_url', ''), 'coaching', 'pending', coalesce((_d->>'max_students')::int, 50))
        RETURNING id INTO _org;
    END IF;
    INSERT INTO org_sites (organization_id, slug, short_name, template, accent, tagline, tagline_mr, about, about_mr, services, services_mr,
                           hours, hours_mr, public_phone, whatsapp, map_url)
    VALUES (_org, _d->>'slug', btrim(_d->>'short_name'), coalesce(nullif(_d->>'template', ''), 'keys'), coalesce(nullif(_d->>'accent', ''), '#5430D6'),
            nullif(_d->>'tagline', ''), nullif(_d->>'tagline_mr', ''), nullif(_d->>'about', ''), nullif(_d->>'about_mr', ''),
            nullif(_d->>'services', ''), nullif(_d->>'services_mr', ''), nullif(_d->>'hours', ''), nullif(_d->>'hours_mr', ''),
            nullif(_d->>'public_phone', ''), nullif(_d->>'whatsapp', ''), nullif(_d->>'map_url', ''));
    IF NOT EXISTS (SELECT 1 FROM branches WHERE organization_id = _org) THEN
        INSERT INTO branches (organization_id, name, is_main) VALUES (_org, coalesce(nullif(_d->'address'->>'city', ''), 'Main'), true);
    END IF;
    FOR _c IN SELECT * FROM jsonb_array_elements(coalesce(_d->'courses', '[]')) LOOP
        INSERT INTO courses (organization_id, catalog_id, name, name_mr, description, description_mr, duration_text, fee_amount, sort_order,
                             center_code, center_code_ok, show_on_website)
        SELECT _org, k.id, k.name, k.name_mr, k.description, k.description_mr, k.duration_text, coalesce((_c->>'fee')::numeric, 0), k.sort_order,
               nullif(btrim(_c->>'center_code'), ''), coalesce((_c->>'center_code_ok')::boolean, false), true
        FROM course_catalog k WHERE k.id = (_c->>'catalog_id')::uuid AND k.is_active
        ON CONFLICT DO NOTHING;
    END LOOP;
    RETURN _org;
END $$;

CREATE OR REPLACE FUNCTION public.set_institute_live(_org UUID, _live BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Only the platform owner can do this.' USING ERRCODE = '42501'; END IF;
    UPDATE org_sites SET is_published = _live WHERE organization_id = _org;
    IF NOT FOUND THEN RAISE EXCEPTION 'First give this institute a web name.' USING ERRCODE = 'P0001'; END IF;
    IF _live THEN
        UPDATE organizations SET subscription_status = 'approved', is_active = true, approved_at = coalesce(approved_at, now()),
               approved_by = coalesce(approved_by, auth.uid()) WHERE id = _org;
    END IF;
END $$;

-- =====================================================================
-- 6. SCREENS. These run with the user's own rights, so every access rule above still applies.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.person_name(_p JSONB) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT btrim(regexp_replace(concat_ws(' ', _p->>'first_name', _p->>'middle_name', _p->>'last_name'), '\s+', ' ', 'g'))
$$;

-- Who am I, which institute, what can I do. One call when the app opens.
CREATE OR REPLACE FUNCTION public.my_context()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT jsonb_build_object('name', p.full_name, 'org_id', r.organization_id, 'role', r.role, 'org_name', o.name, 'logo_url', o.logo_url,
        'status', o.subscription_status, 'receipt_prefix', o.receipt_prefix, 'phone', o.phone, 'slug', s.slug, 'accent', s.accent, 'short_name', s.short_name,
        'is_super_admin', is_super_admin(auth.uid()))
    FROM (SELECT auth.uid() AS uid) me
    LEFT JOIN profiles p ON p.id = me.uid
    LEFT JOIN LATERAL (SELECT organization_id, role FROM user_roles WHERE user_id = me.uid AND organization_id IS NOT NULL
        ORDER BY (organization_id = p.organization_id) DESC,
                 array_position(ARRAY['org_admin','manager','staff','teacher','parent','student','user'], role::text) LIMIT 1) r ON true
    LEFT JOIN organizations o ON o.id = r.organization_id
    LEFT JOIN org_sites s ON s.organization_id = r.organization_id
$$;

CREATE OR REPLACE FUNCTION public.home_summary()
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    WITH d AS (SELECT today_in() AS day, (today_in()::timestamp AT TIME ZONE 'Asia/Kolkata') AS t0, get_user_organization(auth.uid()) AS org),
    last3 AS (   -- last three marked days, all absent
        SELECT student_id FROM (SELECT a.student_id, a.status, row_number() OVER (PARTITION BY a.student_id ORDER BY a.date DESC, a.id) AS n
                                FROM attendance a, d WHERE a.date > d.day - 21 AND a.organization_id = d.org) x
        WHERE n <= 3 GROUP BY student_id HAVING count(*) = 3 AND bool_and(status = 'absent')),
    dues AS (
        SELECT f.student_id, sum(f.amount - coalesce(p.paid, 0)) AS due, min(f.due_date) AS since
        FROM d JOIN fees f ON f.organization_id = d.org AND f.status <> 'paid' AND f.due_date < d.day
        LEFT JOIN LATERAL (SELECT sum(amount) AS paid FROM payments WHERE fee_id = f.id AND cancelled_at IS NULL) p ON true
        GROUP BY f.student_id)
    SELECT jsonb_build_object(
        'batches', coalesce((SELECT jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'course', c.name, 'room', b.room, 'start', to_char(b.start_time, 'HH24:MI'),
                'count', (SELECT count(*) FROM enrollments e WHERE e.batch_id = b.id AND e.status = 'active'),
                'marked', EXISTS (SELECT 1 FROM attendance a WHERE a.batch_id = b.id AND a.date = d.day)) ORDER BY b.start_time NULLS LAST, b.name)
            FROM batches b JOIN courses c ON c.id = b.course_id, d
            WHERE b.is_active AND (d.org IS NULL OR b.organization_id = d.org)
              AND (b.start_date IS NULL OR b.start_date <= d.day) AND (b.end_date IS NULL OR b.end_date >= d.day)
              AND (b.days_of_week = '{}' OR extract(dow FROM d.day)::smallint = ANY (b.days_of_week))), '[]'),
        'collected_today', (SELECT coalesce(sum(amount), 0) FROM payments p, d WHERE p.organization_id = d.org AND p.payment_date >= d.t0 AND p.cancelled_at IS NULL),
        'new_enquiries', (SELECT count(*) FROM inquiries i, d WHERE i.organization_id = d.org AND i.is_active AND i.status = 'new'),
        'follow_ups', (SELECT count(*) FROM inquiries i, d WHERE i.organization_id = d.org AND i.is_active AND i.next_follow_up_date <= d.day AND i.status NOT IN ('admitted', 'not_interested', 'lost')),
        'overdue', (SELECT coalesce(sum(due), 0) FROM dues),
        'students', (SELECT count(*) FROM students s, d WHERE s.organization_id = d.org AND s.is_active),
        'tips', coalesce((SELECT jsonb_agg(t ORDER BY t->>'rank', t->>'sort' DESC) FROM (
            (SELECT jsonb_build_object('kind', 'absent', 'rank', '1', 'sort', lpad(coalesce(u.due, 0)::bigint::text, 10, '0'), 'id', s.id, 'name', person_name(s.personal_info),
                    'mobile', s.contact_info->>'mobile', 'due', coalesce(u.due, 0)) AS t
             FROM last3 l JOIN students s ON s.id = l.student_id AND s.is_active LEFT JOIN dues u ON u.student_id = s.id ORDER BY u.due DESC NULLS LAST LIMIT 5)
            UNION ALL
            (SELECT jsonb_build_object('kind', 'enquiry', 'rank', '2', 'sort', lpad((d.day - i.inquiry_date)::text, 5, '0'), 'id', i.id, 'name', person_name(i.personal_info),
                    'mobile', i.contact_info->>'mobile', 'course', i.interested_in, 'days', d.day - i.inquiry_date)
             FROM inquiries i, d WHERE i.organization_id = d.org AND i.is_active AND i.status = 'new' AND i.inquiry_date < d.day ORDER BY i.inquiry_date DESC LIMIT 5)
            UNION ALL
            (SELECT jsonb_build_object('kind', 'due', 'rank', '3', 'sort', lpad(u.due::bigint::text, 10, '0'), 'id', s.id, 'name', person_name(s.personal_info),
                    'mobile', s.contact_info->>'mobile', 'due', u.due, 'since', u.since)
             FROM dues u JOIN students s ON s.id = u.student_id AND s.is_active WHERE u.student_id NOT IN (SELECT student_id FROM last3) ORDER BY u.due DESC LIMIT 5)
        ) q), '[]'))
    FROM d
$$;

CREATE OR REPLACE FUNCTION public.batch_sheet(_batch UUID, _date DATE)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT jsonb_build_object('id', b.id, 'name', b.name, 'course', c.name, 'room', b.room, 'start', to_char(b.start_time, 'HH24:MI'),
        'marked', EXISTS (SELECT 1 FROM attendance a WHERE a.batch_id = b.id AND a.date = _date),
        'students', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'name', person_name(s.personal_info), 'mobile', s.contact_info->>'mobile', 'status', a.status)
                ORDER BY person_name(s.personal_info))
            FROM enrollments e JOIN students s ON s.id = e.student_id AND s.is_active
            LEFT JOIN attendance a ON a.student_id = s.id AND a.batch_id = b.id AND a.date = _date
            WHERE e.batch_id = b.id AND e.status = 'active' AND e.joined_on <= _date), '[]'))
    FROM batches b JOIN courses c ON c.id = b.course_id WHERE b.id = _batch
$$;

-- Saves the whole batch in one call. Sending it twice (weak internet) changes nothing.
CREATE OR REPLACE FUNCTION public.save_attendance(_batch UUID, _date DATE, _rows JSONB)
RETURNS INTEGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _org UUID; _n INTEGER;
BEGIN
    IF _date > today_in() THEN RAISE EXCEPTION 'Attendance cannot be marked for a future day.' USING ERRCODE = 'P0001'; END IF;
    SELECT organization_id INTO _org FROM batches WHERE id = _batch;
    IF _org IS NULL THEN RAISE EXCEPTION 'You cannot mark this batch.' USING ERRCODE = '42501'; END IF;
    INSERT INTO attendance AS a (organization_id, student_id, batch_id, date, status, marked_by)
    SELECT _org, e.student_id, _batch, _date, r->>'status', auth.uid()
    FROM jsonb_array_elements(_rows) r
    JOIN enrollments e ON e.student_id = (r->>'id')::uuid AND e.batch_id = _batch AND e.status = 'active'
    WHERE r->>'status' IN ('present', 'absent', 'late', 'leave')
    ON CONFLICT (student_id, date, batch_id) DO UPDATE SET status = excluded.status, marked_by = excluded.marked_by
        WHERE a.status IS DISTINCT FROM excluded.status;
    GET DIAGNOSTICS _n = ROW_COUNT;
    RETURN _n;
END $$;

CREATE OR REPLACE FUNCTION public.search_students(_q TEXT DEFAULT '', _active BOOLEAN DEFAULT true, _batch UUID DEFAULT NULL, _limit INTEGER DEFAULT 30, _offset INTEGER DEFAULT 0)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    WITH m AS (
        SELECT s.id, s.personal_info, s.contact_info, s.photo_url, s.is_active, s.enrollment_date, s.created_at, count(*) OVER () AS total
        FROM students s
        WHERE s.is_active = _active
          AND (btrim(_q) = '' OR person_name(s.personal_info) ILIKE '%' || replace(replace(btrim(_q), '%', ''), '_', '') || '%' OR s.contact_info->>'mobile' LIKE '%' || replace(btrim(_q), '%', '') || '%')
          AND (_batch IS NULL OR EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = s.id AND e.batch_id = _batch AND e.status = 'active'))
        ORDER BY s.enrollment_date DESC, s.id LIMIT least(_limit, 100) OFFSET _offset)
    SELECT jsonb_build_object('total', coalesce(max(m.total), 0), 'rows', coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', person_name(m.personal_info),
        'mobile', m.contact_info->>'mobile', 'photo_url', m.photo_url,
        'batches', (SELECT string_agg(b.name, ', ') FROM enrollments e JOIN batches b ON b.id = e.batch_id WHERE e.student_id = m.id AND e.status = 'active'),
        'due', (SELECT coalesce(sum(f.amount - coalesce(p.paid, 0)), 0) FROM fees f
                LEFT JOIN LATERAL (SELECT sum(amount) AS paid FROM payments WHERE fee_id = f.id AND cancelled_at IS NULL) p ON true
                WHERE f.student_id = m.id AND f.status <> 'paid')) ORDER BY m.enrollment_date DESC, m.id), '[]')) FROM m
$$;

CREATE OR REPLACE FUNCTION public.fee_list(_q TEXT DEFAULT '', _show TEXT DEFAULT 'due', _limit INTEGER DEFAULT 30, _offset INTEGER DEFAULT 0, _student UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    WITH m AS (
        SELECT f.id, f.student_id, f.amount, f.due_date, t.name AS fee, person_name(s.personal_info) AS name, s.contact_info->>'mobile' AS mobile,
               coalesce((SELECT sum(amount) FROM payments p WHERE p.fee_id = f.id AND p.cancelled_at IS NULL), 0) AS paid, count(*) OVER () AS total
        FROM fees f JOIN students s ON s.id = f.student_id JOIN fee_types t ON t.id = f.fee_type_id
        WHERE (_student IS NULL OR f.student_id = _student)
          AND (_show = 'all' OR (_show = 'paid' AND f.status = 'paid') OR (_show = 'due' AND f.status <> 'paid') OR (_show = 'overdue' AND f.status <> 'paid' AND f.due_date < today_in()))
          AND (btrim(_q) = '' OR person_name(s.personal_info) ILIKE '%' || replace(replace(btrim(_q), '%', ''), '_', '') || '%' OR s.contact_info->>'mobile' LIKE '%' || replace(btrim(_q), '%', '') || '%')
        ORDER BY f.due_date, f.id LIMIT least(_limit, 100) OFFSET _offset)
    SELECT jsonb_build_object('total', coalesce(max(m.total), 0), 'rows', coalesce(jsonb_agg(to_jsonb(m) - 'total' ORDER BY m.due_date, m.id), '[]')) FROM m
$$;

CREATE OR REPLACE FUNCTION public.receipt_list(_from DATE, _to DATE, _student UUID DEFAULT NULL, _offset INTEGER DEFAULT 0)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    SELECT coalesce(jsonb_agg(r ORDER BY at DESC, id), '[]') FROM (
        SELECT p.payment_date AS at, p.id, jsonb_build_object('id', p.id, 'no', p.receipt_number, 'at', p.payment_date, 'amount', p.amount, 'method', p.payment_method, 'ref', p.reference_number,
            'name', person_name(s.personal_info), 'mobile', s.contact_info->>'mobile', 'fee', t.name, 'cancelled', p.cancelled_at IS NOT NULL, 'reason', p.cancel_reason) AS r
        FROM payments p JOIN students s ON s.id = p.student_id JOIN fees f ON f.id = p.fee_id JOIN fee_types t ON t.id = f.fee_type_id
        WHERE p.payment_date >= (_from::timestamp AT TIME ZONE 'Asia/Kolkata') AND p.payment_date < ((_to + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')
          AND (_student IS NULL OR p.student_id = _student)
        ORDER BY p.payment_date DESC, p.id LIMIT 1000 OFFSET _offset) x
$$;

-- Admission in one step: student, guardian with consent, batch, fee, first receipt, and the enquiry closed.
-- If any part fails, nothing is saved.
CREATE OR REPLACE FUNCTION public.admit_student(_d JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID := get_user_organization(auth.uid()); _student UUID; _guardian UUID; _batch batches; _enq UUID := nullif(_d->>'enquiry_id', '')::uuid;
    _mobile TEXT := right(regexp_replace(coalesce(_d->>'mobile', ''), '\D', '', 'g'), 10);
    _gmobile TEXT := right(regexp_replace(coalesce(_d->>'guardian_mobile', ''), '\D', '', 'g'), 10);
    _total NUMERIC := coalesce((_d->>'fee_total')::numeric, 0); _now NUMERIC := coalesce((_d->>'pay_now')::numeric, 0);
    _n INTEGER := greatest(least(coalesce((_d->>'instalments')::int, 1), 12), 1);
    _type UUID; _fee UUID; _rest NUMERIC; _part NUMERIC; _i INTEGER; _receipt payments; _status TEXT := 'active'; _course TEXT; _dob DATE := nullif(_d->>'dob', '')::date;
BEGIN
    IF _org IS NULL THEN RAISE EXCEPTION 'Only office staff can admit a student.' USING ERRCODE = '42501'; END IF;
    IF btrim(coalesce(_d->>'first_name', '')) = '' THEN RAISE EXCEPTION 'Write the student name.' USING ERRCODE = 'P0001'; END IF;
    IF _mobile !~ '^[6-9][0-9]{9}$' THEN RAISE EXCEPTION 'Write a correct 10-digit mobile number.' USING ERRCODE = 'P0001'; END IF;
    IF (_dob IS NULL OR _dob > today_in() - interval '18 years')
       AND (NOT coalesce((_d->>'consent')::boolean, false) OR _gmobile !~ '^[6-9][0-9]{9}$' OR btrim(coalesce(_d->>'guardian_name', '')) = '') THEN
        RAISE EXCEPTION 'Student is below 18 or the birth date is empty. Guardian name, mobile and consent are needed.' USING ERRCODE = 'P0001';
    END IF;
    IF _now > _total THEN RAISE EXCEPTION 'Payment is more than the total fee.' USING ERRCODE = 'P0001'; END IF;
    IF NOT coalesce((_d->>'force')::boolean, false) AND EXISTS (SELECT 1 FROM students WHERE organization_id = _org AND is_active
        AND contact_info->>'mobile' = _mobile AND lower(personal_info->>'first_name') = lower(btrim(_d->>'first_name'))) THEN
        RETURN jsonb_build_object('duplicate', true);
    END IF;
    IF _enq IS NOT NULL AND EXISTS (SELECT 1 FROM inquiries WHERE id = _enq AND (organization_id <> _org OR student_id IS NOT NULL)) THEN
        RAISE EXCEPTION 'This enquiry is already admitted.' USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO students (organization_id, branch_id, personal_info, contact_info, family_info, inquiry_id, photo_url, created_by, enrollment_date, admission_type)
    VALUES (_org, (SELECT id FROM branches WHERE organization_id = _org AND is_main AND is_active LIMIT 1),
        jsonb_strip_nulls(jsonb_build_object('first_name', btrim(_d->>'first_name'), 'middle_name', nullif(btrim(_d->>'middle_name'), ''), 'last_name', btrim(coalesce(_d->>'last_name', '')),
            'gender', nullif(_d->>'gender', ''), 'dob', _dob)),
        jsonb_build_object('mobile', _mobile, 'address', jsonb_build_object('city', btrim(coalesce(_d->>'village', '')))),
        jsonb_build_object('father_name', btrim(coalesce(_d->>'guardian_name', ''))), _enq, nullif(_d->>'photo_url', ''), auth.uid(), today_in(),
        CASE WHEN _enq IS NULL THEN 'direct' ELSE 'inquiry_conversion' END)
    RETURNING id INTO _student;

    IF btrim(coalesce(_d->>'guardian_name', '')) <> '' AND _gmobile ~ '^[6-9][0-9]{9}$' THEN
        -- Same mobile and same name = the same parent with a second child.
        SELECT id INTO _guardian FROM guardians WHERE organization_id = _org AND mobile = _gmobile AND lower(full_name) = lower(btrim(_d->>'guardian_name')) AND is_active LIMIT 1;
        IF _guardian IS NULL THEN
            INSERT INTO guardians (organization_id, full_name, mobile, created_by) VALUES (_org, btrim(_d->>'guardian_name'), _gmobile, auth.uid()) RETURNING id INTO _guardian;
        END IF;
        INSERT INTO guardian_students (organization_id, guardian_id, student_id, relation, is_primary, consent_given_at, consent_taken_by)
        VALUES (_org, _guardian, _student, coalesce(nullif(_d->>'relation', ''), 'parent'), true,
                CASE WHEN (_d->>'consent')::boolean THEN now() END, CASE WHEN (_d->>'consent')::boolean THEN auth.uid() END);
    END IF;

    IF nullif(_d->>'batch_id', '') IS NOT NULL THEN
        SELECT * INTO _batch FROM batches WHERE id = (_d->>'batch_id')::uuid AND organization_id = _org AND is_active FOR UPDATE;
        IF _batch.id IS NULL THEN RAISE EXCEPTION 'Choose a batch of this institute.' USING ERRCODE = 'P0001'; END IF;
        IF _batch.capacity IS NOT NULL AND (SELECT count(*) FROM enrollments WHERE batch_id = _batch.id AND status = 'active') >= _batch.capacity THEN _status := 'waiting'; END IF;
        INSERT INTO enrollments (organization_id, student_id, batch_id, status, joined_on, created_by) VALUES (_org, _student, _batch.id, _status, today_in(), auth.uid());
        SELECT name INTO _course FROM courses WHERE id = _batch.course_id;
    END IF;

    IF _total > 0 THEN
        _course := coalesce(_course, 'Course') || ' fee';
        SELECT id INTO _type FROM fee_types WHERE organization_id = _org AND name = _course AND is_active LIMIT 1;
        IF _type IS NULL THEN
            INSERT INTO fee_types (organization_id, name, default_amount, created_by) VALUES (_org, _course, _total, auth.uid()) RETURNING id INTO _type;
        END IF;
        IF _now > 0 THEN
            INSERT INTO fees (organization_id, student_id, fee_type_id, amount, due_date, created_by) VALUES (_org, _student, _type, _now, today_in(), auth.uid()) RETURNING id INTO _fee;
            INSERT INTO payments (organization_id, fee_id, student_id, amount, payment_method, reference_number, receipt_number)
            VALUES (_org, _fee, _student, _now, coalesce(nullif(_d->>'method', ''), 'cash'), nullif(_d->>'reference', ''), '') RETURNING * INTO _receipt;
        END IF;
        _rest := _total - _now;
        FOR _i IN 1.._n LOOP
            EXIT WHEN _rest <= 0;
            _part := CASE WHEN _i = _n THEN _rest ELSE ceil(_rest / (_n - _i + 1)) END;
            INSERT INTO fees (organization_id, student_id, fee_type_id, amount, due_date, created_by)
            VALUES (_org, _student, _type, _part, (today_in() + make_interval(months => _i))::date, auth.uid());
            _rest := _rest - _part;
        END LOOP;
    END IF;

    IF _enq IS NOT NULL THEN
        UPDATE inquiries SET status = 'admitted', admission_date = today_in(), student_id = _student WHERE id = _enq AND organization_id = _org;
    END IF;
    RETURN jsonb_build_object('student_id', _student, 'waiting', _status = 'waiting', 'receipt_id', _receipt.id, 'receipt_no', _receipt.receipt_number);
END $$;

CREATE OR REPLACE FUNCTION public.report_summary(_from DATE, _to DATE)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
    WITH d AS (SELECT get_user_organization(auth.uid()) AS org, (_from::timestamp AT TIME ZONE 'Asia/Kolkata') AS a, ((_to + 1)::timestamp AT TIME ZONE 'Asia/Kolkata') AS z)
    SELECT jsonb_build_object(
        'admissions', (SELECT count(*) FROM students s, d WHERE s.organization_id = d.org AND s.enrollment_date BETWEEN _from AND _to),
        'enquiries', (SELECT count(*) FROM inquiries i, d WHERE i.organization_id = d.org AND i.inquiry_date BETWEEN _from AND _to),
        'converted', (SELECT count(*) FROM inquiries i, d WHERE i.organization_id = d.org AND i.inquiry_date BETWEEN _from AND _to AND i.status = 'admitted'),
        'collected', (SELECT coalesce(sum(amount), 0) FROM payments p, d WHERE p.organization_id = d.org AND p.payment_date >= d.a AND p.payment_date < d.z AND p.cancelled_at IS NULL),
        'by_method', coalesce((SELECT jsonb_object_agg(m, t) FROM (SELECT payment_method AS m, sum(amount) AS t FROM payments p, d
            WHERE p.organization_id = d.org AND p.payment_date >= d.a AND p.payment_date < d.z AND p.cancelled_at IS NULL GROUP BY 1) x), '{}'),
        'due_total', (SELECT coalesce(sum(f.amount - coalesce(p.paid, 0)), 0) FROM d JOIN fees f ON f.organization_id = d.org AND f.status <> 'paid'
            LEFT JOIN LATERAL (SELECT sum(amount) AS paid FROM payments WHERE fee_id = f.id AND cancelled_at IS NULL) p ON true),
        'marked', (SELECT count(*) FROM attendance a, d WHERE a.organization_id = d.org AND a.date BETWEEN _from AND _to AND a.status IN ('present', 'absent', 'late')),
        'present', (SELECT count(*) FROM attendance a, d WHERE a.organization_id = d.org AND a.date BETWEEN _from AND _to AND a.status IN ('present', 'late')),
        'sources', coalesce((SELECT jsonb_agg(jsonb_build_object('source', s, 'enquiries', n, 'admitted', k) ORDER BY n DESC) FROM (SELECT coalesce(source, 'other') AS s, count(*) AS n,
            count(*) FILTER (WHERE status = 'admitted') AS k FROM inquiries i, d WHERE i.organization_id = d.org AND i.inquiry_date BETWEEN _from AND _to GROUP BY 1) x), '[]'))
    FROM d
$$;

-- Team names for the owner and manager (choosing a teacher for a batch). Email only for the owner.
CREATE OR REPLACE FUNCTION public.team_list()
RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT coalesce(jsonb_agg(jsonb_build_object('id', r.user_id, 'name', p.full_name, 'role', r.role, 'phone', p.phone,
        'email', CASE WHEN has_role(auth.uid(), 'org_admin', r.organization_id) THEN u.email END) ORDER BY array_position(ARRAY['org_admin','manager','staff','teacher'], r.role::text), p.full_name), '[]')
    FROM user_roles r JOIN auth.users u ON u.id = r.user_id LEFT JOIN profiles p ON p.id = r.user_id
    WHERE r.organization_id = get_user_organization(auth.uid()) AND is_manager(r.organization_id) AND r.role::text IN ('org_admin', 'manager', 'staff', 'teacher')
$$;

-- A new institute asks to join. The platform owner reads it and adds the institute. Nothing opens by itself.
CREATE TABLE IF NOT EXISTS public.institute_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL, owner_name TEXT NOT NULL, mobile TEXT NOT NULL, email TEXT, village TEXT, note TEXT,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'added', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.institute_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.institute_requests FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.institute_requests TO authenticated;
GRANT ALL ON public.institute_requests TO service_role;
DROP POLICY IF EXISTS "Platform owner can view" ON public.institute_requests;
CREATE POLICY "Platform owner can view" ON public.institute_requests FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS "Platform owner can change" ON public.institute_requests;
CREATE POLICY "Platform owner can change" ON public.institute_requests FOR UPDATE TO authenticated USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE OR REPLACE FUNCTION public.request_institute(_name TEXT, _owner TEXT, _mobile TEXT, _email TEXT, _village TEXT, _note TEXT, _trap TEXT DEFAULT NULL)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _m TEXT := right(regexp_replace(coalesce(_mobile, ''), '\D', '', 'g'), 10);
BEGIN
    IF coalesce(_trap, '') <> '' THEN RETURN 'ok'; END IF;
    IF _m !~ '^[6-9][0-9]{9}$' THEN RETURN 'mobile'; END IF;
    IF char_length(btrim(coalesce(_name, ''))) NOT BETWEEN 2 AND 100 OR char_length(btrim(coalesce(_owner, ''))) NOT BETWEEN 2 AND 80 THEN RETURN 'name'; END IF;
    PERFORM pg_advisory_xact_lock(hashtext('institute_requests'));
    IF EXISTS (SELECT 1 FROM institute_requests WHERE mobile = _m AND created_at > now() - interval '1 day') THEN RETURN 'ok'; END IF;
    IF (SELECT count(*) FROM institute_requests WHERE created_at > now() - interval '1 hour') >= 30 THEN RETURN 'busy'; END IF;
    INSERT INTO institute_requests (name, owner_name, mobile, email, village, note)
    VALUES (btrim(_name), btrim(_owner), _m, nullif(left(btrim(coalesce(_email, '')), 120), ''), nullif(left(btrim(coalesce(_village, '')), 80), ''), nullif(left(btrim(coalesce(_note, '')), 500), ''));
    RETURN 'ok';
END $$;

-- AI use per institute per day, so that one institute cannot spend everyone's AI budget.
CREATE TABLE IF NOT EXISTS public.ai_usage (
    organization_id UUID NOT NULL REFERENCES public.organizations(id),
    day DATE NOT NULL,
    calls INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (organization_id, day)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage FROM anon, authenticated;
GRANT SELECT ON public.ai_usage TO authenticated;
GRANT ALL ON public.ai_usage TO service_role;
DROP POLICY IF EXISTS "Office can view" ON public.ai_usage;
CREATE POLICY "Office can view" ON public.ai_usage FOR SELECT TO authenticated
    USING (organization_id = (SELECT public.get_user_organization(auth.uid())) OR (SELECT public.is_super_admin(auth.uid())));
CREATE OR REPLACE FUNCTION public.take_ai_turn()
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID := get_user_organization(auth.uid()); _n INTEGER;
BEGIN
    IF _org IS NULL THEN RETURN false; END IF;
    INSERT INTO ai_usage AS a (organization_id, day, calls) VALUES (_org, today_in(), 1)
        ON CONFLICT (organization_id, day) DO UPDATE SET calls = a.calls + 1 RETURNING calls INTO _n;
    RETURN _n <= 200;
END $$;

-- =====================================================================
-- 7. FUNCTION PERMISSIONS
-- =====================================================================
DO $$
DECLARE f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['cancel_payment(uuid,text)', 'check_slug(text)', 'create_institute(jsonb)', 'set_institute_live(uuid,boolean)', 'my_context()', 'home_summary()',
        'batch_sheet(uuid,date)', 'save_attendance(uuid,date,jsonb)', 'search_students(text,boolean,uuid,integer,integer)', 'fee_list(text,text,integer,integer,uuid)',
        'receipt_list(date,date,uuid,integer)', 'admit_student(jsonb)', 'report_summary(date,date)', 'take_ai_turn()', 'course_needs_code(uuid,text)', 'family_fees()', 'team_list()'] LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
    END LOOP;
    GRANT EXECUTE ON FUNCTION public.get_public_site(text), public.submit_enquiry(text,text,text,text,text,text,text),
        public.request_institute(text,text,text,text,text,text,text) TO anon, authenticated, service_role;
END $$;

COMMIT;

-- #####################################################################
-- 09_exams.sql
-- #####################################################################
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

-- #####################################################################
-- 11_admin_portal.sql
-- #####################################################################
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

-- #####################################################################
-- 13_website_templates.sql
-- #####################################################################
-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- Five website designs, facilities, questions and answers, and an institute's own courses at the start.
-- Run after 06 and 11 (or after SETUP_1). Deletes nothing. Safe to run twice.
-- If 06, 11 or SETUP_1 is ever run again, run this file again after it.
BEGIN;

ALTER TABLE public.org_sites DROP CONSTRAINT IF EXISTS org_sites_template_check;
ALTER TABLE public.org_sites ADD CONSTRAINT org_sites_template_check CHECK (template IN ('keys', 'desk', 'book', 'campus', 'poster', 'plain'));
UPDATE public.org_sites SET template = 'campus' WHERE template = 'plain';   -- the old simple design is now "campus"

ALTER TABLE public.org_sites ADD COLUMN IF NOT EXISTS highlights JSONB NOT NULL DEFAULT '[]';   -- facilities: [{"en","mr"}]
ALTER TABLE public.org_sites ADD COLUMN IF NOT EXISTS faqs JSONB NOT NULL DEFAULT '[]';         -- [{"q","a","q_mr","a_mr"}]
ALTER TABLE public.org_sites DROP CONSTRAINT IF EXISTS org_sites_lists_check;
ALTER TABLE public.org_sites ADD CONSTRAINT org_sites_lists_check CHECK (
    jsonb_typeof(highlights) = 'array' AND jsonb_typeof(faqs) = 'array' AND pg_column_size(highlights) < 8000 AND pg_column_size(faqs) < 20000);

CREATE OR REPLACE FUNCTION public.slug_problem(_slug TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE
        WHEN _slug IS NULL OR _slug !~ '^[a-z0-9]+(-[a-z0-9]+)?$' THEN 'letters'
        WHEN char_length(_slug) NOT BETWEEN 3 AND 15 THEN 'length'
        WHEN _slug ~ '-app$' OR _slug = ANY (ARRAY['admin','www','api','app','login','mail','ftp','cdn','help','support','status','blog','shop','pay','test','demo','static','assets','portal','partner','preview'])
            THEN 'reserved'
        WHEN _slug ~ '(mscit|ms-cit|mkcl|klic|gov|sarthi|msbte)' THEN 'protected'
    END
$$;

CREATE OR REPLACE FUNCTION public.get_public_site(_key TEXT)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID; _kind TEXT; _s org_sites; _o organizations; _full BOOLEAN; _out JSONB;
BEGIN
    _key := lower(btrim(coalesce(_key, '')));
    SELECT organization_id, kind INTO _org, _kind FROM site_domains WHERE host = _key AND is_active;
    SELECT * INTO _s FROM org_sites WHERE organization_id = _org OR (_org IS NULL AND slug = _key);
    IF _s.organization_id IS NULL THEN RETURN NULL; END IF;
    SELECT * INTO _o FROM organizations WHERE id = _s.organization_id;
    _full := _s.is_published AND _o.is_active AND _o.subscription_status = 'approved';
    IF NOT _full AND auth.uid() IS NOT NULL THEN
        _full := is_office(_s.organization_id) OR is_super_admin(auth.uid());
    END IF;
    IF NOT _full AND NOT (_o.is_active AND _o.subscription_status = 'approved') THEN RETURN NULL; END IF;
    _out := jsonb_build_object('slug', _s.slug, 'kind', coalesce(_kind, 'website'), 'published', _s.is_published,
        'name', _o.name, 'short_name', _s.short_name, 'logo_url', _o.logo_url, 'accent', _s.accent,
        'website_host', (SELECT host FROM site_domains WHERE organization_id = _o.id AND kind = 'website' AND is_active LIMIT 1),
        'app_host', (SELECT host FROM site_domains WHERE organization_id = _o.id AND kind = 'app' AND is_active LIMIT 1));
    IF NOT _full THEN RETURN _out; END IF;
    RETURN _out || jsonb_build_object('template', _s.template,
        'tagline', _s.tagline, 'tagline_mr', _s.tagline_mr, 'about', _s.about, 'about_mr', _s.about_mr,
        'services', _s.services, 'services_mr', _s.services_mr, 'hours', _s.hours, 'hours_mr', _s.hours_mr,
        'highlights', _s.highlights, 'faqs', _s.faqs,
        'phone', coalesce(_s.public_phone, _o.phone), 'whatsapp', _s.whatsapp, 'map_url', _s.map_url,
        'address', jsonb_build_object('street', _o.address_json->>'street', 'city', _o.address_json->>'city', 'taluka', _o.address_json->>'taluka',
            'district', _o.address_json->>'district', 'state', _o.address_json->>'state', 'pincode', _o.address_json->>'pincode'),
        'branches', coalesce((SELECT jsonb_agg(jsonb_build_object('name', b.name, 'phone', b.phone) ORDER BY b.name) FROM branches b
            WHERE b.organization_id = _o.id AND b.is_active AND NOT b.is_main), '[]'),
        'courses', coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'name_mr', c.name_mr, 'description', c.description,
                'description_mr', c.description_mr, 'duration', c.duration_text) ORDER BY c.sort_order, c.name) FROM courses c
            WHERE c.organization_id = _o.id AND c.is_active AND c.show_on_website
              AND (c.center_code_ok OR NOT course_needs_code(c.catalog_id, c.name))), '[]'),
        'photos', coalesce((SELECT jsonb_agg(jsonb_build_object('path', p.path, 'caption', p.caption, 'caption_mr', p.caption_mr) ORDER BY p.sort_order, p.created_at)
            FROM site_photos p WHERE p.organization_id = _o.id AND p.is_active), '[]'));
END $$;

CREATE OR REPLACE FUNCTION public.create_institute(_d JSONB)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID := nullif(_d->>'organization_id', '')::uuid; _c JSONB;
BEGIN
    IF NOT is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Only the platform owner can add an institute.' USING ERRCODE = '42501'; END IF;
    IF check_slug(_d->>'slug') <> 'ok' THEN RAISE EXCEPTION 'This web name cannot be used.' USING ERRCODE = 'P0001'; END IF;
    IF _org IS NULL THEN
        INSERT INTO organizations (name, owner_name, email, phone, address_json, logo_url, business_type, subscription_status, max_students)
        VALUES (btrim(_d->>'name'), btrim(_d->>'owner_name'), lower(btrim(_d->>'email')), btrim(_d->>'phone'), coalesce(_d->'address', '{}'),
                nullif(_d->>'logo_url', ''), 'coaching', 'pending', coalesce((_d->>'max_students')::int, 50))
        RETURNING id INTO _org;
    END IF;
    INSERT INTO org_sites (organization_id, slug, short_name, template, accent, tagline, tagline_mr, about, about_mr, services, services_mr,
                           hours, hours_mr, public_phone, whatsapp, map_url, highlights, faqs)
    VALUES (_org, _d->>'slug', btrim(_d->>'short_name'), coalesce(nullif(_d->>'template', ''), 'keys'), coalesce(nullif(_d->>'accent', ''), '#5430D6'),
            nullif(_d->>'tagline', ''), nullif(_d->>'tagline_mr', ''), nullif(_d->>'about', ''), nullif(_d->>'about_mr', ''),
            nullif(_d->>'services', ''), nullif(_d->>'services_mr', ''), nullif(_d->>'hours', ''), nullif(_d->>'hours_mr', ''),
            nullif(_d->>'public_phone', ''), nullif(_d->>'whatsapp', ''), nullif(_d->>'map_url', ''),
            coalesce(_d->'highlights', '[]'), coalesce(_d->'faqs', '[]'));
    IF NOT EXISTS (SELECT 1 FROM branches WHERE organization_id = _org) THEN
        INSERT INTO branches (organization_id, name, is_main) VALUES (_org, coalesce(nullif(_d->'address'->>'city', ''), 'Main'), true);
    END IF;
    FOR _c IN SELECT * FROM jsonb_array_elements(coalesce(_d->'courses', '[]')) LOOP
        INSERT INTO courses (organization_id, catalog_id, name, name_mr, description, description_mr, duration_text, fee_amount, sort_order,
                             center_code, center_code_ok, show_on_website)
        SELECT _org, k.id, k.name, k.name_mr, k.description, k.description_mr, k.duration_text, coalesce((_c->>'fee')::numeric, 0), k.sort_order,
               nullif(btrim(_c->>'center_code'), ''), coalesce((_c->>'center_code_ok')::boolean, false), true
        FROM course_catalog k WHERE k.id = (_c->>'catalog_id')::uuid AND k.is_active
        ON CONFLICT DO NOTHING;
        -- A course of its own, not in the ready list.
        IF nullif(_c->>'catalog_id', '') IS NULL AND char_length(btrim(coalesce(_c->>'name', ''))) BETWEEN 2 AND 120 THEN
            INSERT INTO courses (organization_id, name, name_mr, description, description_mr, duration_text, fee_amount, show_on_website)
            VALUES (_org, btrim(_c->>'name'), nullif(btrim(_c->>'name_mr'), ''), nullif(btrim(_c->>'description'), ''), nullif(btrim(_c->>'description_mr'), ''),
                    nullif(btrim(_c->>'duration'), ''), coalesce((_c->>'fee')::numeric, 0), true);
        END IF;
    END LOOP;
    RETURN _org;
END $$;
-- Limit for the set-up AI (words for a new institute and its website). An institute uses its own daily limit.
-- The platform owner has no institute, so his calls are counted here: 300 a day.
CREATE TABLE IF NOT EXISTS public.ai_platform_usage (
    user_id UUID NOT NULL, day DATE NOT NULL, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day));
ALTER TABLE public.ai_platform_usage ENABLE ROW LEVEL SECURITY;      -- no policy: only the function below uses it
REVOKE ALL ON public.ai_platform_usage FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.take_setup_ai_turn()
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _org UUID := get_user_organization(auth.uid()); _n INTEGER;
BEGIN
    IF is_super_admin(auth.uid()) THEN
        INSERT INTO ai_platform_usage AS a (user_id, day, calls) VALUES (auth.uid(), today_in(), 1)
            ON CONFLICT (user_id, day) DO UPDATE SET calls = a.calls + 1 RETURNING calls INTO _n;
        RETURN _n <= 300;
    END IF;
    IF _org IS NULL OR NOT is_manager(_org) THEN RETURN false; END IF;
    RETURN take_ai_turn();
END $$;
REVOKE EXECUTE ON FUNCTION public.take_setup_ai_turn() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.take_setup_ai_turn() TO authenticated, service_role;


COMMIT;


-- #####################################################################
-- 08_private_photos.sql
-- #####################################################################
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

-- #####################################################################
-- Check list
-- #####################################################################
NOTIFY pgrst, 'reload schema';
SELECT * FROM (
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
       CASE WHEN has_table_privilege('anon', 'public.guardians', 'SELECT') OR has_table_privilege('anon', 'public.enrollments', 'SELECT') THEN 'PROBLEM' ELSE 'OK' END
UNION ALL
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
FROM unnest(ARRAY['admit_student(jsonb)', 'create_institute(jsonb)', 'cancel_payment(uuid,text)', 'home_summary()']) f
UNION ALL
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
SELECT 'Nobody can delete an exam', CASE WHEN has_table_privilege('authenticated', 'public.exams', 'DELETE') THEN 'PROBLEM' ELSE 'OK' END
UNION ALL
SELECT 'Pause really stops the team' AS check_name, CASE WHEN pg_get_functiondef('public.get_user_organization(uuid)'::regprocedure) LIKE '%institute_open%' THEN 'OK' ELSE 'PROBLEM' END AS result
UNION ALL
SELECT 'Function ' || f, CASE WHEN to_regprocedure('public.' || f) IS NOT NULL THEN 'OK' ELSE 'PROBLEM' END
FROM unnest(ARRAY['admin_overview()', 'admin_institutes(text,text,integer,integer)', 'admin_institute_numbers(uuid)']) f
UNION ALL
SELECT 'Visitor cannot call ' || f, CASE WHEN has_function_privilege('anon', 'public.' || f, 'EXECUTE') THEN 'PROBLEM' ELSE 'OK' END
FROM unnest(ARRAY['admin_overview()', 'admin_institutes(text,text,integer,integer)', 'admin_institute_numbers(uuid)']) f
) c ORDER BY result DESC, check_name;
