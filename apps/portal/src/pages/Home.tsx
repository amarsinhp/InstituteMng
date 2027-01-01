import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Phone } from 'lucide-react';
import { BottomNav } from '@/components/layout/BottomNav';
import { OfflineIndicator } from '@shared/components/layout/OfflineIndicator';
import { Button } from '@shared/components/ui/button';
import { Loading, Problem } from '@shared/components/app/States';
import { useInstitute } from '@shared/hooks/useInstitute';
import { useLang } from '@shared/hooks/useLang';
import { APP_NAME } from '@shared/config/app';
import { rpc } from '@shared/lib/rpc';
import { brandInitials, dateText, rupees, telLink, timeText, todayIn, waLink } from '@shared/lib/format';
import { HomeSummary, tipMessage, tipText } from '@shared/lib/tips';
import { cn } from '@shared/lib/utils';
import type { ExamCounts } from '@shared/screens/ExamWork';

const tile = 'rounded-tile p-4 flex flex-col justify-between gap-2.5';

const Home = () => {
  const { me, isOffice, isManager } = useInstitute();
  const { t, lang } = useLang();
  const [i, setI] = useState(0);
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ['home'], queryFn: () => rpc<HomeSummary>('home_summary', {}, { offline: true }), refetchOnMount: 'always' });

  const exams = useQuery({ queryKey: ['exam-counts'], enabled: isOffice, queryFn: () => rpc<ExamCounts>('exam_counts', {}, { offline: true }), refetchOnMount: 'always' }).data;
  // Certificates first, because a student is waiting for them. Shown only when there is work.
  const examWork = exams ? ([['to_give', 'certificate'], ['result', 'result'], ['again', 'exam'], ['next_7_days', 'exam']] as const).filter(([k]) => exams[k] > 0) : [];

  const hour = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }));
  const first = (me?.name ?? '').split(' ')[0];
  const next = data?.batches.find((b) => !b.marked) ?? null;
  const others = (data?.batches ?? []).filter((b) => b.id !== next?.id);
  const tip = data?.tips.length ? data.tips[i % data.tips.length] : null;

  return (
    <div className="min-h-screen bg-background pb-32 text-foreground md:pb-10">
      <OfflineIndicator />
      <header className="mx-auto flex max-w-3xl items-center gap-3 px-4 pb-3 pt-[calc(1.125rem+env(safe-area-inset-top,0px))] md:max-w-none md:px-6 lg:max-w-[100rem] lg:px-8 lg:pb-5 lg:pt-7">
        {me?.logo_url ? <img src={me.logo_url} alt="" className="h-11 w-11 rounded-2xl bg-card object-contain" />
          : <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-[17px] font-bold text-primary-foreground">{brandInitials(me?.short_name || me?.org_name || APP_NAME)}</span>}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold leading-tight lg:text-[28px]">{t(hour < 12 ? 'good_morning' : hour < 17 ? 'good_afternoon' : 'good_evening')}{first ? `, ${first}` : ''}</h1>
          <p className="text-sm font-medium text-muted-foreground">{dateText(todayIn(), lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-3.5 md:max-w-none md:px-6 lg:max-w-[100rem] lg:px-8">
        {isLoading ? <Loading rows={5} /> : error || !data ? <Problem error={error} retry={refetch} /> : (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:gap-4">
            <section className="col-span-2 flex flex-col justify-between gap-3 rounded-tile bg-primary p-[18px] text-primary-foreground md:row-span-2 lg:p-7">
              {next ? <>
                <div>
                  <h2 className="text-[26px] font-bold leading-[1.15] lg:text-[36px]">{next.start ? t('batch_at', { name: next.name, time: timeText(next.start) }) : next.name}</h2>
                  <p className="mt-1 text-base font-medium">{[t('n_students', { n: next.count }), next.room].filter(Boolean).join(', ')}</p>
                </div>
                <Button asChild className="bg-card text-foreground hover:bg-card/90"><Link to={`/attendance/${next.id}`}><Check strokeWidth={3} aria-hidden />{t('mark_attendance')}</Link></Button>
              </> : <>
                <div>
                  <h2 className="text-[26px] font-bold leading-[1.15] lg:text-[36px]">{data.batches.length ? t('all_marked') : t('no_batch_today')}</h2>
                  <p className="mt-1 text-base font-medium">{data.batches.length ? t('all_marked_text', { n: data.batches.length }) : t('no_batch_today_text')}</p>
                </div>
                {isManager && !data.batches.length && <Button asChild className="bg-card text-foreground hover:bg-card/90"><Link to="/batches">{t('make_batch')}</Link></Button>}
              </>}
            </section>

            {isOffice && <>
              <section className={cn(tile, 'bg-tile-sky')}>
                <div><div className="text-[25px] font-bold leading-[1.15]">{rupees(data.collected_today)}</div><div className="text-sm font-medium">{t('collected_today')}</div></div>
                <Button asChild variant="ink"><Link to="/fees">{t('take_fee')}</Link></Button>
              </section>
              <section className={cn(tile, 'bg-tile-rose')}>
                <div><div className="text-[25px] font-bold leading-[1.15]">{data.new_enquiries}</div><div className="text-sm font-medium">{t('new_enquiries')}</div></div>
                <Button asChild variant="ink"><Link to="/inquiries">{t('open')}</Link></Button>
              </section>
              {tip && (
                <section aria-live="polite" className="col-span-2 flex flex-col gap-2.5 rounded-tile bg-tile-lime p-4">
                  <div><h2 className="text-[19px] font-bold leading-tight">{tipText(tip, t, lang).title}</h2><p className="mt-0.5 text-[15px] font-medium">{tipText(tip, t, lang).why}</p></div>
                  <div className="flex gap-2">
                    {tip.mobile && <>
                      <Button asChild variant="ink"><a href={telLink(tip.mobile)}><Phone aria-hidden />{t('call')}</a></Button>
                      <Button asChild className="bg-card text-foreground hover:bg-card/90"><a href={waLink(tip.mobile, tipMessage(tip, t, me?.org_name ?? ''))} target="_blank" rel="noreferrer">{t('message')}</a></Button>
                    </>}
                    {data.tips.length > 1 && <Button variant="ghost" className="ml-auto hover:bg-transparent" onClick={() => setI(i + 1)}>{t('next')}</Button>}
                  </div>
                </section>
              )}
              <Link to="/inquiries?new=1" className="flex min-h-[60px] items-center rounded-tile bg-tile-lilac px-4 text-base font-semibold">{t('new_enquiry')}</Link>
              <Link to="/admit" className="flex min-h-[60px] items-center rounded-tile bg-card px-4 text-base font-semibold">{t('admit_student')}</Link>
              {examWork.length > 0 && (
                <Link to={`/exams?step=${examWork[0][1]}`} className="col-span-2 flex min-h-[60px] items-center gap-3 rounded-tile bg-card px-4 py-3 md:col-span-4">
                  <span className="min-w-0 flex-1"><span className="block text-base font-semibold">{t(`home_${examWork[0][0]}`, { n: exams![examWork[0][0]] })}</span>
                    {examWork.length > 1 && <span className="block text-sm text-muted-foreground">{examWork.slice(1).map(([k]) => t(`home_${k}`, { n: exams![k] })).join(', ')}</span>}</span>
                  <span className="text-sm font-semibold text-primary">{t('open')}</span>
                </Link>
              )}
            </>}

            {others.length > 0 && (
              <section className="col-span-2 pt-2 md:col-span-4">
                <h2 className="mb-2 px-1 text-base font-bold">{t('today_batches')}</h2>
                <div className="grid gap-2 md:grid-cols-2 lg:gap-3 xl:grid-cols-3">
                  {others.map((b) => (
                    <Link key={b.id} to={`/attendance/${b.id}`} className="flex min-h-[60px] items-center gap-3 rounded-tile bg-card px-4 py-2.5">
                      <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{b.name}</span>
                        <span className="block text-sm text-muted-foreground">{[timeText(b.start), t('n_students', { n: b.count })].filter(Boolean).join(', ')}</span></span>
                      {b.marked ? <span className="flex items-center gap-1 text-sm font-semibold text-success"><Check className="h-4 w-4" aria-hidden />{t('marked')}</span> : <span className="text-sm font-semibold text-primary">{t('mark')}</span>}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
      <BottomNav />
    </div>
  );
};

export default Home;
