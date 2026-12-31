import { createContext, useContext, useEffect, ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { rpc } from '@/lib/rpc';
import { applyAccent } from '@/lib/color';
import { getPlace } from '@/lib/tenant';

export type Role = 'org_admin' | 'manager' | 'staff' | 'teacher' | 'student' | 'parent' | 'user';
export interface InstituteContext {
  name: string | null; org_id: string | null; role: Role | null; org_name: string | null; logo_url: string | null; status: string | null; receipt_prefix: string | null;
  phone: string | null; slug: string | null; accent: string | null; short_name: string | null; is_super_admin: boolean;
}
interface Value { me: InstituteContext | undefined; loading: boolean; error: Error | null; retry: () => void; isOffice: boolean; isManager: boolean; brand: { name: string; accent: string; logo_url: string | null } | null }

const Ctx = createContext<Value | undefined>(undefined);

// Who is logged in, in which institute, with which role. It only decides what to show.
// The database checks every read and write again.
export function InstituteProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const me = useQuery({ queryKey: ['my-context', user?.id], enabled: !!user, queryFn: () => rpc<InstituteContext>('my_context', {}, { offline: true }) });

  const place = getPlace(window.location.hostname, window.location.pathname);
  const key = place.kind === 'app' ? place.key : null;
  const brand = useQuery({ queryKey: ['brand', key], enabled: !!key, staleTime: Infinity, queryFn: () => rpc<Value['brand']>('get_public_site', { _key: key }, { offline: true }) });

  const accent = me.data?.accent ?? brand.data?.accent;
  useEffect(() => { applyAccent(accent, resolvedTheme === 'dark'); }, [accent, resolvedTheme]);

  const role = me.data?.role;
  return (
    <Ctx.Provider value={{
      me: me.data, loading: !!user && me.isLoading, error: me.error as Error | null, retry: () => me.refetch(), brand: brand.data ?? null,
      isOffice: role === 'org_admin' || role === 'manager' || role === 'staff', isManager: role === 'org_admin' || role === 'manager',
    }}>{children}</Ctx.Provider>
  );
}

export function useInstitute() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useInstitute must be used within an InstituteProvider');
  return c;
}
