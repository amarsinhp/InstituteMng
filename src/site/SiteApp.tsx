import '@fontsource-variable/baloo-2';
import '@fontsource-variable/anek-devanagari';
import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loading, Problem, Empty } from '@/components/app/States';
import { useLang } from '@/hooks/useLang';
import { accentTokens } from '@/lib/color';
import { brandInitials } from '@/lib/format';
import { rpc } from '@/lib/rpc';
import { Site, siteLinks } from '@/lib/site';
import { cn } from '@/lib/utils';
import { About, Contact, Courses, Gallery, HomePage, Privacy } from './pages';

// One website program for every institute. All words, courses, photos and colours come from the database.
const SiteApp = ({ siteKey }: { siteKey: string }) => {
  const { t, lang, setLang } = useLang();
  const { pathname } = useLocation();
  const { data: site, error, isLoading, refetch } = useQuery({ queryKey: ['site', siteKey], queryFn: () => rpc<Site | null>('get_public_site', { _key: siteKey }, { offline: true }) });

  // The public website is always light, with the institute's own colour.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark'); root.classList.add('light');
    Object.entries(accentTokens(site?.accent || '#5430D6', false)).forEach(([k, v]) => root.style.setProperty(k, v));
  }, [site?.accent]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  const pages = [['/', t('site_home')], ['/courses', t('courses')], ['/gallery', t('gallery')], ['/about', t('about_us')], ['/contact', t('contact')]] as const;
  const page = pathname === '/privacy' ? t('privacy') : pages.find(([p]) => p === pathname)?.[1];
  useEffect(() => { if (site) document.title = pathname === '/' ? [site.name, site.address?.city].filter(Boolean).join(', ') : `${page ?? t('page_not_found')} | ${site.name}`; }, [site, page, pathname, t]);

  if (isLoading) return <main className="mx-auto max-w-xl p-6"><Loading /></main>;
  if (error) return <main className="mx-auto max-w-xl p-6"><Problem error={error} retry={refetch} /></main>;
  if (!site) return <main className="mx-auto max-w-xl p-6"><Empty title={t('site_not_found')} text={t('site_not_found_text')} /></main>;
  if (!site.courses) return <main className="mx-auto max-w-xl p-6"><Empty title={site.name} text={t('site_soon')} /></main>;

  const keys = site.template === 'keys';
  const shown = pages.filter(([p]) => p !== '/gallery' || site.photos.length > 0);
  const raised = 'rounded-[0.875rem] bg-white font-bold shadow-[0_5px_0_hsl(228_24%_74%)] active:translate-y-1 active:shadow-[0_1px_0_hsl(228_24%_74%)]';

  return (
    <div data-template={site.template} className={cn('min-h-screen text-foreground', keys ? 'bg-[#E4E7F1] font-keys' : 'bg-[#FAF8FB] font-plain')}>
      <a href="#content" className="sr-only focus:not-sr-only focus:block focus:p-3">{t('skip')}</a>
      {!site.published && <p className="bg-foreground px-4 py-2 text-center text-sm font-semibold text-background">{t('site_preview')}</p>}
      <header className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4">
        <Link to="/" className="mr-auto flex items-center gap-3 text-xl font-bold leading-tight sm:text-2xl">
          {site.logo_url ? <img src={site.logo_url} alt="" className="h-11 w-11 rounded-xl bg-white object-contain" /> : <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-lg text-primary-foreground">{brandInitials(site.short_name)}</span>}
          {site.name}
        </Link>
        <div className="flex items-center gap-2 md:order-last">
          <button type="button" lang={lang === 'en' ? 'mr' : 'en'} className="min-h-[44px] px-2 text-lg font-semibold" onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}>{lang === 'en' ? 'मराठी' : 'English'}</button>
          <a href={siteLinks(site.slug, site).portal} className={cn('flex min-h-[44px] items-center px-4 text-lg', keys ? raised : 'font-semibold text-primary underline underline-offset-4')}>{t('login')}</a>
        </div>
        <nav aria-label={t('main_menu')} className="-mx-1 flex w-full flex-wrap gap-x-1 md:w-auto">
          {shown.map(([p, label]) => <NavLink key={p} to={p} end className={({ isActive }) => cn('flex min-h-[44px] shrink-0 items-center px-1.5 text-base font-semibold sm:px-2 sm:text-[17px]', isActive ? 'text-primary underline decoration-[3px] underline-offset-8' : '')}>{label}</NavLink>)}
        </nav>
      </header>
      <main id="content">
        <Routes>
          <Route path="/" element={<HomePage site={site} />} />
          <Route path="/courses" element={<Courses site={site} />} />
          <Route path="/gallery" element={<Gallery site={site} />} />
          <Route path="/about" element={<About site={site} />} />
          <Route path="/contact" element={<Contact site={site} />} />
          <Route path="/privacy" element={<Privacy site={site} />} />
          <Route path="*" element={<div className="mx-auto max-w-xl px-5 py-20"><h1 className="text-4xl font-bold">{t('page_not_found')}</h1><Link to="/" className="mt-4 inline-block text-lg font-semibold text-primary underline">{t('site_home')}</Link></div>} />
        </Routes>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-7 gap-y-1 px-5 py-8 text-[17px] font-semibold"><span className="mr-auto">{[site.name, site.address?.city].filter(Boolean).join(', ')}</span><Link to="/contact" className="py-1.5">{t('contact')}</Link><Link to="/privacy" className="py-1.5">{t('privacy')}</Link></footer>
    </div>
  );
};
export default SiteApp;
