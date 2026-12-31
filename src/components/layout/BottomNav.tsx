import { useState } from 'react';
import { Home, GraduationCap, IndianRupee, Menu, Mic, CalendarCheck, Users, Layers, CalendarDays, BarChart3, Globe, UserCog, Settings, School, Shield, LogOut, Languages, LineChart, Boxes, Moon, Award } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { useInstitute } from '@/hooks/useInstitute';
import { useLang, Key } from '@/hooks/useLang';
import { useTheme } from '@/hooks/useTheme';
import { Sheet } from '@/components/app/Sheet';
import { AiHelper } from '@/components/app/AiHelper';

interface Item { icon: typeof Home; label: Key; path: string; need?: 'office' | 'manager' | 'owner' }
const main: Item[] = [
  { icon: Home, label: 'nav_home', path: '/dashboard' },
  { icon: GraduationCap, label: 'nav_students', path: '/students', need: 'office' },
  { icon: IndianRupee, label: 'nav_fees', path: '/fees', need: 'office' },
];
const more: Item[] = [
  { icon: Users, label: 'nav_enquiries', path: '/inquiries', need: 'office' },
  { icon: CalendarCheck, label: 'nav_attendance', path: '/attendance' },
  { icon: Layers, label: 'nav_batches', path: '/batches', need: 'office' },
  { icon: Award, label: 'nav_exams', path: '/exams', need: 'office' },
  { icon: CalendarDays, label: 'nav_timetable', path: '/schedule', need: 'office' },
  { icon: BarChart3, label: 'nav_reports', path: '/reports', need: 'office' },
  { icon: LineChart, label: 'nav_charts', path: '/insights', need: 'office' },
  { icon: Globe, label: 'nav_website', path: '/website', need: 'manager' },
  { icon: UserCog, label: 'nav_team', path: '/team', need: 'owner' },
  { icon: Boxes, label: 'nav_groups', path: '/groups', need: 'office' },
  { icon: School, label: 'nav_schools', path: '/schools', need: 'office' },
  { icon: Settings, label: 'nav_settings', path: '/settings', need: 'office' },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { me, isOffice, isManager } = useInstitute();
  const { t, lang, setLang } = useLang();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState<'more' | 'ai' | null>(null);
  const can = (i: Item) => !i.need || (i.need === 'office' && isOffice) || (i.need === 'manager' && isManager) || (i.need === 'owner' && me?.role === 'org_admin');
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
  const row = 'flex min-h-[60px] items-center gap-3 rounded-2xl bg-background px-3.5 text-left text-[15px] font-semibold';

  return (
    <>
      <nav data-main-nav aria-label={t('main_menu')}
        className="fixed inset-x-3.5 bottom-[calc(0.875rem+env(safe-area-inset-bottom,0px))] z-50 mx-auto flex max-w-xl items-center gap-0.5 rounded-[1.75rem] bg-card p-2 shadow-[0_6px_24px_hsl(var(--foreground)/0.10)] md:inset-x-auto md:bottom-4 md:left-4 md:top-4 md:mx-0 md:w-[5.25rem] md:flex-col md:items-stretch md:gap-2">
        {tab(first)}
        {rest[0] && tab(rest[0])}
        {isOffice ? (
          <button type="button" aria-label={t('ai_open')} onClick={() => setOpen('ai')}
            className="flex h-[60px] w-[60px] flex-none items-center justify-center rounded-[1.375rem] bg-primary text-primary-foreground md:order-first md:w-full">
            <Mic className="h-7 w-7" aria-hidden />
          </button>
        ) : tab(more[1])}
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
          {me?.is_super_admin && <Link to="/admin" className={row}><Shield className="h-5 w-5 shrink-0 text-primary" aria-hidden />{t('nav_platform')}</Link>}
          <button type="button" className={row} onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}><Languages className="h-5 w-5 shrink-0 text-primary" aria-hidden />{lang === 'en' ? 'मराठी' : 'English'}</button>
          <button type="button" className={row} onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}><Moon className="h-5 w-5 shrink-0 text-primary" aria-hidden />{resolvedTheme === 'dark' ? t('light_mode') : t('dark_mode')}</button>
          <button type="button" className={cn(row, 'text-destructive')} onClick={async () => { setOpen(null); await signOut(); navigate('/auth'); }}><LogOut className="h-5 w-5 shrink-0" aria-hidden />{t('sign_out')}</button>
        </div>
      </Sheet>
      {open === 'ai' && <AiHelper onClose={() => setOpen(null)} />}
    </>
  );
}
