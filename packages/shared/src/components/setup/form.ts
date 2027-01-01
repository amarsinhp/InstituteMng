import type { Faq, Point, Site, SiteCourse } from '@shared/lib/site';

export const SITE_BLANK = { short_name: '', template: 'keys', accent: '#5430D6', tagline: '', tagline_mr: '', about: '', about_mr: '', services: '', services_mr: '', hours: '', hours_mr: '', public_phone: '', whatsapp: '', map_url: '', highlights: [] as Point[], faqs: [] as Faq[] };
export type SiteForm = typeof SITE_BLANK;
export type SetSite = (change: Partial<SiteForm>) => void;
// Every colour here is dark enough for white text.
export const COLOURS = ['#5430D6', '#1C4FC4', '#0B6B62', '#1F6B2E', '#B3164B', '#B0106B', '#9A3412', '#334155'];
// Courses with these names show on a website only after the platform owner checks the centre code.
export const needsCode = (name: string) => /(ms[ -]?cit|klic|mkcl|gcc[ -]?tbc|csms|sarthi)/i.test(name);

// Empty text is saved as empty, so that part does not show on the website.
export const siteRow = (f: SiteForm) => Object.fromEntries(Object.entries(f).map(([k, v]) => {
  if (typeof v === 'string') return [k, v.trim() || null];
  return [k, k === 'faqs' ? (v as Faq[]).filter((q) => (q.q.trim() && q.a.trim()) || (q.q_mr.trim() && q.a_mr.trim())) : v];
}));

// What the website will look like with the words on the screen, before anything is saved.
export function draft(f: SiteForm, o: { name: string; slug?: string; phone?: string; logo_url?: string | null; address: Site['address']; courses: SiteCourse[]; photos?: Site['photos']; branches?: Site['branches'] }): Site {
  return { ...f, slug: o.slug || '', published: true, name: o.name || '...', logo_url: o.logo_url ?? null, website_host: null, app_host: null, short_name: f.short_name || o.name || 'A', phone: f.public_phone || o.phone || null, whatsapp: f.whatsapp || null, map_url: f.map_url || null, address: o.address, branches: o.branches ?? [], courses: o.courses, photos: o.photos ?? [], faqs: siteRow(f).faqs as Faq[] };
}
