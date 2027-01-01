// Used by the small Cloudflare programs in front of the portal and the mobile app.
import { brandInitials } from '../src/lib/format';

export interface Files { fetch: (r: Request) => Promise<Response> }
export interface BaseEnv { ASSETS: Files; SUPABASE_URL: string; SUPABASE_ANON_KEY: string; PLATFORM_DOMAIN?: string }
export interface Context { waitUntil: (p: Promise<unknown>) => void }
export interface Site {
  slug: string; published: boolean; name: string; short_name: string; logo_url: string | null; accent: string; website_host?: string | null;
  tagline?: string; about?: string; phone?: string; hours?: string; address?: Record<string, string | null>;
  courses?: { name: string; description: string | null }[]; photos?: { path: string }[];
}

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const hex = (s: string) => (/^#[0-9a-f]{6}$/i.test(s) ? s : '#5430D6');

export async function getSite(env: BaseEnv, key: string, ctx: Context): Promise<Site | null> {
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

export function iconSvg(site: Site, square: boolean) {
  const letters = brandInitials(site.short_name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="${square ? 0 : 116}" fill="${hex(site.accent)}"/><text x="256" y="256" dy=".36em" text-anchor="middle" font-family="Poppins,Arial,sans-serif" font-weight="700" font-size="${letters.length > 1 ? 210 : 270}" fill="#fff">${esc(letters)}</text></svg>`;
}

export const text = (body: string, type: string, age = 300) => new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': `public, max-age=${age}`, 'X-Content-Type-Options': 'nosniff' } });

// Gives a file of the app. Any other address gets the app's page. An old file that is gone is "not found", not a page.
export async function file(req: Request, files: Files, prefix = ''): Promise<{ file?: Response; page?: Response }> {
  const url = new URL(req.url);
  if (prefix && url.pathname.startsWith(`${prefix}/`)) url.pathname = url.pathname.slice(prefix.length);
  if (url.pathname === '/index.html') url.pathname = '/';   // otherwise the file server answers with a move to "/", which is the portal's page
  const r = await files.fetch(new Request(url, req));
  const html = (r.headers.get('Content-Type') ?? '').includes('text/html');
  if (html && /^\/assets\//.test(url.pathname)) return { file: new Response('Not found', { status: 404 }) };
  return html ? { page: r } : { file: r };
}
export function safe(page: Response) {
  const out = new Response(page.body, page);
  out.headers.set('Cache-Control', 'no-cache');
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  out.headers.set('X-Frame-Options', 'SAMEORIGIN');
  return out;
}

// Changes words and links in the head of the page.
declare const HTMLRewriter: new () => { on: (sel: string, h: unknown) => InstanceType<typeof HTMLRewriter>; transform: (r: Response) => Response };
export function setHead(page: Response, o: { title: string; meta: Record<string, string>; links?: Record<string, string | undefined>; add?: string }) {
  const words: Record<string, string> = { 'og:title': o.title, 'twitter:title': o.title, title: o.title, ...o.meta };
  // deno-lint-ignore no-explicit-any
  let r = new HTMLRewriter().on('title', { element: (e: any) => e.setInnerContent(o.title) })
    // deno-lint-ignore no-explicit-any
    .on('meta', { element: (e: any) => { const k = e.getAttribute('property') ?? e.getAttribute('name'); if (k && words[k] !== undefined) e.setAttribute('content', words[k]); } });
  // deno-lint-ignore no-explicit-any
  for (const [rel, href] of Object.entries(o.links ?? {})) if (href) r = r.on(`link[rel="${rel}"]`, { element: (e: any) => e.setAttribute('href', href) });
  // deno-lint-ignore no-explicit-any
  if (o.add) r = r.on('head', { element: (e: any) => e.append(o.add, { html: true }) });
  return r.transform(page);
}
