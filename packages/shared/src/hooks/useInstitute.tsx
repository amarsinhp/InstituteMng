import { createContext, useContext, useEffect, ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@shared/hooks/useAuth';
import { useTheme } from '@shared/hooks/useTheme';
import { rpc } from '@shared/lib/rpc';
import { applyAccent } from '@shared/lib/color';
import { place } from '@shared/lib/place';
import { siteLinks } from '@shared/lib/site';
import { useLang } from '@shared/hooks/useLang';
import { APP_NAME } from '@shared/config/app';

export type Role = 'org_admin' | 'manager' | 'staff' | 'teacher' | 'student' | 'parent' | 'user';
export interface InstituteContext {
  name: string | null; org_id: string | null; role: Role | null; org_name: string | null; logo_url: string | null; status: string | null; receipt_prefix: string | null;
  phone: string | null; slug: string | null; accent: string | null; short_name: string | null; is_super_admin: boolean;
}
interface Brand { slug: string; name: string; short_name: string; accent: string; logo_url: string | null; website_host: string | null; app_host: string | null }
interface Value { me: InstituteContext | undefined; loading: boolean; error: Error | null; retry: () => void; isOffice: boolean; isManager: boolean; brand: Brand | null; links: ReturnType<typeof siteLinks> }

const Ctx = createContext<Value | undefined>(undefined);

// Who is logged in, in which institute, with which role. It only decides what to show.
// The database checks every read and write again.
export function InstituteProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const me = useQuery({ queryKey: ['my-context', user?.id], enabled: !!user, queryFn: () => rpc<InstituteContext>('my_context', {}, { offline: true }) });

  const { t } = useLang();
  // With the institute's name in the address, its logo and colour show even before login.
  const key = place.key ?? me.data?.slug ?? null;
  const brand = useQuery({ queryKey: ['brand', key, user?.id], enabled: !!key, staleTime: Infinity, queryFn: () => rpc<Brand | null>('get_public_site', { _key: key }, { offline: true }) });

  const accent = me.data?.accent ?? brand.data?.accent;
  useEffect(() => { applyAccent(accent, resolvedTheme === 'dark'); }, [accent, resolvedTheme]);

  const title = place.kind === 'app' ? brand.data?.short_name ?? me.data?.short_name : brand.data?.name ?? me.data?.org_name;
  useEffect(() => { document.title = [title || APP_NAME, place.kind === 'portal' && t('partner_portal')].filter(Boolean).join(' | '); }, [title, t]);

  const role = me.data?.role;
  return (
    <Ctx.Provider value={{
      me: me.data, loading: !!user && me.isLoading, error: me.error as Error | null, retry: () => me.refetch(), brand: brand.data ?? null, links: siteLinks(me.data?.slug ?? brand.data?.slug, me.data?.slug === brand.data?.slug ? brand.data ?? {} : {}),
      isOffice: role === 'org_admin' || role === 'manager' || role === 'staff', isManager: role === 'org_admin' || role === 'manager',
    }}>{children}</Ctx.Provider>
  );
}

export function useInstitute() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useInstitute must be used within an InstituteProvider');
  return c;
}
