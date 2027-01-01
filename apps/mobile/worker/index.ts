// In front of the mobile app. It gives the phone the institute's own app name, icon and colour.
// The app itself is the same files for every institute, so a new institute needs no new build.
import { getPlace } from '../../../packages/shared/src/lib/tenant';
import { APP_NAME, PLATFORM_DOMAIN } from '../../../packages/shared/src/config/app';
import { BaseEnv, Context, file, getSite, hex, iconSvg, safe, setHead, Site, text } from '../../../packages/shared/worker/site';

const FILES = '/_mobile';

function manifest(site: Site | null, base: string) {
  const icon = (src: string, type: string, sizes: string, purpose = 'any') => ({ src, type, sizes, purpose });
  return {
    id: `${base}/`, name: site?.name ?? APP_NAME, short_name: (site?.short_name ?? APP_NAME).slice(0, 12), start_url: `${base}/dashboard`, scope: `${base}/`,
    display: 'standalone', orientation: 'portrait', background_color: '#EEF0F6', theme_color: site ? hex(site.accent) : '#EEF0F6',
    icons: site ? [icon(`${base}/brand-icon.svg`, 'image/svg+xml', 'any'), icon(`${base}/brand-icon-square.svg`, 'image/svg+xml', 'any', 'maskable')]
      : [icon(`${FILES}/pwa-192x192.png`, 'image/png', '192x192'), icon(`${FILES}/pwa-512x512.png`, 'image/png', '512x512'), icon(`${FILES}/pwa-maskable-512x512.png`, 'image/png', '512x512', 'maskable')],
  };
}

export default {
  async fetch(req: Request, env: BaseEnv, ctx: Context): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith(`${FILES}/`)) {
      const got = await file(req, env.ASSETS, FILES);
      const r = got.file ?? safe(got.page!);
      if (url.pathname !== `${FILES}/sw.js`) return r;
      // The program for "no internet" is kept beside the files, and may look after the app's address.
      const sw = new Response(r.body, r); sw.headers.set('Service-Worker-Allowed', '/'); sw.headers.set('Cache-Control', 'no-cache');
      return sw;
    }
    const place = getPlace(url.hostname, url.pathname, env.PLATFORM_DOMAIN || PLATFORM_DOMAIN);
    const base = place.kind === 'app' ? place.base : '', path = url.pathname.slice(base.length);
    let site: Site | null = null;
    try { if (place.key) site = await getSite(env, place.key, ctx); } catch (e) { console.error(e); }

    if (path === '/manifest.webmanifest') return text(JSON.stringify(manifest(site, base)), 'application/manifest+json');
    if (site && (path === '/brand-icon.svg' || path === '/brand-icon-square.svg')) return text(iconSvg(site, path.includes('square')), 'image/svg+xml');
    if (path === '/robots.txt') return text('User-agent: *\nDisallow: /\n', 'text/plain');

    const got = await file(req, env.ASSETS);
    if (got.file) return got.file;
    return safe(setHead(got.page!, {
      title: site?.short_name ?? APP_NAME, meta: { 'apple-mobile-web-app-title': site?.short_name ?? APP_NAME, ...(site ? { 'theme-color': hex(site.accent) } : {}) },
      links: { manifest: `${base}/manifest.webmanifest`, icon: site ? `${base}/brand-icon.svg` : undefined, 'apple-touch-icon': site?.logo_url ?? undefined },
      add: '<meta name="robots" content="noindex">',
    }));
  },
};
