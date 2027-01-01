import '@fontsource-variable/anek-devanagari';
import '@fontsource/tiro-devanagari-marathi/400.css';
import { Link } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { telLink } from '@shared/lib/format';
import { sitePhoto } from '@shared/lib/site';
import { cn } from '@shared/lib/utils';
import { EnquiryForm, Footer, LangButton, Login, Logo, Nav, PhoneBar, Photos, Points, Questions, Visit } from '../parts';
import { Design, P, useWords } from '../words';

const wrap = 'mx-auto w-full max-w-[84rem] px-5 sm:px-8 lg:px-12';

const Frame: Design['Frame'] = ({ site, nav, children }) => {
  const { hours, town } = useWords(site);
  return (
    <>
      <div className="bg-[var(--deep)] text-white"><div className={cn(wrap, 'flex min-h-[44px] items-center gap-6 text-base')}><span className="mr-auto line-clamp-1">{hours || town}</span>{site.phone && <a href={telLink(site.phone)} className="hidden min-h-[44px] items-center gap-2 font-semibold sm:flex"><Phone className="h-4 w-4" aria-hidden />{site.phone}</a>}<LangButton site={site} className="px-0 text-base" /><Login site={site} className="px-0 text-base" /></div></div>
      <header className="relative border-b border-[#D3DAE3] bg-white"><div className={cn(wrap, 'flex items-center gap-4 py-4')}>
        <Link to="/" className="mr-auto flex min-w-0 items-center gap-4"><Logo site={site} className="h-14 w-14 rounded-full text-xl" /><span className="c-serif line-clamp-2 text-2xl leading-tight lg:text-[2rem]">{site.name}</span></Link>
        <Nav nav={nav} line="gap-6 xl:gap-8" item="border-b-2 border-transparent text-lg font-medium" on="!border-primary text-primary" button="border border-[#B8C2CF]" sheet="border-b border-[#D3DAE3] bg-white px-5 pb-4 shadow-lg [&_a]:min-h-[52px] [&_a]:!border-b-0" />
      </div></header>
      <main id="content">{children}</main>
      <footer className="bg-[var(--deep)] text-white"><Footer site={site} className={cn(wrap, 'pb-24 pt-9 font-medium lg:pb-9')} /></footer>
      <PhoneBar site={site} className="border-t border-[#D3DAE3] bg-white" />
    </>
  );
};
// Drawn front of the institute with its own name on the board. Used until a real photo is added.
function Front({ site }: P) {
  const { town } = useWords(site);
  return (
    <div aria-hidden className="mx-auto w-full max-w-[34rem] self-end">
      <div className="mx-[7%] flex h-5 gap-[6%] px-[4%]">{[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className="flex-1 border-x-2 border-t-2 border-white/60" />)}</div>
      <div className="mx-[4%] bg-[#F3F6FA] px-[5%] pb-4 pt-4"><div className="grid grid-cols-4 gap-[5%]">{[0, 1, 2, 3].map((i) => <span key={i} className="aspect-[4/5] border-4 border-white bg-[#A9C3DC] shadow-[inset_0_0_0_1px_#8199B3]"><span className="mt-[62%] block h-[3px] bg-white" /></span>)}</div></div>
      <div className="flex min-h-[5.5rem] flex-col items-center justify-center bg-[#FFE28A] px-5 py-3 text-center text-[#2A1D00] shadow-[0_5px_0_rgb(0_0_0/.22)]"><span className="c-serif line-clamp-2 text-[clamp(1.25rem,2.1vw,1.9rem)] leading-tight">{site.name}</span><span className="text-lg font-medium">{town}</span></div>
      <div className="mx-[4%] grid grid-cols-[1fr_1.1fr_1fr] gap-[4%] bg-[#E6ECF3] px-[5%] pt-5">
        {[0, 1, 2].map((i) => i === 1 ? <span key={i} className="flex h-full min-h-[8.5rem] items-end justify-center gap-1 bg-[#23374D] px-2 pt-2"><span className="h-full flex-1 bg-[#3E5B79]" /><span className="h-full flex-1 bg-[#3E5B79]" /></span>
          : <span key={i} className="mb-7 flex h-[6.5rem] items-end justify-center gap-[10%] border-4 border-white bg-[#CFE0F0] px-2 shadow-[inset_0_0_0_1px_#8199B3]">{[0, 1].map((k) => <span key={k} className="mb-1.5 w-[38%]"><span className="block aspect-[4/3] border-[3px] border-[#23374D] bg-[#8FD0B8]" /><span className="mx-auto block h-1.5 w-1.5 bg-[#23374D]" /><span className="block h-[3px] bg-[#23374D]" /></span>)}</span>)}
      </div>
      <div className="h-3 bg-[#B9C4D0]" />
    </div>
  );
}
const Box: Design['Box'] = ({ title, children, first, className }) => {
  const H = first ? 'h1' : 'h2';
  return <section className={cn('border-b border-[#D3DAE3] py-12 lg:py-16', className)}><div className={cn(wrap, !first && 'grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12')}><H className={cn('c-serif lh-tight', first ? 'pb-9 text-[clamp(2.4rem,5vw,4rem)]' : 'text-[clamp(2rem,3vw,2.6rem)]')}>{title}</H><div className="min-w-0">{children}</div></div></section>;
};
const CourseList: Design['CourseList'] = ({ site, list }) => {
  const { t, name, text, time } = useWords(site);
  return <ul className="border-t border-[#D3DAE3]">{list.map((c) => <li key={c.id} className="grid gap-x-8 gap-y-1 border-b border-[#D3DAE3] py-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_minmax(0,3fr)_auto] md:items-baseline"><h3 className="text-2xl font-semibold leading-tight">{name(c)}</h3><p className="text-lg text-[#46566A]">{text(c)}</p><p className="text-lg font-semibold">{time(c)}</p><Link to={`/contact?course=${c.id}`} className="py-1.5 text-lg font-semibold text-primary underline underline-offset-4">{t('ask_admission')}</Link></li>)}</ul>;
};
function Home({ site }: P) {
  const { t, tagline, short, points, faqs, services, both } = useWords(site);
  const photo = site.photos[0];
  return (
    <>
      <section className="bg-primary text-white"><div className={cn(wrap, 'grid gap-10 pt-12 lg:grid-cols-[6fr_5fr] lg:pt-16')}>
        <div className="flex flex-col items-start gap-6 pb-2 lg:pb-20"><h1 className="c-serif lh-tight text-[clamp(2.6rem,5.2vw,4.6rem)]">{tagline}</h1><p className="max-w-[48ch] text-xl leading-relaxed">{short}</p>
          <div className="flex flex-wrap gap-3.5"><Link to="/contact" className="flex min-h-[56px] items-center bg-white px-7 text-lg font-bold text-[var(--deep)]">{t('ask_admission')}</Link><Link to="/courses" className="flex min-h-[56px] items-center border-2 border-white px-7 text-lg font-bold">{t('all_courses')}</Link></div></div>
        {photo ? <img src={sitePhoto(photo.path)} alt={both(photo.caption, photo.caption_mr)} className="h-full max-h-[34rem] min-h-[18rem] w-full object-cover" /> : <Front site={site} />}
      </div></section>
      {site.courses.length > 0 && <Box title={t('our_courses')}><CourseList site={site} list={site.courses.slice(0, 6)} /></Box>}
      {points.length > 0 && <Box title={t('what_you_get')} className="bg-[var(--soft)]"><Points site={site} /></Box>}
      {services && <Box title={t('site_services')}><p className="max-w-[60ch] whitespace-pre-line text-xl leading-relaxed">{services}</p></Box>}
      {site.photos.length > 1 && <Box title={t('gallery')}><Photos site={site} max={3} /></Box>}
      {faqs.length > 0 && <Box title={t('questions')}><Questions site={site} /></Box>}
      <section className="bg-[var(--soft)] py-12 lg:py-16"><div className={cn(wrap, 'grid gap-12 lg:grid-cols-2')}><div><h2 className="c-serif pb-6 text-[clamp(2rem,3vw,2.6rem)]">{t('visit_us')}</h2><Visit site={site} /></div><div className="border-t-4 border-primary bg-white p-6 sm:p-9"><h2 className="c-serif pb-5 text-3xl">{t('admission_enquiry')}</h2><EnquiryForm site={site} short /></div></div></section>
    </>
  );
}
const campus: Design = { Frame, Home, Box, CourseList, look: { main: 'bg-primary text-primary-foreground', plain: 'border-2 border-primary text-primary', input: 'bg-white border border-[#8493A5] text-foreground', photo: '', point: 'border-l-4 border-primary bg-white px-5 py-4 [&_svg]:hidden', lead: 'text-xl leading-relaxed', pages: '' } };
export default campus;
