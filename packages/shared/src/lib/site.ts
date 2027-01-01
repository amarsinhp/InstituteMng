import { supabase } from '@shared/integrations/supabase/client';
import { AppName, DEV_PORTS, PLATFORM_DOMAIN } from '@shared/config/app';

export interface SiteCourse { id: string; name: string; name_mr: string | null; description: string | null; description_mr: string | null; duration: string | null }
export const TEMPLATES = ['keys', 'desk', 'book', 'campus', 'poster'] as const;
export type Template = (typeof TEMPLATES)[number];
export interface Point { en: string; mr: string }
export interface Faq { q: string; a: string; q_mr: string; a_mr: string }
export interface Site {
  slug: string; published: boolean; name: string; short_name: string; logo_url: string | null; accent: string; template: string; website_host: string | null; app_host: string | null;
  tagline: string | null; tagline_mr: string | null; about: string | null; about_mr: string | null; services: string | null; services_mr: string | null; hours: string | null; hours_mr: string | null;
  phone: string | null; whatsapp: string | null; map_url: string | null; address: Partial<Record<'street' | 'city' | 'taluka' | 'district' | 'state' | 'pincode', string | null>>;
  highlights?: Point[]; faqs?: Faq[];
  branches: { name: string; phone: string | null }[]; courses: SiteCourse[]; photos: { path: string; caption: string | null; caption_mr: string | null }[];
}
// A full address is used as it is: that is a new photo in the preview, before it is saved.
export const sitePhoto = (path: string) => /^(blob|data|https?):/.test(path) ? path : supabase.storage.from('site-photos').getPublicUrl(path).data.publicUrl;

// Live, one address serves all three apps. On your own computer each app has its own port.
const at = (app: AppName) => (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:${DEV_PORTS[app]}` : window.location.origin);

// The three addresses of one institute. Until a domain is bought they open on the address in use now.
export function siteLinks(slug: string | null | undefined, hosts: { website_host?: string | null; app_host?: string | null } = {}) {
  const name = slug ? `/site/${slug}` : '';
  const website = hosts.website_host ? `https://${hosts.website_host}` : PLATFORM_DOMAIN && slug ? `https://${slug}.${PLATFORM_DOMAIN}` : `${at('portal')}${name}`;
  return { website, portal: `${website}/portal`, app: hosts.app_host ? `https://${hosts.app_host}` : PLATFORM_DOMAIN && slug ? `https://${slug}-app.${PLATFORM_DOMAIN}` : `${at('mobile')}${name}/app` };
}
export const adminLink = () => (PLATFORM_DOMAIN ? `https://admin.${PLATFORM_DOMAIN}` : `${at('admin')}/admin`);
