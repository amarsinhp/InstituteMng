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
