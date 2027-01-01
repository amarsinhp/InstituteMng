import { ReactNode, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { Empty, Problem } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { place } from '@shared/lib/place';
import { adminLink } from '@shared/lib/site';

// Opens a page only for the right role. This is for a clean screen; the database is the real lock.
export function Gate({ need = 'office', children }: { need?: 'team' | 'office' | 'manager' | 'owner'; children: ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const { me, loading: loadingMe, error, retry, isOffice, isManager, brand, links } = useInstitute();
  const { t } = useLang();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => { if (!loading && !user) navigate(`/auth?next=${encodeURIComponent(pathname)}`, { replace: true }); }, [loading, user, navigate, pathname]);
  const superOnly = !!me?.is_super_admin && !me.role;

  // A password made by someone else must be changed at the first login.
  const mustChange = !!user?.user_metadata?.temp_password;
  useEffect(() => { if (mustChange) navigate('/set-password', { replace: true }); }, [mustChange, navigate]);

  if (loading || !user || loadingMe || mustChange) return <PageLoader />;
  const box = (node: ReactNode) => <main className="flex min-h-screen items-center justify-center bg-background p-4"><div className="w-full max-w-md">{node}</div></main>;
  if (error || !me) return box(<Problem error={error} retry={retry} />);

  const out = <Button variant="outline" onClick={() => signOut()}>{t('sign_out')}</Button>;
  if (superOnly) return box(<Empty title={t('is_admin_login')} text={t('is_admin_login_text')}><Button asChild><a href={adminLink()}>{t('admin_portal')}</a></Button>{out}</Empty>);
  // An address of one institute never opens the data of another.
  if (place.key && brand && me.slug !== brand.slug) return box(<Empty title={t('other_institute', { name: brand.name })} text={t('other_institute_text', { name: me.org_name ?? '' })}>{me.role && <Button asChild><a href={links[place.kind === 'app' ? 'app' : 'portal']}>{t('open_mine')}</a></Button>}{out}</Empty>);
  if (me.status === 'suspended' || me.status === 'rejected') return box(<Empty title={t('is_paused')} text={t('is_paused_text')}>{out}</Empty>);
  if (!me.role || me.role === 'user') return box(<Empty title={t('no_role')} text={t('no_role_text')}>{out}</Empty>);
  if (me.role === 'student' || me.role === 'parent') return box(<Empty title={t('portal_soon')} text={t('portal_soon_text')}>{out}</Empty>);
  const ok = need === 'team' || (need === 'office' && isOffice) || (need === 'manager' && isManager) || (need === 'owner' && me.role === 'org_admin');
  if (!ok) return box(<Empty title={t('not_allowed')} text={t('not_allowed_text')}><Button onClick={() => navigate('/dashboard')}>{t('nav_home')}</Button></Empty>);
  return <>{children}</>;
}
