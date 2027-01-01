import { ReactNode, useEffect } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, Inbox, LayoutDashboard, LogOut, Plus, ShieldCheck } from 'lucide-react';
import { LoginBox } from '@shared/components/auth/LoginBox';
import { ManageAdminsSection } from '@/components/ManageAdminsSection';
import { Empty } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { useAuth } from '@shared/hooks/useAuth';
import { Key, useLang } from '@shared/hooks/useLang';
import { useSuperAdmin } from '@shared/hooks/useSuperAdmin';
import { rpc } from '@shared/lib/rpc';
import { siteLinks } from '@shared/lib/site';
import { APP_NAME } from '@shared/config/app';
import { cn } from '@shared/lib/utils';
import AdminSetup from '@/pages/AdminSetup';
import SetPassword from '@shared/pages/SetPassword';
import NotFound from '@shared/pages/NotFound';
import NewInstitute from '@/pages/NewInstitute';
import InstituteAdmin from '@/pages/InstituteAdmin';
import Overview, { AdminOverview } from './pages/Overview';
import Institutes from './pages/Institutes';
import Requests from './pages/Requests';

const nav: { to: string; label: Key; icon: typeof Inbox; end?: boolean }[] = [
  { to: '/', label: 'overview', icon: LayoutDashboard, end: true },
  { to: '/institutes', label: 'institutes', icon: Building2 },
  { to: '/requests', label: 'requests', icon: Inbox },
  { to: '/admins', label: 'platform_owners', icon: ShieldCheck },
];

// The platform owner's portal. It is always dark at the side, so nobody mixes it up with an institute's portal.
function Shell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useLang();
  const { user, signOut } = useAuth();
  const { data } = useQuery({ queryKey: ['admin-overview'], queryFn: () => rpc<AdminOverview>('admin_overview') });
  const item = 'flex min-h-[44px] shrink-0 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold';
  return (
    <div className="min-h-screen bg-background text-foreground lg:pl-64">
      <aside className="bg-foreground text-background lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:p-4">
        <div className="flex items-center justify-between px-4 pt-4 lg:block lg:px-2 lg:pb-6 lg:pt-2"><div><p className="text-lg font-bold leading-tight">{APP_NAME}</p><p className="text-sm font-medium opacity-80">{t('admin_portal')}</p></div>
          <button type="button" className="min-h-[44px] px-2 text-[15px] font-semibold lg:hidden" onClick={() => signOut()}>{t('sign_out')}</button></div>
        <nav aria-label={t('main_menu')} className="flex gap-1 overflow-x-auto p-2 lg:flex-1 lg:flex-col lg:overflow-visible lg:p-0">
          {nav.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn(item, isActive ? 'bg-background text-foreground' : 'hover:bg-background/10')}><n.icon className="hidden h-5 w-5 sm:block" aria-hidden />{t(n.label)}{n.to === '/requests' && !!data?.requests && <span className="ml-auto rounded-full bg-tile-lime px-2 text-sm font-bold text-foreground dark:text-foreground">{data.requests}</span>}</NavLink>)}
          <NavLink to="/institutes/new" className={cn(item, 'bg-primary text-primary-foreground lg:mt-3')}><Plus className="hidden h-5 w-5 sm:block" aria-hidden />{t('add_institute')}</NavLink>
        </nav>
        <div className="hidden space-y-1 lg:block"><p className="truncate px-3.5 text-sm opacity-80">{user?.email}</p>
          <button type="button" className={cn(item, 'w-full hover:bg-background/10')} onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}>{lang === 'en' ? 'मराठी' : 'English'}</button>
          <button type="button" className={cn(item, 'w-full hover:bg-background/10')} onClick={() => signOut()}><LogOut className="h-5 w-5" aria-hidden />{t('sign_out')}</button></div>
      </aside>
      {children}
    </div>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const { user, loading, signOut } = useAuth();
  const { isSuperAdmin, loading: checking } = useSuperAdmin();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mustChange = !!user?.user_metadata?.temp_password;
  useEffect(() => { if (mustChange) navigate('/set-password', { replace: true }); }, [mustChange, navigate]);
  if (loading || checking || mustChange) return <PageLoader />;
  if (!user) return <Navigate to={`/auth?next=${encodeURIComponent(pathname)}`} replace />;
  if (!isSuperAdmin) return <main className="flex min-h-screen items-center justify-center bg-background p-4"><div className="w-full max-w-md"><Empty title={t('not_admin')} text={t('not_admin_text', { email: user.email ?? '' })}><Button asChild><a href={siteLinks(null).portal}>{t('partner_portal')}</a></Button><Button variant="outline" onClick={() => signOut()}>{t('sign_out')}</Button></Empty></div></main>;
  return <Shell>{children}</Shell>;
}

const AdminApp = () => {
  const { t } = useLang();
  useEffect(() => { document.title = `${t('admin_portal')} | ${APP_NAME}`; }, [t]);
  return (
    <Routes>
      <Route path="/auth" element={<LoginBox dark name={t('admin_portal')} short={APP_NAME} label={APP_NAME} text={t('admin_login_text')} home="/"><a href={siteLinks(null).portal} className="py-2">{t('partner_portal')}</a></LoginBox>} />
      <Route path="/set-password" element={<SetPassword />} />
      <Route path="/setup" element={<AdminSetup />} />
      <Route path="/" element={<Gate><Overview /></Gate>} />
      <Route path="/institutes" element={<Gate><Institutes /></Gate>} />
      <Route path="/institutes/new" element={<Gate><NewInstitute /></Gate>} />
      <Route path="/institutes/:id" element={<Gate><InstituteAdmin /></Gate>} />
      <Route path="/requests" element={<Gate><Requests /></Gate>} />
      <Route path="/admins" element={<Gate><main className="mx-auto max-w-[100rem] p-3.5 pt-6 lg:px-8"><ManageAdminsSection /></main></Gate>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
export default AdminApp;
