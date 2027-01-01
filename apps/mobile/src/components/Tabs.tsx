import { useState } from 'react';
import { CalendarCheck, GraduationCap, Home, IndianRupee, LucideIcon, Mic, PhoneCall } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { AiHelper } from '@shared/components/app/AiHelper';
import { useInstitute } from '@shared/hooks/useInstitute';
import { Key, useLang } from '@shared/hooks/useLang';
import { cn } from '@shared/lib/utils';

// Office: home, students, ask, fees, enquiries. A teacher has only home and attendance.
export function Tabs() {
  const { t } = useLang();
  const { isOffice } = useInstitute();
  const { pathname } = useLocation();
  const [ask, setAsk] = useState(false);
  const tab = (to: string, label: Key, Icon: LucideIcon) => {
    const on = pathname === to || pathname.startsWith(`${to}/`);
    return (
      <Link to={to} aria-current={on ? 'page' : undefined} className={cn('flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold', on ? 'text-foreground' : 'text-muted-foreground')}>
        <span className={cn('flex h-8 w-14 items-center justify-center rounded-full', on && 'bg-accent text-primary dark:text-accent-foreground')}><Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.5 : 2} aria-hidden /></span>{t(label)}
      </Link>
    );
  };
  return (
    <>
      <nav data-tabs aria-label={t('main_menu')} className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-[var(--app-width)] items-center bg-card px-1.5 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))] pt-1.5">
        {tab('/dashboard', 'nav_home', Home)}
        {isOffice ? <>
          {tab('/students', 'nav_students', GraduationCap)}
          <button type="button" aria-label={t('ai_open')} onClick={() => setAsk(true)} className="mx-1 flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Mic className="h-7 w-7" aria-hidden /></button>
          {tab('/fees', 'nav_fees', IndianRupee)}
          {tab('/inquiries', 'nav_enquiries', PhoneCall)}
        </> : tab('/attendance', 'nav_attendance', CalendarCheck)}
      </nav>
      {ask && <AiHelper onClose={() => setAsk(false)} />}
    </>
  );
}
