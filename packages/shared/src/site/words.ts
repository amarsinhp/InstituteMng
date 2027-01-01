import { createContext, useContext } from 'react';
import { useLang } from '@shared/hooks/useLang';
import { Site, SiteCourse } from '@shared/lib/site';

export interface P { site: Site }
export interface Box { title: string; children: React.ReactNode; first?: boolean; className?: string }
// What each design gives. The five pages are the same; only these parts are different.
export interface Design {
  Frame: (p: P & { nav: [string, string][]; children: React.ReactNode }) => JSX.Element;
  Home: (p: P) => JSX.Element;
  Box: (p: Box) => JSX.Element;
  CourseList: (p: P & { list: SiteCourse[] }) => JSX.Element;
  look: { main: string; plain: string; input: string; photo: string; point: string; lead: string; pages: string };
}
export const LookContext = createContext<Design['look'] | null>(null);
export const useLook = () => useContext(LookContext)!;

// All words of the website in the visitor's language. Empty parts stay empty and are not shown.
// "120 hours, 2 months" is saved once. For a Marathi visitor the usual words are changed.
const IN_MARATHI: [RegExp, string][] = [[/\bhours?\b/gi, 'तास'], [/\b1 months?\b/gi, '1 महिना'], [/\bmonths?\b/gi, 'महिने'], [/\bweeks?\b/gi, 'आठवडे'], [/\bdays?\b/gi, 'दिवस'], [/\b1 years?\b/gi, '1 वर्ष'], [/\byears?\b/gi, 'वर्षे']];

export function useWords(site: Site) {
  const { t, lang, setLang } = useLang();
  const both = (en: string | null | undefined, mr: string | null | undefined) => (lang === 'mr' ? mr || en : en || mr) || '';
  const a = site.address ?? {};
  const about = both(site.about, site.about_mr) || t('about_default', { name: site.name, place: a.city || t('your_town') });
  return {
    t, lang, setLang, both, about,
    short: about.length > 260 ? `${about.slice(0, 260).replace(/\s+\S*$/, '')}...` : about,
    name: (c: SiteCourse) => both(c.name, c.name_mr), text: (c: SiteCourse) => both(c.description, c.description_mr),
    time: (c: SiteCourse) => (!c.duration ? t('ask_duration') : lang === 'mr' ? IN_MARATHI.reduce((x, [a, b]) => x.replace(a, b), c.duration) : c.duration),
    tagline: both(site.tagline, site.tagline_mr) || t('tagline_default', { place: a.city || site.name }),
    services: both(site.services, site.services_mr), hours: both(site.hours, site.hours_mr),
    points: (site.highlights ?? []).map((p) => both(p.en, p.mr)).filter(Boolean),
    faqs: (site.faqs ?? []).map((f) => ({ q: both(f.q, f.q_mr), a: both(f.a, f.a_mr) })).filter((f) => f.q && f.a),
    town: a.city ?? '',
    address: [a.street, a.city, a.taluka && `${t('tal')} ${a.taluka}`, a.district && `${t('dist')} ${a.district}`, a.pincode].filter(Boolean).join(', '),
  };
}
