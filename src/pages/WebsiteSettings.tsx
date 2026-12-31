import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'sonner';
import { Download, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Screen } from '@/components/app/Screen';
import { Empty, Loading, Problem, Spin } from '@/components/app/States';
import { SITE_BLANK, SiteForm, SiteLook, siteRow, SiteText } from '@/components/app/SiteFields';
import { Button } from '@/components/ui/button';
import { useInstitute } from '@/hooks/useInstitute';
import { useLang } from '@/hooks/useLang';
import { supabase } from '@/integrations/supabase/client';
import { db } from '@/lib/rpc';
import { shrinkImage } from '@/lib/photo';
import { siteLinks, sitePhoto } from '@/lib/site';

interface Photo { id: string; path: string; caption: string | null }

const WebsiteSettings = () => {
  const { t } = useLang();
  const { me } = useInstitute();
  const qc = useQueryClient();
  const [f, setF] = useState<SiteForm>(SITE_BLANK);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);
  const site = useQuery({ queryKey: ['my-site'], refetchOnWindowFocus: false, queryFn: async () => { const [s, d] = await Promise.all([db.from('org_sites').select('*').eq('organization_id', me!.org_id).maybeSingle(), db.from('site_domains').select('host,kind').eq('organization_id', me!.org_id).eq('is_active', true)]); if (s.error) throw s.error; return s.data ? { ...s.data, website_host: d.data?.find((x) => x.kind === 'website')?.host, app_host: d.data?.find((x) => x.kind === 'app')?.host } : null; } });
  const photos = useQuery({ queryKey: ['my-site-photos'], queryFn: async () => { const { data, error } = await db.from('site_photos').select('id,path,caption').eq('organization_id', me!.org_id).eq('is_active', true).order('sort_order').order('created_at'); if (error) throw error; return data as Photo[]; } });

  useEffect(() => { if (site.data) { setF(Object.fromEntries(Object.keys(SITE_BLANK).map((k) => [k, site.data[k] ?? ''])) as SiteForm); setDirty(false); } }, [site.data]);
  const set = (k: keyof SiteForm, v: string) => { setF((x) => ({ ...x, [k]: v })); setDirty(true); };

  const save = async () => {
    if (f.map_url && !f.map_url.startsWith('https://')) { toast.error(t('site_map_hint')); return; }
    setBusy('save');
    const { error } = await db.from('org_sites').update(siteRow(f)).eq('organization_id', me!.org_id);
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(t('website_saved')); qc.invalidateQueries({ queryKey: ['my-site'] }); qc.invalidateQueries({ queryKey: ['my-context'] });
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
  const card = 'space-y-4 rounded-tile bg-card p-4';

  return (
    <Screen title={t('nav_website')} sub={site.data.is_published ? t('website_live') : t('website_not_live')} wide
      footer={dirty ? <><p className="flex-1 text-[15px] font-semibold">{t('not_saved_yet')}</p><Button onClick={save} disabled={!!busy || f.short_name.trim().length < 2}>{busy === 'save' && <Spin />}{t('save')}</Button></> : undefined}>
      <section className="grid gap-4 rounded-tile bg-tile-lilac p-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-3"><div><h2 className="text-lg font-bold">{t('your_links')}</h2><dl className="mt-1 text-[15px]">{([['website', links.website], ['partner_portal', links.portal], ['mobile_app', links.app]] as const).map(([k, u]) => <div key={k}><dt className="inline font-semibold">{t(k)}: </dt><dd className="inline break-all">{u}</dd></div>)}</dl></div>
          <div className="flex flex-wrap gap-2"><Button asChild variant="ink"><a href={links.website} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />{t('open_website')}</a></Button>
            <Button variant="secondary" onClick={() => { const a = document.createElement('a'); a.href = (document.getElementById('app-qr') as HTMLCanvasElement).toDataURL(); a.download = 'app-qr.png'; a.click(); }}><Download aria-hidden />{t('save_qr')}</Button></div>
          <p className="text-sm">{t('qr_text')}</p></div>
        <div className="justify-self-start rounded-2xl bg-white p-3"><QRCodeCanvas id="app-qr" value={links.app} size={512} style={{ width: 132, height: 132 }} title={t('qr_title')} /></div>
      </section>
      <section className={card}><h2 className="text-lg font-bold">{t('look')}</h2><SiteLook f={f} set={set} /></section>
      <section className={card}><h2 className="text-lg font-bold">{t('words')}</h2><p className="text-[15px] text-muted-foreground">{t('words_text')}</p><SiteText f={f} set={set} /></section>
      <section className={card}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{t('photos')}</h2><label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground focus-within:outline focus-within:outline-[3px] focus-within:outline-ring">{busy === 'photo' && <Spin />}{t('add_photos')}<input type="file" accept="image/*" multiple className="sr-only" disabled={!!busy} onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} /></label></div>
        <p className="text-sm text-muted-foreground">{t('photos_text')}</p>
        {photos.data?.length ? <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{photos.data.map((p) => <li key={p.id} className="space-y-1.5"><img src={sitePhoto(p.path)} alt={p.caption ?? ''} loading="lazy" className="aspect-[4/3] w-full rounded-2xl bg-background object-cover" /><input aria-label={t('caption')} placeholder={t('caption')} defaultValue={p.caption ?? ''} onBlur={(e) => caption(p, e.target.value)} className="h-10 w-full rounded-xl bg-background px-3 text-sm" /><button type="button" onClick={() => hide(p)} className="min-h-[40px] text-sm font-semibold text-destructive">{t('hide')}</button></li>)}</ul> : <p className="text-[15px]">{t('no_photos')}</p>}
      </section>
      <section className={card}><h2 className="text-lg font-bold">{t('courses')}</h2><p className="text-[15px] text-muted-foreground">{t('website_courses_text')}</p><Button asChild variant="secondary"><Link to="/batches">{t('open_courses')}</Link></Button></section>
    </Screen>
  );
};
export default WebsiteSettings;
