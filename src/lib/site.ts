import { supabase } from '@/integrations/supabase/client';
import { PLATFORM_DOMAIN } from '@/config/app';

export interface SiteCourse { id: string; name: string; name_mr: string | null; description: string | null; description_mr: string | null; duration: string | null }
export interface Site {
  slug: string; published: boolean; name: string; short_name: string; logo_url: string | null; accent: string; template: 'keys' | 'plain'; website_host: string | null; app_host: string | null;
  tagline: string | null; tagline_mr: string | null; about: string | null; about_mr: string | null; services: string | null; services_mr: string | null; hours: string | null; hours_mr: string | null;
  phone: string | null; whatsapp: string | null; map_url: string | null; address: Partial<Record<'street' | 'city' | 'taluka' | 'district' | 'state' | 'pincode', string | null>>;
  branches: { name: string; phone: string | null }[]; courses: SiteCourse[]; photos: { path: string; caption: string | null; caption_mr: string | null }[];
}
export const sitePhoto = (path: string) => supabase.storage.from('site-photos').getPublicUrl(path).data.publicUrl;

// Links of one institute. Until a domain is bought they open on the address in use now.
export function siteLinks(slug: string, hosts: { website_host?: string | null; app_host?: string | null } = {}) {
  const here = window.location.origin;
  return {
    website: hosts.website_host ? `https://${hosts.website_host}` : PLATFORM_DOMAIN ? `https://${slug}.${PLATFORM_DOMAIN}` : `${here}/site/${slug}`,
    app: hosts.app_host ? `https://${hosts.app_host}` : PLATFORM_DOMAIN ? `https://${slug}-app.${PLATFORM_DOMAIN}` : `${here}/auth`,
  };
}
