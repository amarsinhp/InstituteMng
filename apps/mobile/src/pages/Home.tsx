import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Check, ChevronRight, IndianRupee, LucideIcon, PhoneIncoming, UserPlus } from 'lucide-react';
import { CallButtons } from '@/components/Person';
import { Menu } from '@/components/Menu';
import { Tabs } from '@/components/Tabs';
import { Loading, Problem } from '@shared/components/app/States';
import { OfflineIndicator } from '@shared/components/layout/OfflineIndicator';
import { useInstitute } from '@shared/hooks/useInstitute';
import { Key, useLang } from '@shared/hooks/useLang';
import { APP_NAME } from '@shared/config/app';
import { brandInitials, dateText, rupees, timeText, todayIn } from '@shared/lib/format';
import { rpc } from '@shared/lib/rpc';
import { HomeSummary, tipMessage, tipText } from '@shared/lib/tips';
import { cn } from '@shared/lib/utils';
import type { ExamCounts } from '@shared/screens/ExamWork';

const WORK: [string, Key, LucideIcon, string][] = [
  ['/fees', 'take_fee', IndianRupee, 'bg-tile-sky'], ['/inquiries/new', 'quick_enquiry', PhoneIncoming, 'bg-tile-rose'],
  ['/admit', 'admission', UserPlus, 'bg-tile-lilac'], ['/attendance', 'nav_attendance', CalendarCheck, 'bg-tile-lime'],
];

// Today, from top to bottom: the next batch, the four daily works, whom to call, and the other batches.
const Home = () => {
  const { me, isOffice } = useInstitute();
  const { t, lang } = useLang();
  const [all, setAll] = useState(false);
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['home'], queryFn: () => rpc<HomeSummary>('home_summary', {}, { offline: true }), refetchOnMount: 'always' });
  const exams = useQuery({ queryKey: ['exam-counts'], enabled: isOffice, queryFn: () => rpc<ExamCounts>('exam_counts', {}, { offline: true }), refetchOnMount: 'always' }).data;
  const examWork = exams ? ([['to_give', 'certificate'], ['result', 'result'], ['again', 'exam'], ['next_7_days', 'exam']] as const).filter(([k]) => exams[k] > 0) : [];
  const next = data?.batches.find((b) => !b.marked) ?? null;
  const rest = (data?.batches ?? []).filter((b) => b.id !== next?.id);
  const h = 'pb-1 pt-3 text-lg font-bold';

  return (
    <div className="min-h-[100dvh] pb-28 text-foreground">
      <OfflineIndicator />
      <header className="flex items-center gap-3 px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top,0px))]">
        {me?.logo_url ? <img src={me.logo_url} alt="" className="h-11 w-11 rounded-2xl bg-card object-contain" /> : <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-[17px] font-bold text-primary-foreground">{brandInitials(me?.short_name || me?.org_name || APP_NAME)}</span>}
        <div className="min-w-0 flex-1"><h1 className="truncate text-lg font-bold leading-tight">{t('hello', { name: (me?.name ?? '').split(' ')[0] })}</h1><p className="text-[15px] text-muted-foreground">{dateText(todayIn(), lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
        <Menu />
      </header>
      <main className="space-y-3 px-4">
        {isLoading ? <Loading rows={5} /> : error || !data ? <Problem error={error} retry={refetch} /> : <>
          {next ? (
            <Link to={`/attendance/${next.id}`} className="block rounded-tile bg-primary p-5 text-primary-foreground">
              <span className="block text-[28px] font-bold leading-[1.15]">{next.start ? t('batch_at', { name: next.name, time: timeText(next.start) }) : next.name}</span>
              <span className="mt-1 block text-base font-medium">{[t('n_students', { n: next.count }), next.room].filter(Boolean).join(', ')}</span>
              <span className="mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-card text-base font-bold text-foreground"><Check className="h-5 w-5" strokeWidth={3} aria-hidden />{t('mark_attendance')}</span>
            </Link>
          ) : <section className="rounded-tile bg-primary p-5 text-primary-foreground"><h2 className="text-2xl font-bold leading-tight">{t(data.batches.length ? 'all_marked' : 'no_batch_today')}</h2><p className="mt-1 text-base">{data.batches.length ? t('all_marked_text', { n: data.batches.length }) : t('no_batch_today_text')}</p></section>}

          {isOffice && <>
            <nav aria-label={t('daily_work')} className="grid grid-cols-4 gap-2">{WORK.map(([to, label, Icon, colour]) => (
              <Link key={to} to={to} className="flex flex-col items-center gap-1.5 text-center text-[13px] font-semibold leading-tight"><span className={cn('flex h-16 w-full items-center justify-center rounded-2xl', colour)}><Icon className="h-7 w-7" aria-hidden /></span>{t(label)}</Link>
            ))}</nav>
            <div className="grid grid-cols-2 divide-x divide-border rounded-tile bg-card py-3.5">
              <Link to="/fees?tab=today" className="px-4"><span className="block text-2xl font-bold leading-tight">{rupees(data.collected_today)}</span><span className="text-[15px] text-muted-foreground">{t('collected_today')}</span></Link>
              <Link to="/inquiries" className="px-4"><span className="block text-2xl font-bold leading-tight">{data.new_enquiries}</span><span className="text-[15px] text-muted-foreground">{t('new_enquiries')}</span></Link>
            </div>
            {data.tips.length > 0 && <section>
              <h2 className={h}>{t('call_today')}</h2>
              <ul className="divide-y divide-border rounded-tile bg-card px-4">{data.tips.slice(0, all ? undefined : 3).map((x) => (
                <li key={x.kind + x.id} className="flex items-center gap-3 py-3"><Link to={x.kind === 'enquiry' ? `/inquiries/${x.id}` : `/students/${x.id}`} className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{x.name}</span><span className="line-clamp-2 text-sm text-muted-foreground">{tipText(x, t, lang).why}</span></Link><CallButtons name={x.name} mobile={x.mobile} message={tipMessage(x, t, me?.org_name ?? '')} /></li>
              ))}</ul>
              {data.tips.length > 3 && !all && <button type="button" className="min-h-[44px] w-full text-[15px] font-semibold text-primary" onClick={() => setAll(true)}>{t('show_more', { n: data.tips.length - 3 })}</button>}
            </section>}
            {examWork.length > 0 && <Link to={`/exams?step=${examWork[0][1]}`} className="flex min-h-[60px] items-center gap-3 rounded-tile bg-card px-4 py-3"><span className="min-w-0 flex-1 text-base font-semibold">{t(`home_${examWork[0][0]}`, { n: exams![examWork[0][0]] })}</span><ChevronRight className="shrink-0" aria-hidden /></Link>}
          </>}

          {rest.length > 0 && <section>
            <h2 className={h}>{t('today_batches')}</h2>
            <ul className="divide-y divide-border rounded-tile bg-card px-4">{rest.map((b) => (
              <li key={b.id}><Link to={`/attendance/${b.id}`} className="flex min-h-[64px] items-center gap-3 py-2.5"><span className="w-[4.75rem] shrink-0 text-[15px] font-bold">{timeText(b.start)}</span><span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{b.name}</span><span className="text-sm text-muted-foreground">{t('n_students', { n: b.count })}</span></span>
                {b.marked ? <span className="flex items-center gap-1 text-[15px] font-semibold text-success"><Check className="h-4 w-4" strokeWidth={3} aria-hidden />{t('marked')}</span> : <span className="text-[15px] font-semibold text-primary">{t('mark')}</span>}</Link></li>
            ))}</ul>
          </section>}
        </>}
      </main>
      <Tabs />
    </div>
  );
};
export default Home;
