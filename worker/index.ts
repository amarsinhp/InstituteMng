// One small program in front of the app, for every institute's address.
// It reads the address, asks the database which institute it is, and gives Google and the phone the right
// title, description, app name, icon and colour. The pages themselves are the same files for everybody.
// Adding an institute needs no new build and no change here.
import { getPlace, Place } from '../src/lib/tenant';
import { brandInitials } from '../src/lib/format';
import { APP_NAME, PLATFORM_DOMAIN } from '../src/config/app';

interface Env { ASSETS: { fetch: (r: Request) => Promise<Response> }; SUPABASE_URL: string; SUPABASE_ANON_KEY: string; PLATFORM_DOMAIN?: string }
interface Site {
  slug: string; published: boolean; name: string; short_name: string; logo_url: string | null; accent: string; website_host?: string | null;
  tagline?: string; about?: string; phone?: string; hours?: string; address?: Record<string, string | null>;
  courses?: { name: string; description: string | null }[]; photos?: { path: string }[];
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hex = (s: string) => (/^#[0-9a-f]{6}$/i.test(s) ? s : '#5430D6');

async function getSite(env: Env, key: string, ctx: { waitUntil: (p: Promise<unknown>) => void }): Promise<Site | null> {
  // Saved for one minute, so 1,000 visitors make one question to the database, and an owner's change shows within a minute.
  const cache = (globalThis as unknown as { caches: { default: Cache } }).caches.default;
  const saved = new Request(`https://site-data.invalid/${encodeURIComponent(key)}`);
  const hit = await cache.match(saved);
  if (hit) return hit.json();
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/get_public_site?_key=${encodeURIComponent(key)}`, { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` } });
  if (!r.ok) throw new Error(`site data ${r.status}`);
  const body = await r.text();
  ctx.waitUntil(cache.put(saved, new Response(body, { headers: { 'Cache-Control': 'max-age=60' } })));
  return JSON.parse(body);
}

function iconSvg(site: Site, square: boolean) {
  const letters = brandInitials(site.short_name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="${square ? 0 : 116}" fill="${hex(site.accent)}"/><text x="256" y="256" dy=".36em" text-anchor="middle" font-family="Poppins,Arial,sans-serif" font-weight="700" font-size="${letters.length > 1 ? 210 : 270}" fill="#fff">${esc(letters)}</text></svg>`;
}

function manifest(site: Site | null, place: Place) {
  const app = place.kind === 'app';
  const base = place.base;
  const icon = (src: string, type: string, sizes: string, purpose = 'any') => ({ src, type, sizes, purpose });
  return {
    id: `${base}/`, name: site?.name ?? APP_NAME, short_name: (site?.short_name ?? APP_NAME).slice(0, 12), start_url: app ? `${base}/dashboard` : `${base}/`, scope: `${base}/`,
    display: app ? 'standalone' : 'browser', background_color: '#EEF0F6', theme_color: site ? hex(site.accent) : '#EEF0F6',
    icons: site ? [icon(`${base}/brand-icon.svg`, 'image/svg+xml', 'any'), icon(`${base}/brand-icon-square.svg`, 'image/svg+xml', 'any', 'maskable')]
      : [icon('/pwa-192x192.png', 'image/png', '192x192'), icon('/pwa-512x512.png', 'image/png', '512x512'), icon('/pwa-maskable-512x512.png', 'image/png', '512x512', 'maskable')],
  };
}

const PAGES: Record<string, string> = { '/': '', '/courses': 'Courses', '/gallery': 'Gallery', '/about': 'About us', '/contact': 'Contact', '/privacy': 'Privacy policy' };

function head(site: Site, path: string, origin: string, env: Env) {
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

declare const HTMLRewriter: new () => { on: (sel: string, h: unknown) => InstanceType<typeof HTMLRewriter>; transform: (r: Response) => Response };

export default {
  async fetch(req: Request, env: Env, ctx: { waitUntil: (p: Promise<unknown>) => void }): Promise<Response> {
    const url = new URL(req.url);
    const place = getPlace(url.hostname, url.pathname, env.PLATFORM_DOMAIN || PLATFORM_DOMAIN);
    const path = (url.pathname.slice(place.base.length) || '/').replace(/(.)\/$/, '$1');
    const key = place.key;

    let site: Site | null = null;
    try { if (key) site = await getSite(env, key, ctx); } catch (e) { console.error(e); }   // The page itself will show "no internet" with a retry.

    const text = (body: string, type: string, age = 300) => new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': `public, max-age=${age}`, 'X-Content-Type-Options': 'nosniff' } });
    if (path === '/manifest.webmanifest') return text(JSON.stringify(manifest(site, place)), 'application/manifest+json');
    if (site && (path === '/brand-icon.svg' || path === '/brand-icon-square.svg')) return text(iconSvg(site, path.includes('square')), 'image/svg+xml');

    const open = place.kind === 'website' && !place.base && !!site?.published;   // only a live website on its own address goes to Google
    if (path === '/robots.txt') return text(open ? `User-agent: *\nAllow: /\nSitemap: ${url.origin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n', 'text/plain');
    if (path === '/sitemap.xml' && open) return text(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(PAGES).filter((p) => p !== '/gallery' || site!.photos?.length).map((p) => `<url><loc>${esc(url.origin + p)}</loc></url>`).join('')}</urlset>`, 'application/xml');
    // A public website and the admin portal must not keep an old copy on the phone.
    if ((place.kind === 'website' || place.kind === 'admin') && !place.base && (path === '/sw.js' || path === '/registerSW.js')) return new Response('Not found', { status: 404 });

    const page = await env.ASSETS.fetch(req);
    if (!(page.headers.get('Content-Type') ?? '').includes('text/html')) return page;

    const h = site && place.kind === 'website' && site.courses ? head(site, path, place.base ? url.origin + place.base : url.origin, env) : null;
    const name = h?.title ?? (place.kind === 'admin' ? `Admin portal | ${APP_NAME}` : site?.name ?? APP_NAME);
    const words: Record<string, string> = { 'og:title': name, 'twitter:title': name, title: name, 'apple-mobile-web-app-title': site?.short_name ?? APP_NAME };
    if (h) Object.assign(words, { description: h.text, 'og:description': h.text, 'twitter:description': h.text });
    if (site) words['theme-color'] = place.kind === 'app' ? hex(site.accent) : '#ffffff';
    // deno-lint-ignore no-explicit-any
    let out = new HTMLRewriter()
      .on('title', { element: (e: any) => e.setInnerContent(name) })
      .on('meta', { element: (e: any) => { const k = e.getAttribute('property') ?? e.getAttribute('name'); if (k && words[k] !== undefined) e.setAttribute('content', words[k]); } })
      .on('link[rel="icon"]', { element: (e: any) => { if (site) e.setAttribute('href', `${place.base}/brand-icon.svg`); } })
      .on('link[rel="manifest"]', { element: (e: any) => { if (place.kind === 'app') e.setAttribute('href', `${place.base}/manifest.webmanifest`); } })
      .on('link[rel="apple-touch-icon"]', { element: (e: any) => { if (site?.logo_url) e.setAttribute('href', site.logo_url); } })
      .on('head', { element: (e: any) => { if (h) e.append(h.tags, { html: true }); if (!open) e.append('<meta name="robots" content="noindex">', { html: true }); } })
      .transform(page);
    if (place.kind === 'website' && ((site === null && !!key) || !(path in PAGES))) out = new Response(out.body, { status: 404, headers: out.headers });
    out = new Response(out.body, out);
    out.headers.set('Cache-Control', 'no-cache');
    out.headers.set('X-Content-Type-Options', 'nosniff');
    out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    out.headers.set('X-Frame-Options', 'SAMEORIGIN');
    return out;
  },
};
