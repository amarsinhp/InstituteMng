-- AP-TECH CRM (Supabase project kskotvdsmzcylqrvafvx)
-- SETUP 2 OF 2: makes ONE existing login the platform owner and the owner of the first institute.
-- Run after SETUP_1. First change the values between the quotes. Safe to run again.
-- It changes only this login and this institute. It does not set or show any password.
DO $$
DECLARE
    _email      TEXT := 'CHANGE-ME@example.com';   -- the email you log in with
    _your_name  TEXT := 'CHANGE ME';               -- your full name
    _institute  TEXT := 'AP-TECH';                 -- name of the institute
    _short_name TEXT := 'AP-TECH';                 -- name under the app icon, up to 12 letters
    _web_name   TEXT := 'aptech';                  -- web name: 3 to 15 small letters or numbers
    _mobile     TEXT := '8983989495';
    _village    TEXT := 'Bambawade';
    _user UUID; _org UUID;
BEGIN
    _email := lower(btrim(_email));
    IF _email LIKE 'change-me%' OR _your_name = 'CHANGE ME' THEN RAISE EXCEPTION 'First write your email and your name at the top of this file.'; END IF;
    SELECT id INTO _user FROM auth.users WHERE lower(email) = _email;
    IF _user IS NULL THEN RAISE EXCEPTION 'No login has the email %. Add it in Supabase: Authentication, Users, Add user. Then run this again.', _email; END IF;

    INSERT INTO public.profiles (id, full_name) VALUES (_user, _your_name) ON CONFLICT (id) DO UPDATE SET full_name = excluded.full_name;
    IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user AND role = 'super_admin') THEN
        INSERT INTO public.user_roles (user_id, role) VALUES (_user, 'super_admin');
    END IF;

    -- The institute this login already owns, or the one registered with this email, or a new one.
    SELECT organization_id INTO _org FROM public.user_roles WHERE user_id = _user AND role = 'org_admin' AND organization_id IS NOT NULL ORDER BY created_at LIMIT 1;
    IF _org IS NULL THEN SELECT id INTO _org FROM public.organizations WHERE lower(email) = _email ORDER BY created_at LIMIT 1; END IF;

    -- The normal onboarding function is used, so every rule of the app applies here too.
    PERFORM set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
    IF _org IS NULL OR NOT EXISTS (SELECT 1 FROM public.org_sites WHERE organization_id = _org) THEN
        _org := public.create_institute(jsonb_build_object('organization_id', _org, 'slug', _web_name, 'short_name', _short_name, 'name', _institute, 'owner_name', _your_name,
            'email', _email, 'phone', _mobile, 'public_phone', _mobile, 'whatsapp', _mobile, 'address', jsonb_build_object('city', _village), 'max_students', 500));
    END IF;
    PERFORM public.set_institute_live(_org, true);
    PERFORM set_config('request.jwt.claims', '', true);

    INSERT INTO public.user_roles (user_id, organization_id, role) VALUES (_user, _org, 'org_admin') ON CONFLICT (user_id, organization_id, role) DO NOTHING;
    UPDATE public.profiles SET organization_id = _org WHERE id = _user;
END $$;

-- Your login must show two rows: org_admin and super_admin. Any other super_admin that you do not know is a problem.
SELECT u.email, r.role, o.name AS institute, o.subscription_status AS status, s.slug AS web_name
FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id
LEFT JOIN public.organizations o ON o.id = r.organization_id LEFT JOIN public.org_sites s ON s.organization_id = o.id
ORDER BY u.email, r.role::text;
