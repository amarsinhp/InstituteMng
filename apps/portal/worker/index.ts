// The front door of the whole platform, and the program of the partner portal and the public websites.
// It reads the address. Admin and mobile app addresses go to their own programs, which are put live separately.
// For a website it asks the database which institute it is, and gives Google the right title and description.
// Adding an institute needs no new build and no change here.
import { getPlace } from '../../../packages/shared/src/lib/tenant';
import { APP_NAME, PLATFORM_DOMAIN } from '../../../packages/shared/src/config/app';
import { BaseEnv, Context, esc, file, Files, getSite, iconSvg, safe, setHead, Site, text } from '../../../packages/shared/worker/site';

interface Env extends BaseEnv { ADMIN: Files; MOBILE: Files }

const PAGES: Record<string, string> = { '/': '', '/courses': 'Courses', '/gallery': 'Gallery', '/about': 'About us', '/contact': 'Contact', '/privacy': 'Privacy policy' };

function head(site: Site, path: string, origin: string, env: BaseEnv) {
  const place = site.address?.city ?? '';
  const title = PAGES[path] ? `${PAGES[path]} | ${site.name}` : [site.name, place].filter(Boolean).join(', ');
  const text = (site.about || site.tagline || `Computer courses at ${title}`).replace(/\s+/g, ' ').slice(0, 155);
  const image = site.photos?.[0] ? `${env.SUPABASE_URL}/storage/v1/object/public/site-photos/${site.photos[0].path}` : site.logo_url;
  const a = site.address ?? {};
  const data = {
    '@context': 'https://schema.org', '@type': 'EducationalOrganization', name: site.name, url: `${origin}/`, telephone: site.phone, description: site.about || site.tagline, logo: site.logo_url ?? undefined, image: image ?? undefined,
    address: { '@type': 'PostalAddress', streetAddress: a.street ?? undefined, addressLocality: a.city ?? undefined, addressRegion: a.state ?? undefined, postalCode: a.pincode ?? undefined, addressCountry: 'IN' },
    hasOfferCatalog: site.courses?.length ? { '@type': 'OfferCatalog', name: 'Courses', itemListElement: site.courses.map((c) => ({ '@type': 'Course', name: c.name, description: c.description || c.name, provider: { '@type': 'EducationalOrganization', name: site.name } })) } : undefined,
  };
  return { title, text, tags: `<link rel="canonical" href="${esc(origin + path)}"><meta property="og:url" content="${esc(origin + path)}">${image ? `<meta property="og:image" content="${esc(image)}">` : ''}<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` };
}

export default {
  async fetch(req: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(req.url);
    const place = getPlace(url.hostname, url.pathname, env.PLATFORM_DOMAIN || PLATFORM_DOMAIN);
    if (place.kind === 'admin' || url.pathname.startsWith('/_admin/')) return env.ADMIN.fetch(req);
    if (place.kind === 'app' || url.pathname.startsWith('/_mobile/')) return env.MOBILE.fetch(req);

    const path = (url.pathname.slice(place.base.length) || '/').replace(/(.)\/$/, '$1');
    let site: Site | null = null;
    try { if (place.key) site = await getSite(env, place.key, ctx); } catch (e) { console.error(e); }   // The page itself will show "no internet" with a retry.

    if (site && path === '/brand-icon.svg') return text(iconSvg(site, false), 'image/svg+xml');
    const open = place.kind === 'website' && !place.base && !!site?.published;   // only a live website on its own address goes to Google
    if (path === '/robots.txt') return text(open ? `User-agent: *\nAllow: /\nSitemap: ${url.origin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n', 'text/plain');
    if (path === '/sitemap.xml' && open) return text(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(PAGES).filter((p) => p !== '/gallery' || site!.photos?.length).map((p) => `<url><loc>${esc(url.origin + p)}</loc></url>`).join('')}</urlset>`, 'application/xml');
    if (path === '/sw.js' || path === '/registerSW.js') return new Response('Not found', { status: 404 });   // only the mobile app works without internet

    const got = await file(req, env.ASSETS);
    if (got.file) return got.file;
    const h = site && place.kind === 'website' && site.courses ? head(site, path, place.base ? url.origin + place.base : url.origin, env) : null;
    const out = setHead(got.page!, {
      title: h?.title ?? site?.name ?? APP_NAME,
      meta: { ...(h ? { description: h.text, 'og:description': h.text, 'twitter:description': h.text } : {}), ...(site ? { 'theme-color': '#ffffff', 'apple-mobile-web-app-title': site.short_name } : {}) },
      links: { icon: site ? `${place.base}/brand-icon.svg` : undefined, 'apple-touch-icon': site?.logo_url ?? undefined },
      add: (h?.tags ?? '') + (open ? '' : '<meta name="robots" content="noindex">'),
    });
    const missing = place.kind === 'website' && ((site === null && !!place.key) || !(path in PAGES));
    return safe(missing ? new Response(out.body, { status: 404, headers: out.headers }) : out);
  },
};
