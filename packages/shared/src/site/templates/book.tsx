import '@fontsource/kalam/700.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import { Link } from 'react-router-dom';
import { cn } from '@shared/lib/utils';
import { Actions, EnquiryForm, Footer, LangButton, Login, Logo, Nav, PhoneBar, Photos, Points, Questions, Visit } from '../parts';
import { Design, P, useWords } from '../words';

const wrap = 'mx-auto w-full max-w-[84rem] px-2.5 sm:px-6 lg:px-10';

// The cover of the book is the header, with the paper label every notebook has.
const Frame: Design['Frame'] = ({ site, nav, children }) => (
  <>
    <header className={cn(wrap, 'relative flex items-center gap-3 py-5 lg:gap-5')}>
      <Link to="/" className="b-label mr-auto flex min-w-0 items-center gap-3 px-3.5 py-2 text-xl leading-tight lg:text-2xl"><Logo site={site} className="h-11 w-11 rounded-full text-base" /><span className="b-hand line-clamp-2 pt-1">{site.name}</span></Link>
      <LangButton site={site} className="text-lg text-[#2B1B05] lg:order-last" /><Login site={site} className="hidden text-lg text-[#2B1B05] sm:flex lg:order-last" />
      <Nav nav={nav} line="gap-1" item="px-3 text-lg font-bold text-[#2B1B05] underline-offset-8" on="underline decoration-[3px]" button="b-label" sheet="b-label mx-2.5 p-3 [&_a]:min-h-[52px] [&_a]:!text-[#1D2B6B] shadow-xl" />
    </header>
    <main id="content" className={wrap}>{children}</main>
    <Footer site={site} className={cn(wrap, 'pb-24 pt-10 text-[#2B1B05] lg:pb-10')} />
    <PhoneBar site={site} className="bg-white" />
  </>
);
const Box: Design['Box'] = ({ title, children, first, className }) => {
  const H = first ? 'h1' : 'h2';
  return <section className={cn('b-page border-t-2 border-[#C08F54] first:border-0', className)}><H className={cn('b-hand rule-2', first ? 'text-[clamp(2.1rem,4.6vw,3.5rem)]' : 'text-[clamp(1.9rem,3.4vw,2.6rem)]')}>{title}</H>{children}</section>;
};
// The index page of a school notebook: number, subject, duration.
const CourseList: Design['CourseList'] = ({ site, list }) => {
  const { t, name, text, time } = useWords(site);
  return (
    <table className="w-full bg-white/80 text-left text-lg [&_td]:border [&_td]:border-[#8EA6D6] [&_td]:p-3 [&_th]:border [&_th]:border-[#8EA6D6] [&_th]:p-3">
      <thead><tr className="text-base"><th className="w-14">{t('sr_no')}</th><th>{t('course')}</th><th className="hidden w-48 sm:table-cell">{t('duration')}</th></tr></thead>
      <tbody>{list.map((c, i) => <tr key={c.id} className="align-top"><td className="b-hand text-center text-xl">{i + 1}</td><td><Link to={`/contact?course=${c.id}`} className="b-hand text-2xl leading-snug underline decoration-1 underline-offset-4">{name(c)}</Link><p className="leading-snug">{text(c)}</p><p className="font-bold sm:hidden">{time(c)}</p></td><td className="hidden font-bold sm:table-cell">{time(c)}</td></tr>)}</tbody>
    </table>
  );
};
function Home({ site }: P) {
  const { t, tagline, short, points, faqs, services } = useWords(site);
  const left = 'lg:border-r-2 lg:border-[#C9CFDD] lg:shadow-[inset_-26px_0_26px_-26px_rgb(20_30_70/.45)]';
  const right = 'lg:shadow-[inset_26px_0_26px_-26px_rgb(20_30_70/.45)]';
  return (
    <div className="overflow-hidden rounded-md shadow-[0_18px_40px_rgb(50_28_0/.4)]">
      <div className="grid lg:grid-cols-2">
        <section className={cn('b-page', left)}>
          <h1 className="b-hand rule-2 pt-[var(--line)] text-[clamp(2.3rem,4.4vw,3.6rem)]">{tagline}</h1>
          <p className="rule pb-[var(--line)]">{short}</p>
          <Actions site={site} />
          {points.length > 0 && <div className="pt-[calc(var(--line)*2)]"><h2 className="b-hand rule text-2xl">{t('what_you_get')}</h2><Points site={site} className="gap-0 sm:grid-cols-1" /></div>}
          {faqs.length > 0 && <><h2 className="b-hand rule-2 pt-4 text-3xl">{t('questions')}</h2><Questions site={site} /></>}
        </section>
        <section className={cn('b-page border-t-2 border-[#C08F54] lg:border-t-0', right)}><h2 className="b-hand rule-2 text-center text-[clamp(2rem,3.4vw,2.6rem)]">{t('index_page')}</h2><CourseList site={site} list={site.courses.slice(0, 7)} /><Link to="/courses" className="rule inline-block pt-[var(--line)] font-bold underline underline-offset-4">{t('all_courses')}</Link></section>
      </div>
      {site.photos.length > 0 && <Box title={t('gallery')}><Photos site={site} max={3} /></Box>}
      <div className="grid border-t-2 border-[#C08F54] lg:grid-cols-2">
        <section className={cn('b-page', left)}><h2 className="b-hand rule-2 text-[clamp(1.9rem,3.4vw,2.6rem)]">{t('visit_us')}</h2><Visit site={site} />{services && <><h2 className="b-hand rule-2 text-3xl">{t('site_services')}</h2><p className="rule whitespace-pre-line">{services}</p></>}</section>
        <section className={cn('b-page border-t-2 border-[#C08F54] lg:border-t-0', right)}><h2 className="b-hand rule-2 text-[clamp(1.9rem,3.4vw,2.6rem)]">{t('admission_enquiry')}</h2><EnquiryForm site={site} short /></section>
      </div>
    </div>
  );
}
const book: Design = { Frame, Home, Box, CourseList, look: { main: 'b-main', plain: 'b-plain', input: 'rounded bg-white border-2 border-[#8EA6D6] text-foreground', photo: 'bg-white p-2.5 pb-3 shadow-[0_3px_10px_rgb(20_30_70/.3)]', point: '!gap-2 rule !leading-[var(--line)] !font-semibold [&_svg]:!mt-1.5 [&_svg]:text-[#E2526B]', lead: 'rule', pages: 'overflow-hidden rounded-md shadow-[0_18px_40px_rgb(50_28_0/.4)]' } };
export default book;
