import '@fontsource/khand/600.css';
import '@fontsource/khand/700.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import { Link } from 'react-router-dom';
import { telLink } from '@shared/lib/format';
import { cn } from '@shared/lib/utils';
import { EnquiryForm, Footer, LangButton, Login, Logo, Nav, PhoneBar, Photos, Points, Questions, Visit } from '../parts';
import { Design, P, useWords } from '../words';

const wrap = 'mx-auto w-full max-w-[90rem] px-4 sm:px-8 lg:px-12';

const Frame: Design['Frame'] = ({ site, nav, children }) => (
  <>
    <header className="relative bg-[var(--ink)] text-white"><div className={cn(wrap, 'flex min-h-[4.5rem] items-center gap-3 lg:gap-6')}>
      <Link to="/" className="p-big mr-auto flex min-w-0 items-center gap-3 text-2xl leading-none lg:text-3xl"><Logo site={site} className="h-11 w-11 text-lg" /><span className="line-clamp-2 pt-1">{site.name}</span></Link>
      <LangButton site={site} className="text-lg lg:order-last" /><Login site={site} className="hidden text-lg sm:flex lg:order-last" />
      <Nav nav={nav} line="gap-1" item="px-3.5 text-lg font-bold" on="bg-[#FFD42A] text-[var(--ink)]" button="bg-[#FFD42A] text-[var(--ink)]" sheet="bg-[var(--ink)] px-4 pb-4 text-xl [&_a]:min-h-[54px]" />
    </div></header>
    <main id="content">{children}</main>
    <div className="bg-[var(--ink)] text-white"><Footer site={site} className={cn(wrap, 'pb-24 pt-8 lg:pb-8')} /></div>
    <PhoneBar site={site} className="bg-white" />
  </>
);
const Box: Design['Box'] = ({ title, children, first, className }) => {
  const H = first ? 'h1' : 'h2';
  return <section className={className}><div className={cn(wrap, 'py-12 lg:py-16')}><H className={cn('p-big pb-7', first ? 'text-[clamp(3.2rem,9vw,7rem)]' : 'text-[clamp(2.8rem,6vw,5rem)]', 'leading-none [&:lang(mr)]:leading-tight')}>{title}</H>{children}</div></section>;
};
// Painted stripes, one for each course.
const CourseList: Design['CourseList'] = ({ site, list }) => {
  const { t, name, text, time } = useWords(site);
  return <ul className="-mx-4 sm:mx-0">{list.map((c, i) => <li key={c.id}><Link to={`/contact?course=${c.id}`} aria-label={`${name(c)}: ${t('ask_this')}`} className={cn('grid items-center gap-x-8 gap-y-1 px-4 py-5 sm:px-7 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)_minmax(0,3fr)]', ['bg-primary text-white', 'bg-white text-[var(--ink)]', 'bg-[var(--ink)] text-white'][i % 3])}><h3 className="p-big pt-1.5 text-[clamp(2rem,4.2vw,3.5rem)] leading-[1.05]">{name(c)}</h3><p className="text-lg font-semibold leading-snug">{text(c)}</p><p className="text-xl font-bold">{time(c)}</p></Link></li>)}</ul>;
};
function Home({ site }: P) {
  const { t, tagline, short, points, faqs, services, town } = useWords(site);
  const size = tagline.length < 26 ? 'text-[clamp(4rem,14vw,13rem)]' : tagline.length < 48 ? 'text-[clamp(3.4rem,10.5vw,9.75rem)]' : 'text-[clamp(2.8rem,7.6vw,7rem)]';
  return (
    <>
      <section className="bg-primary"><div className={cn(wrap, 'pb-10 pt-10 lg:pt-14')}><h1 className={cn('p-big p-paint', size, 'leading-[.9] [&:lang(mr)]:leading-[1.15]')}>{tagline}</h1></div></section>
      <section className={cn(wrap, 'grid gap-8 py-9 lg:grid-cols-[1fr_auto] lg:items-center')}><p className="max-w-[58ch] text-xl font-semibold leading-relaxed">{short}</p>
        <div className="flex flex-col items-start gap-3">{site.phone && <a href={telLink(site.phone)} className="p-big text-[clamp(3rem,6.5vw,5.5rem)] leading-none">{site.phone}</a>}<Link to="/contact" className="p-main flex min-h-[58px] w-full items-center justify-center px-7 text-xl font-bold">{t('ask_admission')}</Link></div></section>
      {site.courses.length > 0 && <section className="pb-14"><div className={wrap}><h2 className="sr-only">{t('our_courses')}</h2><CourseList site={site} list={site.courses.slice(0, 6)} />{site.courses.length > 6 && <Link to="/courses" className="inline-block py-5 text-xl font-bold underline underline-offset-4">{t('all_courses')}</Link>}</div></section>}
      {points.length > 0 && <Box title={t('what_you_get')} className="bg-white"><Points site={site} className="gap-x-12 lg:grid-cols-2" /></Box>}
      {site.photos.length > 0 && <Box title={t('gallery')}><Photos site={site} max={3} /></Box>}
      {services && <Box title={t('site_services')} className="bg-primary text-white"><p className="max-w-[56ch] whitespace-pre-line text-2xl font-semibold leading-relaxed">{services}</p></Box>}
      {faqs.length > 0 && <Box title={t('questions')} className={services ? '' : 'bg-white'}><Questions site={site} /></Box>}
      <section className="bg-white"><div className={cn(wrap, 'grid gap-12 py-12 lg:grid-cols-2 lg:py-16')}><div><h2 className="p-big pb-5 text-[clamp(2.8rem,6vw,5rem)] leading-none [&:lang(mr)]:leading-tight">{town ? t('come_to', { place: town }) : t('visit_us')}</h2><Visit site={site} /></div><div><h2 className="p-big pb-5 text-[clamp(2.2rem,4vw,3.4rem)] leading-none [&:lang(mr)]:leading-tight">{t('admission_enquiry')}</h2><EnquiryForm site={site} short /></div></div></section>
    </>
  );
}
const poster: Design = { Frame, Home, Box, CourseList, look: { main: 'p-main', plain: 'p-plain', input: 'bg-white border-[3px] border-[var(--ink)] text-foreground', photo: 'bg-white p-3', point: 'border-b-[3px] border-[var(--ink)] py-4 !text-2xl !font-bold [&_svg]:h-7 [&_svg]:w-7', lead: 'text-xl font-semibold leading-relaxed', pages: 'bg-white' } };
export default poster;
