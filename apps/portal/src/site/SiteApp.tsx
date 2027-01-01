import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loading, Problem, Empty } from '@shared/components/app/States';
import { useLang } from '@shared/hooks/useLang';
import { accentTokens } from '@shared/lib/color';
import { rpc } from '@shared/lib/rpc';
import { Site } from '@shared/lib/site';
import { NAV, SiteView } from '@shared/site/SiteView';

// One website program for every institute. All words, courses, photos, colours and the design come from the database.
const SiteApp = ({ siteKey }: { siteKey: string }) => {
  const { t } = useLang();
  const { pathname } = useLocation();
  const { data: site, error, isLoading, refetch } = useQuery({ queryKey: ['site', siteKey], queryFn: () => rpc<Site | null>('get_public_site', { _key: siteKey }, { offline: true }) });

  // The public website is always light, with the institute's own colour.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark'); root.classList.add('light');
    Object.entries(accentTokens(site?.accent || '#5430D6', false)).forEach(([k, v]) => root.style.setProperty(k, v));
  }, [site?.accent]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const label = pathname === '/privacy' ? 'privacy' : NAV.find(([p]) => p === pathname)?.[1] ?? 'page_not_found';
  useEffect(() => { if (site) document.title = pathname === '/' ? [site.name, site.address?.city].filter(Boolean).join(', ') : `${t(label)} | ${site.name}`; }, [site, label, pathname, t]);

  if (isLoading) return <main className="mx-auto max-w-xl p-6"><Loading /></main>;
  if (error) return <main className="mx-auto max-w-xl p-6"><Problem error={error} retry={refetch} /></main>;
  if (!site) return <main className="mx-auto max-w-xl p-6"><Empty title={t('site_not_found')} text={t('site_not_found_text')} /></main>;
  if (!site.courses) return <main className="mx-auto max-w-xl p-6"><Empty title={site.name} text={t('site_soon')} /></main>;
  return <>{!site.published && <p className="bg-foreground px-4 py-2 text-center text-sm font-semibold text-background">{t('site_preview')}</p>}<SiteView site={site} /></>;
};
export default SiteApp;
