-- Link user amarsinhp@gmail.com to their approved organization
UPDATE public.profiles 
SET organization_id = 'fad57245-9d89-4da2-9f7e-fc44fdb77232' 
WHERE id = 'd6b762aa-eca7-41a8-a63c-cd0c7af7bc96';

-- Also grant org_admin role to this user for their organization
INSERT INTO public.user_roles (user_id, role, organization_id)
VALUES ('d6b762aa-eca7-41a8-a63c-cd0c7af7bc96', 'org_admin', 'fad57245-9d89-4da2-9f7e-fc44fdb77232')
ON CONFLICT DO NOTHING;
