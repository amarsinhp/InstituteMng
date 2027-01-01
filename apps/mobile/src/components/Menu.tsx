import { useState } from 'react';
import { Award, CalendarCheck, ExternalLink, Languages, LogOut, Menu as Lines, Moon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Sheet } from '@shared/components/app/Sheet';
import { useAuth } from '@shared/hooks/useAuth';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { useTheme } from '@shared/hooks/useTheme';
import { cn } from '@shared/lib/utils';

export function Menu() {
  const { t, lang, setLang } = useLang();
  const { me, isOffice, links } = useInstitute();
  const { signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const row = 'flex min-h-[56px] w-full items-center gap-4 rounded-2xl px-3 text-left text-base font-semibold';
  const icon = 'h-6 w-6 shrink-0 text-primary';
  return (
    <>
      <button type="button" aria-label={t('menu')} onClick={() => setOpen(true)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card"><Lines aria-hidden /></button>
      <Sheet open={open} onClose={() => setOpen(false)} title={me?.name || me?.org_name || t('menu')} text={me?.role ? t(`role_${me.role}` as 'role_staff') : undefined}>
        <div>
          <Link to="/attendance" className={row}><CalendarCheck className={icon} aria-hidden />{t('nav_attendance')}</Link>
          {isOffice && <Link to="/exams" className={row}><Award className={icon} aria-hidden />{t('nav_exams')}</Link>}
          {isOffice && <a href={`${links.portal}/dashboard`} className={row}><ExternalLink className={icon} aria-hidden />{t('partner_portal')}</a>}
          <button type="button" className={row} onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}><Languages className={icon} aria-hidden />{lang === 'en' ? 'मराठी' : 'English'}</button>
          <button type="button" className={row} onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}><Moon className={icon} aria-hidden />{t(resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode')}</button>
          <button type="button" className={cn(row, 'text-destructive')} onClick={async () => { setOpen(false); await signOut(); navigate('/auth'); }}><LogOut className="h-6 w-6 shrink-0" aria-hidden />{t('sign_out')}</button>
        </div>
      </Sheet>
    </>
  );
}
