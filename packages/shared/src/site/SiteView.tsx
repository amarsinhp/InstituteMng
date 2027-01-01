import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Loading } from '@shared/components/app/States';
import { accentTokens } from '@shared/lib/color';
import { Site, Template, TEMPLATES } from '@shared/lib/site';
import { About, Contact, Courses, Gallery, Privacy } from './pages';
import { Design, LookContext, useWords } from './words';
import './site.css';

// Only the design in use is downloaded, with its own letters (fonts).
const load = (get: () => Promise<{ default: Design }>) => lazy(async () => { const d = (await get()).default; return { default: ({ site }: { site: Site }) => <Pages site={site} d={d} /> }; });
const DESIGNS: Record<Template, ReturnType<typeof load>> = {
  keys: load(() => import('./templates/keys')), desk: load(() => import('./templates/desk')), book: load(() => import('./templates/book')),
  campus: load(() => import('./templates/campus')), poster: load(() => import('./templates/poster')),
};
export const NAV = [['/', 'site_home'], ['/courses', 'courses'], ['/gallery', 'gallery'], ['/about', 'about_us'], ['/contact', 'contact']] as const;

function Pages({ site, d }: { site: Site; d: Design }) {
  const { t } = useWords(site);
  const nav = NAV.filter(([p]) => p !== '/gallery' || site.photos.length > 0).map(([p, k]) => [p, t(k)] as [string, string]);
  return (
    <LookContext.Provider value={d.look}>
      <a href="#content" className="sr-only focus:not-sr-only focus:block focus:bg-white focus:p-3">{t('skip')}</a>
      <d.Frame site={site} nav={nav}>
        <Routes>
          <Route path="/" element={<d.Home site={site} />} />
          {([['/courses', Courses], ['/gallery', Gallery], ['/about', About], ['/contact', Contact], ['/privacy', Privacy]] as const).map(([p, Page]) => <Route key={p} path={p} element={<div className={d.look.pages}><Page site={site} d={d} /></div>} />)}
          <Route path="*" element={<div className={d.look.pages}><d.Box first title={t('page_not_found')}><Link to="/" className="text-xl font-bold underline">{t('site_home')}</Link></d.Box></div>} />
        </Routes>
      </d.Frame>
    </LookContext.Provider>
  );
}

// The website of one institute in its chosen design. The live website and every preview use this same part.
export function SiteView({ site }: { site: Site }) {
  const { lang } = useWords(site);
  const key = (TEMPLATES as readonly string[]).includes(site.template) ? (site.template as Template) : 'keys';
  const View = DESIGNS[key];
  return (
    <div lang={lang} data-template={key} className="site" style={accentTokens(site.accent, false) as React.CSSProperties}>
      <Suspense fallback={<div className="mx-auto max-w-xl p-6"><Loading /></div>}><View site={site} /></Suspense>
    </div>
  );
}
