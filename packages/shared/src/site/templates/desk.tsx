import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import { ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Folder, FolderOpen, Image, Info, MapPin, Minus, Phone, X } from 'lucide-react';
import { telLink } from '@shared/lib/format';
import { sitePhoto } from '@shared/lib/site';
import { cn } from '@shared/lib/utils';
import { Actions, EnquiryForm, Footer, LangButton, Login, Logo, Nav, Photos, Points, Questions, Visit } from '../parts';
import { Design, P, useWords } from '../words';

const wrap = 'mx-auto w-full max-w-[88rem] px-3 sm:px-6';

function Win({ title, children, level = 'h2', className, body }: { title: string; children: ReactNode; level?: 'h1' | 'h2' | 'div'; className?: string; body?: string }) {
  const H = level;
  return (
    <section className={cn('d-win flex min-w-0 flex-col', className)}>
      <div className="d-bar flex items-center gap-3 pl-4 pr-3"><H className="flex-1 truncate text-lg font-bold">{title}</H><span aria-hidden className="flex gap-3 opacity-60"><Minus className="h-5 w-5" /><Copy className="h-4 w-4 translate-y-0.5" /><X className="h-5 w-5" /></span></div>
      <div className={cn('flex-1', body ?? 'p-5 sm:p-8')}>{children}</div>
    </section>
  );
}
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 20000); return () => clearInterval(id); }, []);
  return <time className="hidden px-3 text-base font-semibold sm:block">{now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</time>;
}
const Frame: Design['Frame'] = ({ site, nav, children }) => {
  const { t } = useWords(site);
  return (
    <>
      <main id="content" className="pb-28 pt-3 sm:pt-6">{children}<Footer site={site} className={cn(wrap, 'pt-8 text-white [text-shadow:0_1px_3px_rgb(0_0_0/.45)]')} /></main>
      <header className="fixed inset-x-0 bottom-0 z-30 bg-[#F1F3F8] shadow-[0_-1px_0_rgb(20_22_40/.3)]">
        <div className="relative flex min-h-[3.75rem] items-center gap-2 px-2 pb-[env(safe-area-inset-bottom,0px)] [&_nav]:!bottom-full [&_nav]:!top-auto lg:[&_nav]:!bottom-auto">
          <Nav nav={nav} line="order-2 gap-1" item="px-3.5 text-lg font-semibold rounded-md" on="bg-white shadow-[inset_0_-3px_0_hsl(var(--primary))]" button="rounded-md bg-primary text-primary-foreground" sheet="d-win m-2 w-64 p-2" />
          <Link to="/" className="order-1 flex min-w-0 items-center gap-2.5 text-lg font-bold leading-tight lg:pr-4"><Logo site={site} className="h-10 w-10 rounded-md text-base" /><span className="line-clamp-2">{site.short_name}</span></Link>
          <span className="order-3 ml-auto flex shrink-0 items-center"><LangButton site={site} className="text-base" /><Login site={site} className="text-base" />{site.phone && <a href={telLink(site.phone)} aria-label={t('call')} className="d-main flex min-h-[44px] items-center gap-2 px-3.5 text-base font-bold"><Phone className="h-5 w-5" aria-hidden /><span className="hidden lg:inline">{site.phone}</span></a>}<Clock /></span>
        </div>
      </header>
    </>
  );
};
const Box: Design['Box'] = ({ title, children, first, className }) => <div className={cn(wrap, 'pb-5')}><Win title={title} level={first ? 'h1' : 'h2'} className={className}>{children}</Win></div>;

// Course folders: names at the left, the open folder at the right. On a phone the folder opens in its place.
const CourseList: Design['CourseList'] = ({ site, list }) => {
  const { t, name, text, time } = useWords(site);
  const [i, setI] = useState(0);
  const c = list[i] ?? list[0];
  const open = <><p className="text-xl leading-relaxed">{text(c)}</p><p className="pt-3 text-lg"><b>{t('duration')}:</b> {time(c)}</p><Link to={`/contact?course=${c.id}`} className="d-main mt-5 inline-flex min-h-[50px] items-center px-5 text-lg font-bold">{t('ask_this')}</Link></>;
  return (
    <div className="grid lg:min-h-[23rem] lg:grid-cols-[2fr_3fr]">
      <ul className="lg:border-r lg:border-[#D5D9E3] lg:pr-4">{list.map((x, k) => (
        <li key={x.id}><button type="button" aria-expanded={k === i} onClick={() => setI(k)} className={cn('flex min-h-[54px] w-full items-center gap-3.5 rounded-md px-3 text-left text-xl font-semibold leading-tight', k === i && 'bg-[color-mix(in_oklab,hsl(var(--primary))_14%,#fff)]')}>{k === i ? <FolderOpen className="h-7 w-7 shrink-0 fill-[#FFCB45] text-[#8A6100]" strokeWidth={1.5} aria-hidden /> : <Folder className="h-7 w-7 shrink-0 fill-[#FFCB45] text-[#8A6100]" strokeWidth={1.5} aria-hidden />}{name(x)}</button>{k === i && <div className="px-3 pb-6 pt-2 lg:hidden">{open}</div>}</li>
      ))}</ul>
      <div aria-live="polite" className="hidden p-8 lg:block"><h3 className="pb-3 text-4xl font-bold leading-tight">{name(c)}</h3>{open}</div>
    </div>
  );
};
function Icon({ to, icon: I, children, fill }: { to: string; icon: typeof Folder; children: ReactNode; fill?: boolean }) {
  return <Link to={to} className="flex flex-col items-center gap-1 rounded-md p-2 text-center text-lg font-semibold leading-tight text-white [text-shadow:0_1px_3px_rgb(0_0_0/.55)] hover:bg-white/15"><I className={cn('h-14 w-14', fill ? 'fill-[#FFCB45] text-[#8A6100]' : 'text-white drop-shadow')} strokeWidth={fill ? 1 : 1.6} aria-hidden />{children}</Link>;
}
function Home({ site }: P) {
  const { t, tagline, short, points, faqs, services, both } = useWords(site);
  const photo = site.photos[0];
  return (
    <>
      <div className={cn(wrap, 'grid gap-5 pb-5 lg:grid-cols-[7.5rem_minmax(0,1fr)]')}>
        <div className="order-last grid grid-cols-4 content-start gap-2 lg:order-first lg:grid-cols-1 lg:gap-5 lg:pt-2">
          <Icon to="/courses" icon={Folder} fill>{t('courses')}</Icon>{site.photos.length > 0 && <Icon to="/gallery" icon={Image}>{t('gallery')}</Icon>}<Icon to="/about" icon={Info}>{t('about_us')}</Icon><Icon to="/contact" icon={MapPin}>{t('contact')}</Icon>
        </div>
        <div className="grid gap-5 lg:grid-cols-12 lg:gap-0">
          <Win title={site.name} level="div" className="lg:col-span-8 lg:col-start-1 lg:row-start-1" body="p-6 sm:p-10 lg:py-14 lg:pr-24"><h1 className="lh-tight text-[clamp(2.5rem,5vw,4.5rem)] font-bold">{tagline}</h1><p className="max-w-[52ch] pb-8 pt-5 text-xl leading-relaxed">{short}</p><Actions site={site} /></Win>
          <Win title={photo ? both(photo.caption, photo.caption_mr) || t('gallery') : t('visit_us')} level="div" className="z-10 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:mt-24 lg:self-end" body={photo ? '' : undefined}>{photo ? <img src={sitePhoto(photo.path)} alt="" className="aspect-[4/3] w-full object-cover" /> : <Visit site={site} />}</Win>
        </div>
      </div>
      {site.courses.length > 0 && <Box title={t('our_courses')}><CourseList site={site} list={site.courses.slice(0, 7)} />{site.courses.length > 7 && <Link to="/courses" className="d-btn mt-5 inline-flex min-h-[50px] items-center px-5 text-lg font-bold">{t('all_courses')}</Link>}</Box>}
      <div className={cn(wrap, 'gap-5 lg:columns-2 [&>section]:mb-5 [&>section]:break-inside-avoid')}>
        {points.length > 0 && <Win title={t('what_you_get')}><Points site={site} className="sm:grid-cols-1" /></Win>}
        {photo && <Win title={t('visit_us')}><Visit site={site} /></Win>}
        <Win title={t('admission_enquiry')}><EnquiryForm site={site} short /></Win>
        {services && <Win title={t('site_services')}><p className="whitespace-pre-line text-xl leading-relaxed">{services}</p></Win>}
        {faqs.length > 0 && <Win title={t('questions')}><Questions site={site} /></Win>}
      </div>
      {site.photos.length > 1 && <Box title={t('gallery')}><Photos site={{ ...site, photos: site.photos.slice(1) }} max={3} /></Box>}
    </>
  );
}
const desk: Design = { Frame, Home, Box, CourseList, look: { main: 'd-main', plain: 'd-btn', input: 'rounded-md bg-white border border-[#7C8396] text-foreground', photo: '[&_img]:rounded-md', point: '[&_svg]:text-primary', lead: 'text-xl leading-relaxed', pages: '' } };
export default desk;
