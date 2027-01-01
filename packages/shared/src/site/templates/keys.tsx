import '@fontsource-variable/baloo-2';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { telLink } from '@shared/lib/format';
import { SiteCourse } from '@shared/lib/site';
import { cn } from '@shared/lib/utils';
import { EnquiryForm, Footer, LangButton, Login, Logo, Nav, PhoneBar, Photos, Points, Questions, Visit } from '../parts';
import { Design, P, useWords } from '../words';

const wrap = 'mx-auto w-full max-w-[84rem] px-4 sm:px-6 lg:px-10';

const Frame: Design['Frame'] = ({ site, nav, children }) => (
  <>
    <header className={cn(wrap, 'relative flex items-center gap-3 py-4 lg:gap-6')}>
      <Link to="/" className="mr-auto flex min-w-0 items-center gap-3 text-xl font-bold leading-tight lg:text-2xl"><Logo site={site} className="h-12 w-12 rounded-[.875rem] text-lg" /><span className="line-clamp-2">{site.name}</span></Link>
      <LangButton site={site} className="text-lg lg:order-last" /><Login site={site} className="k-key hidden px-4 text-lg sm:flex lg:order-last" />
      <Nav nav={nav} line="gap-2.5" item="k-key px-4 text-lg font-semibold" on="!bg-foreground text-background" button="k-key" sheet="mx-4 gap-2.5 rounded-2xl bg-[var(--edge)] p-4 [&_a]:min-h-[54px]" />
    </header>
    <main id="content">{children}</main>
    <Footer site={site} className={cn(wrap, 'pb-24 pt-10 lg:pb-10')} />
    <PhoneBar site={site} className="bg-white shadow-[0_-4px_0_var(--edge)]" />
  </>
);

// The screen and keyboard. A key opens its course on the screen; the space bar asks for admission.
function Keyboard({ site }: P) {
  const w = useWords(site);
  const { t, name, text, time } = w;
  const [on, setOn] = useState<SiteCourse | null>(null);
  const list = site.courses.slice(0, 9);
  const letters = [...(site.short_name + site.name).toUpperCase().replace(/[^A-Z0-9]/g, '')];
  const rows = [0, 1, 2].map((r) => list.filter((_, i) => i % Math.ceil(list.length / 3 || 1) >= 0 && Math.floor(i / 3) === r)).filter((r) => r.length);
  const cap = (n: number) => <span key={`l${n}`} aria-hidden className="k-key hidden w-16 shrink-0 items-center justify-center text-xl font-semibold opacity-70 lg:flex xl:w-20">{letters[n % Math.max(letters.length, 1)] ?? 'A'}</span>;
  return (
    <section className={cn(wrap, 'pb-14 pt-2')}>
      <div aria-live="polite" className="flex flex-col justify-center gap-4 rounded-t-[1.75rem] bg-foreground px-6 py-8 text-background sm:px-10 lg:min-h-[21rem] lg:px-14">
        {on ? <><h1 className="lh-tight text-[clamp(2.25rem,5.4vw,4.5rem)] font-bold">{name(on)}</h1><p className="max-w-[46ch] text-xl font-medium lg:text-2xl">{text(on)}</p><p className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xl font-bold text-[#DDF2A6]">{time(on)}<Link to={`/contact?course=${on.id}`} className="py-2 underline underline-offset-4">{t('ask_this')}</Link></p></>
          : <><h1 className="lh-tight max-w-[17ch] text-[clamp(2.5rem,6.2vw,5.25rem)] font-bold">{w.tagline}</h1><p className="max-w-[60ch] text-lg font-medium lg:text-xl">{w.short}</p>{list.length > 0 && <p className="text-lg font-bold text-[#DDF2A6]">{t('press_key')}</p>}</>}
      </div>
      <div className="space-y-3.5 rounded-b-[1.75rem] bg-[color-mix(in_oklab,var(--edge)_60%,#fff)] p-4 pb-6 sm:p-6 lg:space-y-4">
        {rows.map((r, i) => (
          <div key={i} className="flex flex-wrap gap-3.5 lg:flex-nowrap lg:gap-4">
            {[...Array(2 - (i % 2))].map((_, k) => cap(i * 3 + k))}
            {r.map((c) => <button key={c.id} type="button" aria-pressed={on?.id === c.id} onClick={() => setOn(on?.id === c.id ? null : c)} className="k-key min-h-[66px] flex-[1_1_42%] px-3 text-lg font-bold leading-tight lg:flex-[1_1_0] lg:text-xl">{name(c)}</button>)}
            {[...Array(1 + (i % 2))].map((_, k) => cap(i * 3 + 2 - (i % 2) + k))}
          </div>
        ))}
        <div className="flex flex-wrap gap-3.5 lg:gap-4">
          {site.phone && <a href={telLink(site.phone)} className="k-key flex min-h-[66px] flex-1 items-center justify-center gap-2 px-4 text-lg font-bold lg:flex-none lg:text-xl"><Phone className="h-5 w-5" aria-hidden />{site.phone}</a>}
          <Link to="/contact" className="k-main order-first flex min-h-[66px] basis-full items-center justify-center px-4 text-xl font-bold lg:order-none lg:basis-0 lg:grow lg:text-2xl">{t('ask_admission')}</Link>
          <Link to="/courses" className="k-key flex min-h-[66px] flex-1 items-center justify-center px-6 text-lg font-bold lg:flex-none lg:text-xl">{t('all_courses')}</Link>
        </div>
      </div>
    </section>
  );
}

const Box: Design['Box'] = ({ title, children, first, className }) => {
  const H = first ? 'h1' : 'h2';
  return <section className={cn(wrap, 'py-5')}><div className={cn('rounded-[1.75rem] bg-white p-6 sm:p-10 lg:p-14', className)}><H className={cn('lh-tight pb-7 font-bold', first ? 'text-[clamp(2.25rem,5vw,4rem)]' : 'text-[clamp(1.9rem,3.6vw,2.75rem)]')}>{title}</H>{children}</div></section>;
};
const CourseList: Design['CourseList'] = ({ site, list }) => {
  const { t, name, text, time } = useWords(site);
  return <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{list.map((c) => <li key={c.id} className="flex flex-col gap-2 rounded-[1.25rem] bg-[var(--page)] p-6"><h3 className="text-2xl font-bold leading-tight">{name(c)}</h3><p className="flex-1 text-lg">{text(c)}</p><p className="text-lg font-bold">{time(c)}</p><Link to={`/contact?course=${c.id}`} className="k-key mt-2 flex min-h-[50px] items-center justify-center px-4 text-lg font-bold">{t('ask_this')}</Link></li>)}</ul>;
};
function Home({ site }: P) {
  const { t, points, faqs, services } = useWords(site);
  return (
    <>
      <Keyboard site={site} />
      {points.length > 0 && <Box title={t('what_you_get')}><Points site={site} className="xl:grid-cols-3" /></Box>}
      {site.photos.length > 0 && <Box title={t('gallery')}><Photos site={site} max={3} /></Box>}
      <div className={cn(wrap, 'grid gap-5 py-5 lg:grid-cols-2')}>
        <div className="rounded-[1.75rem] bg-white p-6 sm:p-10"><h2 className="pb-5 text-4xl font-bold">{t('visit_us')}</h2><Visit site={site} />{services && <><h3 className="pt-7 text-2xl font-bold">{t('site_services')}</h3><p className="whitespace-pre-line pt-1 text-lg">{services}</p></>}</div>
        <div className="rounded-[1.75rem] bg-white p-6 sm:p-10"><h2 className="pb-5 text-4xl font-bold">{t('admission_enquiry')}</h2><EnquiryForm site={site} short /></div>
      </div>
      {faqs.length > 0 && <Box title={t('questions')}><Questions site={site} /></Box>}
    </>
  );
}
const keys: Design = { Frame, Home, Box, CourseList, look: { main: 'k-main', plain: 'k-key', input: 'rounded-xl bg-white border-2 border-[var(--edge)] text-foreground', photo: '[&_img]:rounded-[1.25rem]', point: 'rounded-2xl bg-[var(--page)] p-5', lead: 'text-xl font-medium leading-relaxed', pages: '' } };
export default keys;
