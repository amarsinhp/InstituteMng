import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ChevronLeft, Trash2 } from 'lucide-react';
import { TextField } from '@shared/components/app/Field';
import { Loading, Problem, Spin } from '@shared/components/app/States';
import type { Setup } from '@shared/components/setup/ask';
import { draft, needsCode, SetSite, SITE_BLANK, SiteForm, siteRow } from '@shared/components/setup/form';
import { Colours, Designs, LivePreview } from '@shared/components/setup/Live';
import { chip, firstWords, PointPicker, SiteWords, TellAi } from '@shared/components/setup/Words';
import { Button } from '@shared/components/ui/button';
import { Key, useLang } from '@shared/hooks/useLang';
import { supabase } from '@shared/integrations/supabase/client';
import { db, rpc } from '@shared/lib/rpc';
import { isMobile, mobile10 } from '@shared/lib/format';
import { suggestSlugs } from '@shared/lib/tenant';
import { PLATFORM_DOMAIN } from '@shared/config/app';
import { cn } from '@shared/lib/utils';

interface Ready { id: string; code: string; name: string; name_mr: string | null; description: string | null; description_mr: string | null; duration_text: string | null; needs_center_code: boolean }
interface Own { name: string; name_mr: string; description: string; description_mr: string; duration: string; fee: string }
const STEPS: Key[] = ['step_tell', 'step_courses', 'step_words', 'step_design', 'step_check'];
const PEOPLE = { name: '', owner_name: '', email: '', phone: '', street: '', city: '', taluka: '', district: '', pincode: '', max_students: '200' };
const card = 'rounded-tile bg-card p-4 lg:p-6';

// Adds one institute. A few words are enough: the AI (or the ready texts) fills details, courses and website words,
// and the finished website stands beside the form. Everything is saved in one call at the end.
// With ?org=<id> it gives a website to an institute that is already in the database.
const NewInstitute = () => {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const params = useSearchParams()[0];
  const org = params.get('org');
  const request = params.get('request');
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [d, setD] = useState(PEOPLE);
  const [slug, setSlug] = useState('');
  const [site, setSiteState] = useState<SiteForm>(SITE_BLANK);
  const setSite: SetSite = (c) => setSiteState((s) => ({ ...s, ...c }));
  const [courses, setCourses] = useState<Record<string, { fee: string; center_code: string; ok: boolean }>>({});
  const [own, setOwn] = useState<Own[]>([]);
  const [newCourse, setNewCourse] = useState('');
  const ready = useQuery({ queryKey: ['catalog'], queryFn: async () => { const { data, error } = await db.from('course_catalog').select('*').eq('is_active', true).order('sort_order'); if (error) throw error; return data as Ready[]; } });
  const old = useQuery({ queryKey: ['org', org, request], enabled: !!(org || request), refetchOnWindowFocus: false, queryFn: async () => { const { data, error } = org ? await db.from('organizations').select('*').eq('id', org).single() : await db.from('institute_requests').select('*').eq('id', request).single(); if (error) throw error; return data; } });
  useEffect(() => {
    if (!old.data) return;
    const o = old.data, a = o.address_json ?? {};
    setD((x) => ({ ...x, name: o.name ?? '', owner_name: o.owner_name ?? '', email: o.email ?? '', phone: o.phone ?? o.mobile ?? '', street: a.street ?? '', city: a.city ?? o.village ?? '', taluka: a.taluka ?? '', district: a.district ?? '', pincode: a.pincode ?? '', max_students: String(o.max_students ?? x.max_students) }));
  }, [old.data]);
  const logoUrl = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo]);
  useEffect(() => () => { if (logoUrl) URL.revokeObjectURL(logoUrl); }, [logoUrl]);

  const picked = (ready.data ?? []).filter((r) => courses[r.id]);
  const all = [...picked.map((r) => ({ id: r.id, name: r.name, name_mr: r.name_mr, description: r.description, description_mr: r.description_mr, duration: r.duration_text })), ...own.map((c, i) => ({ ...c, id: `own${i}` }))];
  // Only courses that may be named in public go into the ready texts.
  const open = all.filter((c) => !needsCode(c.name) || Object.entries(courses).some(([id, x]) => id === c.id && x.ok));
  const facts = { name: d.name, town: d.city, taluka: d.taluka, courses: open.map((c) => ({ name: c.name, name_mr: c.name_mr })), points: site.highlights };
  const shown = draft(site, { name: d.name || t('institute_name'), slug, phone: d.phone, logo_url: logoUrl ?? old.data?.logo_url, address: { street: d.street, city: d.city, taluka: d.taluka, district: d.district, pincode: d.pincode }, courses: all });

  const ideas = suggestSlugs(d.name, d.city);
  const check = useQuery({ queryKey: ['slug', slug], enabled: slug.length > 2, queryFn: () => rpc<string>('check_slug', { _slug: slug }) });
  const free = useQuery({ queryKey: ['slugs', ideas.join()], enabled: step >= 2 && ideas.length > 0, queryFn: async () => { const r = await Promise.all(ideas.map((s) => rpc<string>('check_slug', { _slug: s }))); return ideas.filter((_, i) => r[i] === 'ok'); } });
  useEffect(() => { if (step >= 2 && !slug && free.data?.[0]) setSlug(free.data[0]); }, [step, slug, free.data]);

  const err = {
    name: d.name.trim().length < 2 && t('needed'), city: !d.city.trim() && t('needed'), owner_name: d.owner_name.trim().length < 2 && t('needed'),
    phone: !isMobile(d.phone) && t('mobile_error'), email: !/^\S+@\S+\.\S+$/.test(d.email) && t('email_error'),
  };
  const stepOk = [Object.values(err).every((e) => !e), true, !site.map_url || site.map_url.startsWith('https://'), slug.length > 2 && check.data === 'ok' && site.short_name.trim().length > 1, true];
  const go = (n: number) => {
    const bad = stepOk.slice(0, n).findIndex((x) => !x);
    if (bad > -1 && n > step) { setTried(true); setStep(bad); toast.error(t('check_boxes')); requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return; }
    if (n >= 2) setSiteState((s) => ({ ...s, ...firstWords(s, facts), short_name: s.short_name || (d.name.split(/\s+/).filter((w) => !/^(shree|shri|the)$/i.test(w))[0]?.slice(0, 12) ?? '') }));
    setTried(false); setStep(n); scrollTo(0, 0);
  };
  const show = (e: string | false) => (tried && e ? e : undefined);
  const x = (k: keyof typeof d) => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD((y) => ({ ...y, [k]: e.target.value })) });

  // Puts the AI's answer into empty boxes. A box that a person has filled is not changed.
  const fill = (s: Setup) => {
    const i = s.institute ?? {};
    setD((y) => ({ ...y, ...Object.fromEntries(Object.entries(i).filter(([k, v]) => v && k in y && !y[k as keyof typeof y])) }));
    const known = (ready.data ?? []).filter((r) => s.courses?.includes(r.code));
    setCourses((y) => ({ ...Object.fromEntries(known.map((r) => [r.id, { fee: '', center_code: '', ok: false }])), ...y }));
    setOwn((y) => [...y, ...(s.other_courses ?? []).filter((c) => !y.some((z) => z.name.toLowerCase() === c.name.toLowerCase())).map((c) => ({ ...c, duration: '', fee: '' }))]);
    setSiteState((f) => ({ ...f, short_name: f.short_name || s.short_name || '',
      ...(f.tagline || !s.taglines[0] ? {} : { tagline: s.taglines[0].en, tagline_mr: s.taglines[0].mr }), ...(f.about || !s.abouts[0] ? {} : { about: s.abouts[0].en, about_mr: s.abouts[0].mr }),
      ...(f.services || !s.services[0] ? {} : { services: s.services[0].en, services_mr: s.services[0].mr }), ...(f.hours || !s.hours ? {} : { hours: s.hours.en, hours_mr: s.hours.mr }),
      highlights: [...f.highlights, ...(s.points ?? []).filter((p) => !f.highlights.some((h) => h.en === p.en))].slice(0, 10), faqs: f.faqs.length ? f.faqs : s.faqs }));
    return t('ai_filled_n', { n: known.length + (s.other_courses?.length ?? 0) });
  };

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
      const id = await rpc<string>('create_institute', { _d: { ...rest, phone: mobile10(d.phone), ...siteRow(site), organization_id: org, slug, logo_url, address: { street, city, taluka, district, state: 'Maharashtra', pincode },
        courses: [...Object.entries(courses).map(([catalog_id, c]) => ({ catalog_id, fee: Number(c.fee) || 0, center_code: c.center_code, center_code_ok: c.ok })), ...own.map((c) => ({ ...c, fee: Number(c.fee) || 0 }))] } });
      if (request) await db.from('institute_requests').update({ status: 'added' }).eq('id', request);
      toast.success(t('institute_added'));
      navigate(`/institutes/${id}`, { replace: true });
    } catch (e) { toast.error((e as Error).message); setBusy(false); }
  };

  if ((org || request) && old.isLoading) return <main className="p-4 lg:p-8"><Loading /></main>;
  if ((org || request) && old.error) return <main className="p-4 lg:p-8"><Problem error={old.error} retry={old.refetch} /></main>;
  const slugText: Record<string, Key> = { ok: 'slug_ok', taken: 'slug_taken', letters: 'slug_letters', length: 'slug_length', reserved: 'slug_reserved', protected: 'slug_protected' };
  const host = PLATFORM_DOMAIN || t('your_domain');
  const setC = (id: string, c: Partial<{ fee: string; center_code: string; ok: boolean }>) => setCourses((y) => ({ ...y, [id]: { ...y[id], ...c } }));

  return (
    <div className="mx-auto min-h-screen max-w-[110rem] px-3.5 pb-28 lg:px-8 xl:pb-10">
      <header className="pb-4 pt-4 lg:pt-8">
        <div className="flex items-center gap-3"><button type="button" aria-label={t('back')} onClick={() => (step ? go(step - 1) : navigate('/institutes'))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card"><ChevronLeft aria-hidden /></button><div><h1 className="text-[21px] font-bold leading-tight lg:text-2xl">{t(org ? 'give_website' : 'add_institute')}</h1><p className="text-[15px] text-muted-foreground lg:hidden">{t(STEPS[step])}, {t('step_of', { n: step + 1, m: STEPS.length })}</p></div></div>
        <ol className="mt-4 grid grid-cols-5 gap-1.5 lg:gap-2.5">{STEPS.map((s, i) => <li key={s}><button type="button" aria-current={i === step ? 'step' : undefined} aria-label={t(s)} onClick={() => go(i)} className={cn('flex min-h-[12px] w-full items-center gap-2.5 rounded-2xl lg:min-h-[52px] lg:px-4', i === step ? 'bg-foreground text-background' : i < step ? 'bg-tile-lime' : 'bg-card')}><span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-full bg-background text-sm font-bold text-foreground lg:flex">{i < step ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : i + 1}</span><span className="hidden text-left text-[15px] font-semibold leading-tight lg:block">{t(s)}</span></button></li>)}</ol>
      </header>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(24rem,34%)]">
        <main className="min-w-0 space-y-4">
          {step === 0 && <>
            <TellAi facts={{ ...facts, owner: d.owner_name, district: d.district }} onFill={fill} placeholder={t('tell_ai_example')} />
            <section className={cn(card, 'grid gap-4 sm:grid-cols-2 lg:grid-cols-6')}>
              <TextField className="sm:col-span-2 lg:col-span-4" label={t('institute_name')} {...x('name')} error={show(err.name)} disabled={!!org} />
              <TextField className="sm:col-span-2" label={t('village')} {...x('city')} error={show(err.city)} disabled={!!org} />
              <TextField className="lg:col-span-2" label={t('owner_name')} {...x('owner_name')} error={show(err.owner_name)} disabled={!!org} /><TextField className="lg:col-span-2" label={t('mobile')} type="tel" {...x('phone')} error={show(err.phone)} disabled={!!org} />
              <TextField className="sm:col-span-2" label={t('email')} type="email" hint={t('owner_email_hint')} {...x('email')} error={show(err.email)} disabled={!!org} />
              <TextField className="sm:col-span-2" label={t('street')} {...x('street')} disabled={!!org} /><TextField className="lg:col-span-2" label={t('taluka')} {...x('taluka')} disabled={!!org} /><TextField className="lg:col-span-2" label={t('district')} {...x('district')} disabled={!!org} /><TextField className="lg:col-span-2" label={t('pincode')} inputMode="numeric" maxLength={6} {...x('pincode')} disabled={!!org} />
              {!org && <><TextField className="lg:col-span-2" label={t('student_limit')} type="number" min={1} {...x('max_students')} /><div className="space-y-1.5 lg:col-span-2"><p className="text-[15px] font-semibold">{t('logo')}</p><label className="flex h-12 cursor-pointer items-center gap-2.5 rounded-xl bg-background px-4 text-[15px] font-semibold focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">{logoUrl && <img src={logoUrl} alt="" className="h-8 w-8 rounded-lg object-contain" />}<span className="truncate">{logo ? logo.name : t('choose_file')}</span><input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} /></label></div></>}
            </section>
            <section className={cn(card, 'space-y-3')}><div><h2 className="text-lg font-bold">{t('what_is_good')}</h2><p className="text-[15px] text-muted-foreground">{t('tick_true')}</p></div><PointPicker f={site} set={setSite} /></section>
          </>}

          {step === 1 && <section className={cn(card, 'space-y-4')}><div><h2 className="text-lg font-bold">{t('step_courses')}</h2><p className="text-[15px] text-muted-foreground">{t('step_courses_text')}</p></div>
            <ul className="grid gap-2.5 2xl:grid-cols-2">{ready.data?.map((r) => { const c = courses[r.id]; return (
              <li key={r.id} className={cn('rounded-2xl bg-background p-3.5', c && 'ring-2 ring-primary')}>
                <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={!!c} onChange={(e) => setCourses((y) => { const n = { ...y }; if (e.target.checked) n[r.id] = { fee: '', center_code: '', ok: false }; else delete n[r.id]; return n; })} className="h-6 w-6 shrink-0 accent-[hsl(var(--primary))]" /><span><span className="block text-[15px] font-semibold">{lang === 'mr' ? r.name_mr || r.name : r.name}</span><span className="block text-sm text-muted-foreground">{(lang === 'mr' ? r.description_mr : r.description) || r.duration_text}</span></span></label>
                {c && <div className="mt-3 grid gap-3 sm:grid-cols-2"><TextField label={t('fee_total')} type="number" min={0} value={c.fee} onChange={(e) => setC(r.id, { fee: e.target.value })} />{r.needs_center_code && <div className="space-y-2"><TextField label={t('center_code')} value={c.center_code} onChange={(e) => setC(r.id, { center_code: e.target.value })} /><label className="flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" checked={c.ok} disabled={!c.center_code} onChange={(e) => setC(r.id, { ok: e.target.checked })} className="h-6 w-6 accent-[hsl(var(--primary))]" />{t('code_checked')}</label></div>}</div>}
              </li>); })}</ul>
            <h3 className="pt-2 text-base font-bold">{t('own_courses')}</h3>
            {own.map((c, i) => { const s = (v: Partial<Own>) => setOwn(own.map((o, k) => (k === i ? { ...o, ...v } : o))); return <div key={i} className="grid gap-3 rounded-2xl bg-background p-3.5 sm:grid-cols-2 lg:grid-cols-4"><TextField label={t('course_name')} value={c.name} onChange={(e) => s({ name: e.target.value })} /><TextField label={t('course_name_mr')} lang="mr" value={c.name_mr} onChange={(e) => s({ name_mr: e.target.value })} /><TextField label={t('duration')} value={c.duration} onChange={(e) => s({ duration: e.target.value })} /><TextField label={t('fee_total')} type="number" min={0} value={c.fee} onChange={(e) => s({ fee: e.target.value })} /><TextField className="lg:col-span-2" label={t('about_course')} value={c.description} onChange={(e) => s({ description: e.target.value })} /><TextField className="lg:col-span-2" label={t('about_course_mr')} lang="mr" value={c.description_mr} onChange={(e) => s({ description_mr: e.target.value })} /><Button type="button" size="sm" variant="ghost" className="justify-self-start text-destructive" onClick={() => setOwn(own.filter((_, k) => k !== i))}><Trash2 aria-hidden />{t('remove')}</Button></div>; })}
            <div className="flex max-w-xl items-end gap-2"><TextField className="flex-1" label={t('add_own_course')} maxLength={120} value={newCourse} onChange={(e) => setNewCourse(e.target.value)} /><Button type="button" variant="secondary" className="h-12" disabled={newCourse.trim().length < 2} onClick={() => { setOwn([...own, { name: newCourse.trim(), name_mr: '', description: '', description_mr: '', duration: '', fee: '' }]); setNewCourse(''); }}>{t('add')}</Button></div>
          </section>}

          {step === 2 && <section className={cn(card, 'space-y-5')}><div><h2 className="text-lg font-bold">{t('step_words')}</h2><p className="text-[15px] text-muted-foreground">{t('words_ready_text')}</p></div><SiteWords f={site} set={setSite} facts={facts} /></section>}

          {step === 3 && <>
            <section className={cn(card, 'space-y-5')}><div><h2 className="text-lg font-bold">{t('choose_design')}</h2><p className="text-[15px] text-muted-foreground">{t('choose_design_text')}</p></div><Designs f={site} set={setSite} site={shown} /><Colours f={site} set={setSite} /></section>
            <section className={cn(card, 'grid gap-5 lg:grid-cols-2')}>
              <div className="space-y-3"><TextField label={t('web_name')} value={slug} maxLength={15} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} hint={check.data === 'ok' ? t('slug_ok') : t('web_name_hint')} error={check.data && check.data !== 'ok' ? t(slugText[check.data]) : show(slug.length < 3 && t('needed'))} />
                {!!free.data?.length && <div className="flex flex-wrap gap-2">{free.data.map((s) => <button key={s} type="button" onClick={() => setSlug(s)} className={chip(s === slug)}>{s}</button>)}</div>}
                <TextField label={t('app_short_name')} hint={t('app_short_name_hint')} maxLength={12} value={site.short_name} onChange={(e) => setSite({ short_name: e.target.value })} error={show(site.short_name.trim().length < 2 && t('needed'))} /></div>
              <dl className="space-y-3 self-start rounded-2xl bg-tile-sky p-4 text-[15px]">{([['website', `${slug || '...'}.${host}`], ['partner_portal', `${slug || '...'}.${host}/portal`], ['mobile_app', `${slug || '...'}-app.${host}`]] as const).map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd className="break-all text-base font-bold">{v}</dd></div>)}</dl>
            </section>
          </>}

          {step === 4 && <section className={cn(card, 'space-y-4')}><h2 className="text-lg font-bold">{t('step_check')}</h2>
            <dl className="divide-y divide-border text-[15px]">{([[0, t('institute_name'), d.name], [0, t('owner_name'), `${d.owner_name}, ${d.phone}`], [0, t('email'), d.email], [0, t('address'), [d.street, d.city, d.taluka, d.district, d.pincode].filter(Boolean).join(', ')], [1, t('courses'), all.map((c) => c.name).join(', ') || t('none')], [2, t('site_tagline'), lang === 'mr' ? site.tagline_mr || site.tagline : site.tagline || site.tagline_mr], [3, t('website_design'), t(`design_${site.template}` as Key)], [3, t('web_name'), slug], [3, t('app_short_name'), site.short_name]] as [number, string, string][]).map(([s, k, v]) => <div key={k} className="grid grid-cols-[34%_1fr_auto] items-center gap-3 py-1.5 lg:grid-cols-[14rem_1fr_auto]"><dt className="text-muted-foreground">{k}</dt><dd className="break-words font-semibold">{v}</dd><Button type="button" size="sm" variant="ghost" onClick={() => go(s)}>{t('change')}</Button></div>)}</dl>
            {all.some((c) => !open.includes(c)) && <p className="rounded-2xl bg-tile-lilac p-3.5 text-[15px]">{t('code_note', { names: all.filter((c) => !open.includes(c)).map((c) => c.name).join(', ') })}</p>}
            <p className="text-[15px]">{t('step_check_text')}</p>
          </section>}
          <div className="flex gap-2.5">{step > 0 && <Button type="button" size="lg" variant="secondary" onClick={() => go(step - 1)}>{t('previous')}</Button>}
            {step < 4 ? <Button type="button" size="lg" className="flex-1" onClick={() => go(step + 1)}>{t('next')}</Button> : <Button type="button" size="lg" className="flex-1" disabled={busy} onClick={save}>{busy && <Spin />}{t(org ? 'give_website' : 'add_institute')}</Button>}</div>
        </main>
        <LivePreview site={shown} />
      </div>
    </div>
  );
};
export default NewInstitute;
