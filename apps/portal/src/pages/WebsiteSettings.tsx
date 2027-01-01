import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'sonner';
import { Download, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Screen } from '@/components/app/Screen';
import { Empty, Loading, Problem, Spin } from '@shared/components/app/States';
import type { Setup } from '@shared/components/setup/ask';
import { draft, SetSite, SITE_BLANK, SiteForm, siteRow } from '@shared/components/setup/form';
import { Colours, Designs, LivePreview } from '@shared/components/setup/Live';
import { SiteWords, TellAi } from '@shared/components/setup/Words';
import { Choice, TextField } from '@shared/components/app/Field';
import { Button } from '@shared/components/ui/button';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { supabase } from '@shared/integrations/supabase/client';
import { db, rpc } from '@shared/lib/rpc';
import { shrinkImage } from '@shared/lib/photo';
import { Site, siteLinks, sitePhoto } from '@shared/lib/site';
import { cn } from '@shared/lib/utils';

interface Photo { id: string; path: string; caption: string | null }

const WebsiteSettings = () => {
  const { t } = useLang();
  const { me } = useInstitute();
  const qc = useQueryClient();
  const [f, setF] = useState<SiteForm>(SITE_BLANK);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);
  const [tab, setTab] = useState<'design' | 'words' | 'photos' | 'links'>('design');
  const site = useQuery({ queryKey: ['my-site'], refetchOnWindowFocus: false, queryFn: async () => { const [s, d] = await Promise.all([db.from('org_sites').select('*').eq('organization_id', me!.org_id).maybeSingle(), db.from('site_domains').select('host,kind').eq('organization_id', me!.org_id).eq('is_active', true)]); if (s.error) throw s.error; return s.data ? { ...s.data, website_host: d.data?.find((x) => x.kind === 'website')?.host, app_host: d.data?.find((x) => x.kind === 'app')?.host } : null; } });
  const photos = useQuery({ queryKey: ['my-site-photos'], queryFn: async () => { const { data, error } = await db.from('site_photos').select('id,path,caption').eq('organization_id', me!.org_id).eq('is_active', true).order('sort_order').order('created_at'); if (error) throw error; return data as Photo[]; } });

  // The same data a visitor gets, for the preview.
  const live = useQuery({ queryKey: ['site', site.data?.slug], enabled: !!site.data, queryFn: () => rpc<Site | null>('get_public_site', { _key: site.data.slug }) }).data;

  useEffect(() => { if (site.data) { setF(Object.fromEntries(Object.entries(SITE_BLANK).map(([k, v]) => [k, site.data[k] ?? v])) as SiteForm); setDirty(false); } }, [site.data]);
  const set: SetSite = (c) => { setF((x) => ({ ...x, ...c })); setDirty(true); };

  const save = async () => {
    if (f.map_url && !f.map_url.startsWith('https://')) { toast.error(t('site_map_hint')); return; }
    setBusy('save');
    const { error } = await db.from('org_sites').update(siteRow(f)).eq('organization_id', me!.org_id);
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(t('website_saved')); qc.invalidateQueries({ queryKey: ['my-site'] }); qc.invalidateQueries({ queryKey: ['my-context'] }); qc.invalidateQueries({ queryKey: ['site'] });
  };
  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy('photo');
    try {
      for (const file of Array.from(files).slice(0, 10)) {
        const path = `${me!.org_id}/${crypto.randomUUID()}.jpg`;
        const up = await supabase.storage.from('site-photos').upload(path, await shrinkImage(file, 1600), { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        const { error } = await db.from('site_photos').insert({ organization_id: me!.org_id, path });
        if (error) throw error;
      }
      toast.success(t('photos_added'));
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null); photos.refetch();
  };
  const caption = async (p: Photo, v: string) => { if (v !== (p.caption ?? '')) { const { error } = await db.from('site_photos').update({ caption: v.trim() || null }).eq('id', p.id); if (error) toast.error(error.message); else photos.refetch(); } };
  const hide = async (p: Photo) => { const { error } = await db.from('site_photos').update({ is_active: false }).eq('id', p.id); if (error) toast.error(error.message); else photos.refetch(); };

  if (site.isLoading) return <Screen title={t('nav_website')}><Loading /></Screen>;
  if (site.error) return <Screen title={t('nav_website')}><Problem error={site.error} retry={site.refetch} /></Screen>;
  if (!site.data) return <Screen title={t('nav_website')}><Empty title={t('no_website')} text={t('no_website_text')} /></Screen>;
  const links = siteLinks(site.data.slug, site.data);
  const card = 'space-y-5 rounded-tile bg-card p-4 lg:p-6';
  const a = live?.address ?? {};
  const facts = { name: me!.org_name ?? '', town: a.city ?? '', taluka: a.taluka ?? '', courses: (live?.courses ?? []).map((c) => ({ name: c.name, name_mr: c.name_mr })), points: f.highlights };
  const shown = draft(f, { name: me!.org_name ?? '', slug: site.data.slug, phone: live?.phone ?? undefined, logo_url: me!.logo_url, address: a, courses: live?.courses ?? [], branches: live?.branches ?? [], photos: (photos.data ?? []).map((p) => ({ ...p, caption_mr: null })) });
  // The AI's words come into the boxes. Nothing changes on the website until Save.
  const fill = (s: Setup) => {
    set({ ...(s.taglines[0] ? { tagline: s.taglines[0].en, tagline_mr: s.taglines[0].mr } : {}), ...(s.abouts[0] ? { about: s.abouts[0].en, about_mr: s.abouts[0].mr } : {}), ...(s.services[0] ? { services: s.services[0].en, services_mr: s.services[0].mr } : {}), ...(s.hours ? { hours: s.hours.en, hours_mr: s.hours.mr } : {}),
      highlights: [...f.highlights, ...(s.points ?? []).filter((p) => !f.highlights.some((h) => h.en === p.en))].slice(0, 12), ...(s.faqs.length ? { faqs: s.faqs } : {}) });
    return t('ai_words_ready');
  };

  return (
    <Screen title={t('nav_website')} sub={site.data.is_published ? t('website_live') : t('website_not_live')}
      footer={dirty ? <><p className="flex-1 text-[15px] font-semibold">{t('not_saved_yet')}</p><Button onClick={save} disabled={!!busy || f.short_name.trim().length < 2}>{busy === 'save' && <Spin />}{t('save')}</Button></> : undefined}>
      <Choice label={t('nav_website')} value={tab} onChange={setTab} options={(['design', 'words', 'photos', 'links'] as const).map((v) => ({ value: v, label: t(({ design: 'website_design', words: 'words', photos: 'photos', links: 'your_links' } as const)[v]) }))} />
      <div className={cn('grid gap-4', tab !== 'links' && 'xl:grid-cols-[minmax(0,1fr)_minmax(22rem,36%)]')}>
        <div className="min-w-0 space-y-4">
      {tab === 'design' && <section className={card}><p className="text-[15px] text-muted-foreground">{t('choose_design_text')}</p><Designs f={f} set={set} site={shown} /><Colours f={f} set={set} /><TextField className="max-w-md" label={t('app_short_name')} hint={t('app_short_name_hint')} maxLength={12} value={f.short_name} onChange={(e) => set({ short_name: e.target.value })} /></section>}
      {tab === 'words' && <><TellAi facts={{ ...facts, about: f.about, hours: f.hours, services: f.services }} onFill={fill} placeholder={t('tell_ai_words_example')} /><section className={card}><p className="text-[15px] text-muted-foreground">{t('words_text')}</p><SiteWords f={f} set={set} facts={facts} /></section></>}
      {tab === 'photos' && <>
      <section className={card}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{t('photos')}</h2><label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">{busy === 'photo' && <Spin />}{t('add_photos')}<input type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} /></label></div>
        <p className="text-sm text-muted-foreground">{t('photos_text')}</p>
        {photos.data?.length ? <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{photos.data.map((p) => <li key={p.id} className="space-y-1.5"><img src={sitePhoto(p.path)} alt={p.caption ?? ''} loading="lazy" className="aspect-[4/3] w-full rounded-2xl bg-background object-cover" /><input aria-label={t('caption')} placeholder={t('caption')} defaultValue={p.caption ?? ''} onBlur={(e) => caption(p, e.target.value)} className="h-10 w-full rounded-xl bg-background px-3 text-sm" /><button type="button" onClick={() => hide(p)} className="min-h-[40px] text-sm font-semibold text-destructive">{t('hide')}</button></li>)}</ul> : <p className="text-[15px]">{t('no_photos')}</p>}
      </section>
      </>}
      {tab === 'links' && <>
      <section className="grid gap-4 rounded-tile bg-tile-lilac p-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-3"><div><h2 className="text-lg font-bold">{t('your_links')}</h2><dl className="mt-1 text-[15px]">{([['website', links.website], ['partner_portal', links.portal], ['mobile_app', links.app]] as const).map(([k, u]) => <div key={k}><dt className="inline font-semibold">{t(k)}: </dt><dd className="inline break-all">{u}</dd></div>)}</dl></div>
          <div className="flex flex-wrap gap-2"><Button asChild variant="ink"><a href={links.website} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />{t('open_website')}</a></Button>
            <Button variant="secondary" onClick={() => { const a = document.createElement('a'); a.href = (document.getElementById('app-qr') as HTMLCanvasElement).toDataURL(); a.download = 'app-qr.png'; a.click(); }}><Download aria-hidden />{t('save_qr')}</Button></div>
          <p className="text-sm">{t('qr_text')}</p></div>
        <div className="justify-self-start rounded-2xl bg-white p-3"><QRCodeCanvas id="app-qr" value={links.app} size={512} style={{ width: 132, height: 132 }} title={t('qr_title')} /></div>
      </section>
      <section className={card}><h2 className="text-lg font-bold">{t('courses')}</h2><p className="text-[15px] text-muted-foreground">{t('website_courses_text')}</p><Button asChild variant="secondary"><Link to="/batches">{t('open_courses')}</Link></Button></section>
      </>}
        </div>
        {tab !== 'links' && <LivePreview site={shown} />}
      </div>
    </Screen>
  );
};
export default WebsiteSettings;
