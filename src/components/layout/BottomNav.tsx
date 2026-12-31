import { useState } from 'react';
import { Home, GraduationCap, IndianRupee, Menu, Mic, CalendarCheck, Users, Layers, CalendarDays, BarChart3, Globe, UserCog, Settings, School, Shield, LogOut, Languages, LineChart, Boxes, Moon, Award, Settings2, ExternalLink } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { useInstitute } from '@/hooks/useInstitute';
import { useLang, Key } from '@/hooks/useLang';
import { useTheme } from '@/hooks/useTheme';
import { Sheet } from '@/components/app/Sheet';
import { AiHelper } from '@/components/app/AiHelper';
import { place } from '@/lib/place';
import { adminLink } from '@/lib/site';
import { brandInitials } from '@/lib/format';
import { APP_NAME } from '@/config/app';

interface Item { icon: typeof Home; label: Key; path: string; need?: 'office' | 'manager' | 'owner'; portal?: boolean }
const main: Item[] = [
  { icon: Home, label: 'nav_home', path: '/dashboard' },
  { icon: GraduationCap, label: 'nav_students', path: '/students', need: 'office' },
  { icon: IndianRupee, label: 'nav_fees', path: '/fees', need: 'office' },
];
// "portal: true" is set-up work. It shows in the partner portal, not in the mobile app.
const more: Item[] = [
  { icon: Users, label: 'nav_enquiries', path: '/inquiries', need: 'office' },
  { icon: CalendarCheck, label: 'nav_attendance', path: '/attendance' },
  { icon: Layers, label: 'nav_batches', path: '/batches', need: 'office' },
  { icon: Award, label: 'nav_exams', path: '/exams', need: 'office' },
  { icon: BarChart3, label: 'nav_reports', path: '/reports', need: 'office' },
  { icon: CalendarDays, label: 'nav_timetable', path: '/schedule', need: 'office', portal: true },
  { icon: LineChart, label: 'nav_charts', path: '/insights', need: 'office', portal: true },
  { icon: Globe, label: 'nav_website', path: '/website', need: 'manager', portal: true },
  { icon: Settings2, label: 'fee_setup', path: '/fees/setup', need: 'office', portal: true },
  { icon: UserCog, label: 'nav_team', path: '/team', need: 'owner', portal: true },
  { icon: Boxes, label: 'nav_groups', path: '/groups', need: 'office', portal: true },
  { icon: School, label: 'nav_schools', path: '/schools', need: 'office', portal: true },
  { icon: Settings, label: 'nav_settings', path: '/settings', need: 'office', portal: true },
];
const inPortal = place.kind === 'portal';
// The side menu of the partner portal on a computer.
const side: { title: Key; paths: string[] }[] = [
  { title: 'group_daily', paths: ['/dashboard', '/inquiries', '/students', '/attendance', '/fees', '/exams'] },
  { title: 'group_classes', paths: ['/batches', '/schedule', '/groups', '/schools'] },
  { title: 'group_reports', paths: ['/reports', '/insights'] },
  { title: 'group_institute', paths: ['/website', '/fees/setup', '/team', '/settings'] },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { me, isOffice, isManager, links } = useInstitute();
  const { t, lang, setLang } = useLang();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState<'more' | 'ai' | null>(null);
  const can = (i: Item) => (!i.portal || inPortal) && (!i.need || (i.need === 'office' && isOffice) || (i.need === 'manager' && isManager) || (i.need === 'owner' && me?.role === 'org_admin'));
  const [first, ...rest] = main.filter(can);

  const tab = (i: Item) => {
    const on = pathname === i.path || pathname.startsWith(`${i.path}/`);
    return (
      <Link key={i.path} to={i.path} aria-current={on ? 'page' : undefined}
        className={cn('flex min-h-[52px] flex-1 flex-col items-center justify-center rounded-2xl text-xs font-semibold md:flex-none md:px-1 md:py-2', on ? 'text-foreground' : 'text-muted-foreground')}>
        <i.icon className={cn('h-[23px] w-[23px]', on && 'text-primary')} aria-hidden />{t(i.label)}
      </Link>
    );
  };
  const all = [...main, ...more].filter(can);
  // "/fees/setup" is its own line, so "/fees" is not marked with it.
  const isOn = (p: string) => (pathname === p || pathname.startsWith(`${p}/`)) && !(p === '/fees' && pathname === '/fees/setup');
  const line = 'flex min-h-[36px] w-full items-center gap-3 rounded-xl px-3 text-[15px] font-semibold';
  const small = 'flex h-11 min-w-[44px] items-center justify-center rounded-xl px-2 hover:bg-background';
  const row = 'flex min-h-[60px] items-center gap-3 rounded-2xl bg-background px-3.5 text-left text-[15px] font-semibold';

  return (
    <>
      {inPortal && (
        <aside data-main-nav className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-card p-3 lg:flex">
          <div className="flex items-center gap-3 px-2 pb-3 pt-1">
            {me?.logo_url ? <img src={me.logo_url} alt="" className="h-11 w-11 rounded-2xl bg-background object-contain" /> : <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-[17px] font-bold text-primary-foreground">{brandInitials(me?.short_name || me?.org_name || APP_NAME)}</span>}
            <div className="min-w-0"><p className="text-base font-bold leading-tight">{me?.org_name}</p><p className="truncate text-sm text-muted-foreground">{me?.name}</p></div>
          </div>
          {isOffice && <button type="button" onClick={() => setOpen('ai')} className={cn(line, 'mb-2 min-h-[48px] bg-primary text-primary-foreground')}><Mic className="h-5 w-5" aria-hidden />{t('ai_open')}</button>}
          <nav aria-label={t('main_menu')} className="min-h-0 flex-1 space-y-2 overflow-y-auto">
            {side.map((g) => { const items = g.paths.map((p) => all.find((i) => i.path === p)).filter((i): i is Item => !!i); return items.length > 0 && (
              <div key={g.title}><p className="px-3 pb-0.5 text-[13px] font-medium text-muted-foreground">{t(g.title)}</p>
                {items.map((i) => <Link key={i.path} to={i.path} aria-current={isOn(i.path) ? 'page' : undefined} className={cn(line, isOn(i.path) ? 'bg-foreground text-background' : 'hover:bg-background')}><i.icon className="h-5 w-5 shrink-0" aria-hidden />{t(i.label)}</Link>)}</div>
            ); })}
          </nav>
          <div className="flex justify-between border-t border-border pt-2">
            {isOffice && me?.slug && <a href={links.website} target="_blank" rel="noreferrer" title={t('open_website')} aria-label={t('open_website')} className={small}><Globe className="h-5 w-5" aria-hidden /></a>}
            <button type="button" className={cn(small, 'text-sm font-semibold')} onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}>{lang === 'en' ? 'मराठी' : 'English'}</button>
            <button type="button" title={resolvedTheme === 'dark' ? t('light_mode') : t('dark_mode')} aria-label={resolvedTheme === 'dark' ? t('light_mode') : t('dark_mode')} className={small} onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}><Moon className="h-5 w-5" aria-hidden /></button>
            <button type="button" title={t('sign_out')} aria-label={t('sign_out')} className={cn(small, 'text-destructive')} onClick={async () => { await signOut(); navigate('/auth'); }}><LogOut className="h-5 w-5" aria-hidden /></button>
          </div>
        </aside>
      )}
      <nav data-main-nav aria-label={t('main_menu')}
        className={cn(inPortal && 'lg:hidden', "fixed inset-x-3.5 bottom-[calc(0.875rem+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex max-w-xl items-center gap-0.5 rounded-[1.75rem] bg-card p-2 shadow-[0_6px_24px_hsl(var(--foreground)/0.10)] md:inset-x-auto md:bottom-4 md:left-4 md:top-4 md:mx-0 md:w-[5.25rem] md:flex-col md:items-stretch md:gap-2")}>
        {tab(first)}
        {rest[0] && tab(rest[0])}
        {isOffice ? (
          <button type="button" aria-label={t('ai_open')} onClick={() => setOpen('ai')}
            className="flex h-[60px] w-[60px] flex-none items-center justify-center rounded-[1.375rem] bg-primary text-primary-foreground md:order-first md:w-full">
            <Mic className="h-7 w-7" aria-hidden />
          </button>
        ) : tab(more.find((i) => i.path === '/attendance')!)}
        {rest[1] && tab(rest[1])}
        <button type="button" onClick={() => setOpen('more')} className="flex min-h-[52px] flex-1 flex-col items-center justify-center rounded-2xl text-xs font-semibold text-muted-foreground md:flex-none md:py-2">
          <Menu className="h-[23px] w-[23px]" aria-hidden />{t('nav_more')}
        </button>
      </nav>

      <Sheet open={open === 'more'} onClose={() => setOpen(null)} title={me?.org_name || t('nav_more')} text={me?.name || undefined}>
        <div className="grid grid-cols-2 gap-2">
          {more.filter(can).map((i) => (
            <Link key={i.path} to={i.path} onClick={() => setOpen(null)} className={row}><i.icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />{t(i.label)}</Link>
          ))}
          {!inPortal && isOffice && <a href={links.portal} className={row}><ExternalLink className="h-5 w-5 shrink-0 text-primary" aria-hidden />{t('partner_portal')}</a>}
          {inPortal && me?.is_super_admin && <a href={adminLink()} className={row}><Shield className="h-5 w-5 shrink-0 text-primary" aria-hidden />{t('admin_portal')}</a>}
          <button type="button" className={row} onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}><Languages className="h-5 w-5 shrink-0 text-primary" aria-hidden />{lang === 'en' ? 'मराठी' : 'English'}</button>
          <button type="button" className={row} onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}><Moon className="h-5 w-5 shrink-0 text-primary" aria-hidden />{resolvedTheme === 'dark' ? t('light_mode') : t('dark_mode')}</button>
          <button type="button" className={cn(row, 'text-destructive')} onClick={async () => { setOpen(null); await signOut(); navigate('/auth'); }}><LogOut className="h-5 w-5 shrink-0" aria-hidden />{t('sign_out')}</button>
        </div>
      </Sheet>
      {open === 'ai' && <AiHelper onClose={() => setOpen(null)} />}
    </>
  );
}
