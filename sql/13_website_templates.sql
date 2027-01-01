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

NOTIFY pgrst, 'reload schema';
SELECT 'Five designs' AS check_name, CASE WHEN pg_get_constraintdef((SELECT oid FROM pg_constraint WHERE conname = 'org_sites_template_check')) LIKE '%poster%' THEN 'OK' ELSE 'PROBLEM' END AS result
UNION ALL SELECT 'Facilities and questions', CASE WHEN pg_get_functiondef('public.get_public_site(text)'::regprocedure) LIKE '%highlights%' THEN 'OK' ELSE 'PROBLEM' END
UNION ALL SELECT 'Own courses at the start', CASE WHEN pg_get_functiondef('public.create_institute(jsonb)'::regprocedure) LIKE '%not in the ready list%' THEN 'OK' ELSE 'PROBLEM' END;
