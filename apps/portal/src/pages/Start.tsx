import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { TextField } from '@shared/components/app/Field';
import { Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { useLang } from '@shared/hooks/useLang';
import { rpc } from '@shared/lib/rpc';
import { adminLink, siteLinks } from '@shared/lib/site';
import { APP_NAME, PLATFORM_DOMAIN } from '@shared/config/app';

// First page of our own address. Institutes normally never see it, because each has its own address.
const Start = () => {
  const { t, lang, setLang } = useLang();
  const [slug, setSlug] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [found, setFound] = useState<{ name: string; slug: string; website_host: string | null; app_host: string | null } | null>(null);
  const find = async () => {
    setBusy(true); setError(''); setFound(null);
    try { const r = await rpc<typeof found>('get_public_site', { _key: slug }); if (r) setFound(r); else setError(t('start_not_found')); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const links = found ? siteLinks(found.slug, found) : null;
  const plain = siteLinks(null);

  return (
    <main className="min-h-screen bg-background p-3.5 md:py-12">
      <div className="mx-auto max-w-5xl space-y-2.5">
        <header className="flex items-center justify-between px-1 pb-2"><h1 className="text-2xl font-bold">{APP_NAME}</h1><button type="button" className="min-h-[44px] px-2 text-base font-semibold" onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}>{lang === 'en' ? 'मराठी' : 'English'}</button></header>
        <div className="grid gap-2.5 md:grid-cols-3">
          <section className="flex flex-col justify-between gap-6 rounded-tile bg-primary p-5 text-primary-foreground md:col-span-2">
            <div><h2 className="text-[26px] font-bold leading-tight">{t('partner_portal')}</h2><p className="mt-1 text-base font-medium">{t('start_portal_text')}</p></div>
            <Button asChild size="lg" className="self-start bg-card text-foreground hover:bg-card/90"><a href={plain.portal}>{t('login')}</a></Button>
          </section>
          <section className="flex flex-col justify-between gap-6 rounded-tile bg-tile-lime p-5">
            <div><h2 className="text-xl font-bold">{t('mobile_app')}</h2><p className="mt-1 text-[15px] font-medium">{t('start_app_text')}</p></div>
            <Button asChild variant="ink" className="self-start"><a href={plain.app}>{t('open')}</a></Button>
          </section>
          <section className="space-y-3 rounded-tile bg-card p-5 md:col-span-2">
            <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (slug.length > 2 && !busy) find(); }}>
              <TextField className="min-w-[12rem] flex-1" label={t('start_find')} placeholder="aptech" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().trim())} error={error || undefined} />
              <Button type="submit" variant="ink" className="h-12" disabled={busy || slug.length < 3}>{busy && <Spin />}{t('find')}</Button>
            </form>
            {found && links && <div className="rounded-2xl bg-background p-4"><p className="mb-3 text-lg font-bold">{found.name}</p><div className="flex flex-wrap gap-2">
              {([['website', links.website], ['partner_portal', links.portal], ['mobile_app', links.app]] as const).map(([k, u]) => <Button key={k} asChild variant="secondary"><a href={u} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />{t(k)}</a></Button>)}</div></div>}
          </section>
          <div className="grid gap-2.5">
            <Link to="/register" className="flex min-h-[60px] items-center rounded-tile bg-tile-lilac px-5 text-base font-semibold">{t('new_institute')}</Link>
            {!PLATFORM_DOMAIN && <a href={adminLink()} className="flex min-h-[60px] items-center rounded-tile bg-foreground px-5 text-base font-semibold text-background">{t('admin_portal')}</a>}
          </div>
        </div>
      </div>
    </main>
  );
};
export default Start;
