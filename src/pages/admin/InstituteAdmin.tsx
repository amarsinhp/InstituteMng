import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import { TextField } from '@/components/app/Field';
import { Loading, Problem, Spin } from '@/components/app/States';
import { Button } from '@/components/ui/button';
import { LoginMade } from '@/pages/Team';
import { useLang } from '@/hooks/useLang';
import { supabase } from '@/integrations/supabase/client';
import { db, rpc } from '@/lib/rpc';
import { siteLinks } from '@/lib/site';

interface CourseCode { id: string; name: string; center_code: string | null; center_code_ok: boolean; catalog_id: string | null }

// One institute, seen by the platform owner: owner login, centre codes, own domain, go live.
const InstituteAdmin = () => {
  const { id } = useParams();
  const { t } = useLang();
  const [busy, setBusy] = useState('');
  const [made, setMade] = useState<{ email: string; password: string | null } | null>(null);
  const [host, setHost] = useState('');
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['admin-institute', id], queryFn: async () => {
      const [o, s, c, h, r] = await Promise.all([
        db.from('organizations').select('*').eq('id', id).single(), db.from('org_sites').select('*').eq('organization_id', id).maybeSingle(),
        db.from('courses').select('id,name,center_code,center_code_ok,catalog_id').eq('organization_id', id).eq('is_active', true).order('sort_order'),
        db.from('site_domains').select('*').eq('organization_id', id).order('kind'), db.from('user_roles').select('user_id').eq('organization_id', id).eq('role', 'org_admin'),
      ]);
      const bad = o.error || s.error || c.error || h.error;
      if (bad) throw bad;
      return { org: o.data, site: s.data, courses: (c.data as CourseCode[]).filter((x) => /(ms[ -]?cit|klic|mkcl|gcc[ -]?tbc|csms|sarthi)/i.test(x.name)), hosts: h.data as { host: string; kind: 'website' | 'app'; is_active: boolean }[], owners: r.data?.length ?? 0 };
    },
  });
  const run = async (key: string, fn: () => PromiseLike<{ error: { message: string } | null } | void>, ok: string) => {
    setBusy(key);
    try { const r = await fn(); if (r && r.error) throw new Error(r.error.message); toast.success(ok); await refetch(); } catch (e) { toast.error((e as Error).message); }
    setBusy('');
  };
  if (isLoading) return <main className="mx-auto max-w-2xl p-4"><Loading /></main>;
  if (error || !data) return <main className="mx-auto max-w-2xl p-4"><Problem error={error} retry={refetch} /></main>;
  const { org, site } = data;
  const links = site && siteLinks(site.slug, { website_host: data.hosts.find((h) => h.kind === 'website' && h.is_active)?.host, app_host: data.hosts.find((h) => h.kind === 'app' && h.is_active)?.host });
  const card = 'space-y-3 rounded-tile bg-card p-4';
  const ownerLogin = async () => {
    setBusy('owner');
    const { data: r, error } = await supabase.functions.invoke('team-member', { body: { name: org.owner_name, email: org.email, role: 'org_admin', organization_id: id } });
    setBusy('');
    if (error || !r?.ok) { toast.error(r?.error || t('team_not_ready')); return; }
    setMade({ email: org.email, password: r.password }); refetch();
  };

  return (
    <div className="min-h-screen bg-background pb-10">
      <header className="mx-auto flex max-w-2xl items-center gap-3 px-3.5 pb-3 pt-4"><Link to="/admin" aria-label={t('back')} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card"><ChevronLeft aria-hidden /></Link><div><h1 className="text-[21px] font-bold leading-tight">{org.name}</h1><p className="text-sm text-muted-foreground">{org.owner_name}, {org.phone}</p></div></header>
      <main className="mx-auto max-w-2xl space-y-2.5 px-3.5">
        {!site ? <section className={card}><h2 className="text-lg font-bold">{t('no_website')}</h2><Button asChild><Link to={`/admin/institutes/new?org=${id}`}>{t('give_website')}</Link></Button></section> : <>
          <section className={site.is_published ? 'space-y-3 rounded-tile bg-tile-lime p-4' : 'space-y-3 rounded-tile bg-tile-lilac p-4'}>
            <div><h2 className="text-lg font-bold">{site.is_published ? t('website_live') : t('website_not_live')}</h2><p className="break-all text-[15px]">{links!.website}</p></div>
            <div className="flex flex-wrap gap-2"><Button asChild variant="ink"><a href={links!.website} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />{site.is_published ? t('open_website') : t('preview')}</a></Button>
              <Button variant={site.is_published ? 'secondary' : 'default'} disabled={!!busy} onClick={() => run('live', () => rpc<void>('set_institute_live', { _org: id, _live: !site.is_published }), t('saved'))}>{busy === 'live' && <Spin />}{site.is_published ? t('stop_website') : t('approve_live')}</Button></div>
          </section>
          <section className={card}><h2 className="text-lg font-bold">{t('own_domain')}</h2><p className="text-[15px] text-muted-foreground">{t('own_domain_text')}</p>
            {data.hosts.map((h) => <div key={h.host} className="flex items-center gap-2 text-[15px]"><span className="flex-1 break-all"><b>{h.host}</b> ({t(h.kind)})</span><Button size="sm" variant="secondary" onClick={() => run(h.host, () => db.from('site_domains').update({ is_active: !h.is_active }).eq('host', h.host), t('saved'))}>{h.is_active ? t('stop') : t('start')}</Button></div>)}
            <TextField label={t('domain')} placeholder="aptechskill.in" value={host} onChange={(e) => setHost(e.target.value.toLowerCase().trim().replace(/^https?:\/\//, '').replace(/^(www|app)\./, '').replace(/\/.*$/, ''))} hint={host ? `www.${host}, app.${host}` : undefined} />
            <Button disabled={!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) || !!busy} onClick={() => run('host', () => db.from('site_domains').insert([{ host: `www.${host}`, kind: 'website', organization_id: id }, { host: `app.${host}`, kind: 'app', organization_id: id }]), t('saved')).then(() => setHost(''))}>{t('add')}</Button>
          </section>
        </>}
        <section className={card}><h2 className="text-lg font-bold">{t('owner_login')}</h2><p className="text-[15px] text-muted-foreground">{data.owners ? t('owner_has_login') : t('owner_no_login', { email: org.email })}</p>{!data.owners && <Button disabled={!!busy} onClick={ownerLogin}>{busy === 'owner' && <Spin />}{t('make_login')}</Button>}</section>
        {data.courses.length > 0 && <section className={card}><h2 className="text-lg font-bold">{t('center_codes')}</h2><p className="text-[15px] text-muted-foreground">{t('center_codes_text')}</p>
          {data.courses.map((c) => <div key={c.id} className="flex items-center gap-3 rounded-2xl bg-background p-3 pl-4"><span className="flex-1 text-[15px]"><b>{c.name}</b><br />{c.center_code || t('no_code')}</span><Button size="sm" variant={c.center_code_ok ? 'secondary' : 'default'} disabled={!c.center_code || !!busy} onClick={() => run(c.id, () => db.from('courses').update({ center_code_ok: !c.center_code_ok }).eq('id', c.id), t('saved'))}>{c.center_code_ok ? t('take_back') : t('code_is_right')}</Button></div>)}
        </section>}
      </main>
      {made && <LoginMade {...made} onClose={() => setMade(null)} />}
    </div>
  );
};
export default InstituteAdmin;
