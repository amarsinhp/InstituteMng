import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronLeft } from 'lucide-react';
import { TextField } from '@/components/app/Field';
import { SITE_BLANK, SiteForm, SiteLook, siteRow, SiteText } from '@/components/app/SiteFields';
import { Loading, Problem, Spin } from '@/components/app/States';
import { Button } from '@/components/ui/button';
import { Key, useLang } from '@/hooks/useLang';
import { supabase } from '@/integrations/supabase/client';
import { db, rpc } from '@/lib/rpc';
import { isMobile } from '@/lib/format';
import { suggestSlugs } from '@/lib/tenant';
import { PLATFORM_DOMAIN } from '@/config/app';
import { cn } from '@/lib/utils';

interface Ready { id: string; code: string; name: string; duration_text: string | null; needs_center_code: boolean }
const STEPS: Key[] = ['step_details', 'step_address', 'step_courses', 'step_words', 'step_check'];

// Adds one institute: details, web name, courses, website words. Saves everything in one call.
// With ?org=<id> it gives a website to an institute that is already in the database.
const NewInstitute = () => {
  const { t } = useLang();
  const navigate = useNavigate();
  const params = useSearchParams()[0];
  const org = params.get('org');
  const request = params.get('request');
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [d, setD] = useState({ name: '', owner_name: '', email: '', phone: '', street: '', city: '', taluka: '', district: '', pincode: '', max_students: '200' });
  const [slug, setSlug] = useState('');
  const [site, setSite] = useState<SiteForm>(SITE_BLANK);
  const [courses, setCourses] = useState<Record<string, { fee: string; center_code: string; ok: boolean }>>({});
  const ready = useQuery({ queryKey: ['catalog'], queryFn: async () => { const { data, error } = await db.from('course_catalog').select('*').eq('is_active', true).order('sort_order'); if (error) throw error; return data as Ready[]; } });
  const old = useQuery({ queryKey: ['org', org, request], enabled: !!(org || request), refetchOnWindowFocus: false, queryFn: async () => { const { data, error } = org ? await db.from('organizations').select('*').eq('id', org).single() : await db.from('institute_requests').select('*').eq('id', request).single(); if (error) throw error; return data; } });
  useEffect(() => {
    if (!old.data) return;
    const o = old.data, a = o.address_json ?? {};
    setD((x) => ({ ...x, name: o.name ?? '', owner_name: o.owner_name ?? '', email: o.email ?? '', phone: o.phone ?? o.mobile ?? '', street: a.street ?? '', city: a.city ?? o.village ?? '', taluka: a.taluka ?? '', district: a.district ?? '', pincode: a.pincode ?? '', max_students: String(o.max_students ?? x.max_students) }));
  }, [old.data]);

  const ideas = suggestSlugs(d.name, d.city);
  const check = useQuery({ queryKey: ['slug', slug], enabled: slug.length > 2, queryFn: () => rpc<string>('check_slug', { _slug: slug }) });
  const taken = useQuery({ queryKey: ['slugs', ideas.join()], enabled: step === 1 && ideas.length > 0, queryFn: async () => { const r = await Promise.all(ideas.map((s) => rpc<string>('check_slug', { _slug: s }))); return ideas.filter((_, i) => r[i] === 'ok'); } });
  useEffect(() => { if (step === 1 && !slug && taken.data?.[0]) setSlug(taken.data[0]); }, [step, slug, taken.data]);
  useEffect(() => { if (step === 1 && !site.short_name) setSite((s) => ({ ...s, short_name: d.name.split(/\s+/).filter((w) => !/^(shree|shri)$/i.test(w))[0]?.slice(0, 12) ?? '' })); }, [step, site.short_name, d.name]);

  const err = {
    name: d.name.trim().length < 2 && t('needed'), owner_name: d.owner_name.trim().length < 2 && t('needed'),
    email: !/^\S+@\S+\.\S+$/.test(d.email) && t('email_error'), phone: !isMobile(d.phone) && t('mobile_error'), city: !d.city.trim() && t('needed'),
  };
  const stepOk = [Object.values(err).every((e) => !e), slug.length > 2 && check.data === 'ok' && site.short_name.trim().length > 1, true, !site.map_url || site.map_url.startsWith('https://'), true];
  const forward = () => { if (!stepOk[step]) { setTried(true); toast.error(t('check_boxes')); return; } setTried(false); setStep(step + 1); scrollTo(0, 0); };
  const show = (e: string | false) => (tried && e ? e : undefined);
  const x = (k: keyof typeof d) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((y) => ({ ...y, [k]: e.target.value })) });

  const save = async () => {
    setBusy(true);
    try {
      let logo_url = '';
      if (logo) {
        const path = `${crypto.randomUUID()}.${logo.name.split('.').pop()}`;
        const { error } = await supabase.storage.from('logos').upload(path, logo);
        if (error) throw error;
        logo_url = supabase.storage.from('logos').getPublicUrl(path).data.publicUrl;
      }
      const { street, city, taluka, district, pincode, ...rest } = d;
      const id = await rpc<string>('create_institute', { _d: { ...rest, ...siteRow(site), organization_id: org, slug, logo_url, address: { street, city, taluka, district, state: 'Maharashtra', pincode }, courses: Object.entries(courses).map(([catalog_id, c]) => ({ catalog_id, fee: Number(c.fee) || 0, center_code: c.center_code, center_code_ok: c.ok })) } });
      if (request) await db.from('institute_requests').update({ status: 'added' }).eq('id', request);
      toast.success(t('institute_added'));
      navigate(`/institutes/${id}`, { replace: true });
    } catch (e) { toast.error((e as Error).message); setBusy(false); }
  };

  if ((org || request) && old.isLoading) return <main className="mx-auto max-w-2xl p-4"><Loading /></main>;
  if ((org || request) && old.error) return <main className="mx-auto max-w-2xl p-4"><Problem error={old.error} retry={old.refetch} /></main>;
  const slugText: Record<string, Key> = { ok: 'slug_ok', taken: 'slug_taken', letters: 'slug_letters', length: 'slug_length', reserved: 'slug_reserved', protected: 'slug_protected' };

  return (
    <div className="min-h-screen bg-background pb-10">
      <header className="mx-auto max-w-2xl px-3.5 pb-3 pt-4">
        <div className="flex items-center gap-3"><button type="button" aria-label={t('back')} onClick={() => (step ? setStep(step - 1) : navigate('/institutes'))} className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card"><ChevronLeft aria-hidden /></button><div><h1 className="text-[21px] font-bold leading-tight">{t(STEPS[step])}</h1><p className="text-sm text-muted-foreground">{t('step_of', { n: step + 1, m: STEPS.length })}</p></div></div>
        <div aria-hidden className="mt-3 grid grid-cols-5 gap-1.5">{STEPS.map((s, i) => <span key={s} className={cn('h-2 rounded-full', i <= step ? 'bg-primary' : 'bg-card')} />)}</div>
      </header>
      <main className="mx-auto max-w-2xl space-y-3 px-3.5">
        <div className="rounded-tile bg-card p-4">
          {step === 0 && <div className="grid gap-4 sm:grid-cols-2">
            <TextField className="sm:col-span-2" label={t('institute_name')} {...x('name')} error={show(err.name)} disabled={!!org} />
            <TextField label={t('owner_name')} {...x('owner_name')} error={show(err.owner_name)} disabled={!!org} /><TextField label={t('mobile')} type="tel" {...x('phone')} error={show(err.phone)} disabled={!!org} />
            <TextField className="sm:col-span-2" label={t('email')} type="email" hint={t('owner_email_hint')} {...x('email')} error={show(err.email)} disabled={!!org} />
            <TextField className="sm:col-span-2" label={t('street')} {...x('street')} disabled={!!org} /><TextField label={t('village')} {...x('city')} error={show(err.city)} disabled={!!org} /><TextField label={t('taluka')} {...x('taluka')} disabled={!!org} /><TextField label={t('district')} {...x('district')} disabled={!!org} /><TextField label={t('pincode')} inputMode="numeric" maxLength={6} {...x('pincode')} disabled={!!org} />
            {!org && <><TextField label={t('student_limit')} type="number" min={1} {...x('max_students')} /><div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('logo')}</p><label className="flex h-12 cursor-pointer items-center rounded-xl bg-background px-4 text-[15px] font-semibold">{logo ? logo.name.slice(0, 24) : t('choose_file')}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} /></label></div></>}
          </div>}
          {step === 1 && <div className="space-y-4">
            <TextField label={t('web_name')} value={slug} maxLength={15} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} hint={check.data === 'ok' ? t('slug_ok') : t('web_name_hint')} error={check.data && check.data !== 'ok' ? t(slugText[check.data]) : undefined} />
            {!!taken.data?.length && <div className="flex flex-wrap gap-2">{taken.data.map((s) => <button key={s} type="button" onClick={() => setSlug(s)} className={cn('min-h-[44px] rounded-2xl px-4 text-[15px] font-semibold', s === slug ? 'bg-foreground text-background' : 'bg-background')}>{s}</button>)}</div>}
            <p className="rounded-2xl bg-tile-sky p-3.5 text-[15px]"><b>{t('website')}:</b> {slug || '...'}.{PLATFORM_DOMAIN || t('your_domain')}<br /><b>{t('partner_portal')}:</b> {slug || '...'}.{PLATFORM_DOMAIN || t('your_domain')}/portal<br /><b>{t('mobile_app')}:</b> {slug || '...'}-app.{PLATFORM_DOMAIN || t('your_domain')}</p>
            <SiteLook f={site} set={(k, v) => setSite((s) => ({ ...s, [k]: v }))} />
          </div>}
          {step === 2 && <div className="space-y-2"><p className="text-[15px] text-muted-foreground">{t('step_courses_text')}</p>{ready.data?.map((r) => { const c = courses[r.id]; return (
            <div key={r.id} className="rounded-2xl bg-background p-3.5">
              <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={!!c} onChange={(e) => setCourses((y) => { const n = { ...y }; if (e.target.checked) n[r.id] = { fee: '', center_code: '', ok: false }; else delete n[r.id]; return n; })} className="h-6 w-6 accent-[hsl(var(--primary))]" /><span><span className="block text-[15px] font-semibold">{r.name}</span>{r.duration_text && <span className="block text-sm text-muted-foreground">{r.duration_text}</span>}</span></label>
              {c && <div className="mt-3 grid gap-3 sm:grid-cols-2"><TextField label={t('fee_total')} type="number" min={0} value={c.fee} onChange={(e) => setCourses((y) => ({ ...y, [r.id]: { ...c, fee: e.target.value } }))} />{r.needs_center_code && <div className="space-y-2"><TextField label={t('center_code')} value={c.center_code} onChange={(e) => setCourses((y) => ({ ...y, [r.id]: { ...c, center_code: e.target.value } }))} /><label className="flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" checked={c.ok} disabled={!c.center_code} onChange={(e) => setCourses((y) => ({ ...y, [r.id]: { ...c, ok: e.target.checked } }))} className="h-6 w-6 accent-[hsl(var(--primary))]" />{t('code_checked')}</label></div>}</div>}
            </div>); })}</div>}
          {step === 3 && <><p className="mb-4 text-[15px] text-muted-foreground">{t('words_text')}</p><SiteText f={site} set={(k, v) => setSite((s) => ({ ...s, [k]: v }))} /></>}
          {step === 4 && <dl className="divide-y divide-border text-[15px]">{([[t('institute_name'), d.name], [t('owner_name'), `${d.owner_name}, ${d.phone}`], [t('email'), d.email], [t('village'), [d.city, d.taluka, d.district].filter(Boolean).join(', ')], [t('web_name'), slug], [t('app_short_name'), site.short_name], [t('courses'), ready.data?.filter((r) => courses[r.id]).map((r) => r.name).join(', ') || t('none')]] as const).map(([k, v]) => <div key={k} className="grid grid-cols-[38%_1fr] gap-3 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>}
        </div>
        {step < 4 ? <Button size="lg" className="w-full" onClick={forward}>{t('next')}</Button> : <><p className="px-1 text-[15px]">{t('step_check_text')}</p><Button size="lg" className="w-full" disabled={busy} onClick={save}>{busy && <Spin />}{t('add_institute')}</Button></>}
      </main>
    </div>
  );
};
export default NewInstitute;
