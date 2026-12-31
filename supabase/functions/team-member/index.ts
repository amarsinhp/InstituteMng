import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Makes a login for one person of an institute, or a new first password for one who forgot it.
// Institute owner: can add manager, office staff or teacher, only in his own institute.
// Platform owner: can also add the institute owner.
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

function firstPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'; // no 0, 1, i, l, o: easy to read out on a phone
  const limit = 256 - (256 % letters.length);
  let out = '';
  while (out.length < 10) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < limit && out.length < 10) out += letters[b % letters.length];
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return reply({ error: 'Please log in.' }, 401);
    const url = Deno.env.get('SUPABASE_URL')!;
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await asUser.auth.getUser();
    if (!user) return reply({ error: 'Please log in.' }, 401);

    const body = await req.json();
    const reset = body.action === 'reset';
    const target = String(body.user_id ?? '');
    const name = String(body.name ?? '').trim().slice(0, 100);
    const email = String(body.email ?? '').trim().toLowerCase();
    const role = String(body.role ?? '');
    const org = String(body.organization_id ?? '');
    if (reset ? !/^[0-9a-f-]{36}$/.test(target) || !/^[0-9a-f-]{36}$/.test(org) : name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !/^[0-9a-f-]{36}$/.test(org)) return reply({ ok: false, error: 'Check the name and email.' });

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: mine, error: roleError } = await admin.from('user_roles').select('role, organization_id').eq('user_id', user.id);
    if (roleError) throw roleError;
    const isPlatform = mine.some((r) => r.role === 'super_admin');
    const isOwner = mine.some((r) => r.role === 'org_admin' && r.organization_id === org);
    const allowed = isPlatform ? ['org_admin', 'manager', 'staff', 'teacher'] : isOwner ? ['manager', 'staff', 'teacher'] : [];
    if (reset) {
      // Every role of that person must be in this institute and lower than the asker's. So nobody can take over
      // the platform owner, another owner, or a person who also works in another institute.
      const { data: his, error } = await admin.from('user_roles').select('role, organization_id').eq('user_id', target);
      if (error) throw error;
      if (target === user.id || !his.length || !his.every((r) => r.organization_id === org && allowed.includes(r.role))) return reply({ ok: false, error: 'You cannot change this login.' }, 403);
      const { data: old } = await admin.auth.admin.getUserById(target);
      if (!old?.user) return reply({ ok: false, error: 'You cannot change this login.' }, 403);
      const fresh = firstPassword();
      const done = await admin.auth.admin.updateUserById(target, { password: fresh, user_metadata: { ...old.user.user_metadata, temp_password: true } });
      if (done.error) throw done.error;
      return reply({ ok: true, password: fresh });
    }
    if (!allowed.includes(role)) return reply({ ok: false, error: 'You cannot add this person.' }, 403);

    const { data: place } = await admin.from('organizations').select('id').eq('id', org).maybeSingle();
    if (!place) return reply({ ok: false, error: 'This institute was not found.' });

    const password = firstPassword();
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name, temp_password: true } });
    if (made.error || !made.data.user) {
      // An email that already has a login is never attached by itself: it can belong to a person of another institute.
      const exists = /already|exists|registered/i.test(made.error?.message ?? '');
      return reply({ ok: false, error: exists ? 'This email already has a login. Use another email.' : 'The login could not be made.' });
    }
    const id = made.data.user.id;
    const p = await admin.from('profiles').upsert({ id, full_name: name, organization_id: org }, { onConflict: 'id' });
    const r = p.error ? p : await admin.from('user_roles').insert({ user_id: id, organization_id: org, role });
    if (r.error) {
      await admin.auth.admin.deleteUser(id); // the login made one second ago, so no half-made account stays
      throw r.error;
    }
    return reply({ ok: true, password });
  } catch (error) {
    console.error('team-member:', error);
    return reply({ ok: false, error: 'The login could not be made. Try again.' }, 500);
  }
});
