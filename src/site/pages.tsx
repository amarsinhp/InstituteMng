import { ReactNode, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, MessageCircle, Phone } from 'lucide-react';
import { useLang } from '@/hooks/useLang';
import { rpc } from '@/lib/rpc';
import { isMobile, telLink, waLink } from '@/lib/format';
import { Site, SiteCourse, sitePhoto } from '@/lib/site';
import { cn } from '@/lib/utils';

interface P { site: Site }
const wrap = 'mx-auto max-w-6xl px-5';
const h2 = 'text-[clamp(1.9rem,4vw,2.75rem)] font-bold leading-[1.1]';

function useWords(site: Site) {
  const { t, lang } = useLang();
  const both = (en: string | null | undefined, mr: string | null | undefined) => (lang === 'mr' ? mr || en : en) || '';
  const a = site.address ?? {};
  return {
    t, lang, both, keys: site.template === 'keys', name: (c: SiteCourse) => both(c.name, c.name_mr), text: (c: SiteCourse) => both(c.description, c.description_mr),
    address: [a.street, a.city, a.taluka && `${t('tal')} ${a.taluka}`, a.district && `${t('dist')} ${a.district}`, a.pincode].filter(Boolean).join(', '),
  };
}
// The two approved looks: "keys" has raised keyboard keys, "plain" has big quiet text.
function Btn({ keys, main, href, to, children }: { keys: boolean; main?: boolean; href?: string; to?: string; children: ReactNode }) {
  const c = cn('inline-flex min-h-[54px] items-center justify-center gap-2.5 px-6 text-lg font-bold',
    keys ? cn('rounded-[0.875rem] active:translate-y-1', main ? 'bg-primary text-primary-foreground shadow-[0_5px_0_hsl(var(--primary)/0.55)]' : 'bg-white shadow-[0_5px_0_hsl(228_24%_74%)]')
      : cn('rounded-full', main ? 'bg-primary text-primary-foreground' : 'border-2 border-foreground'));
  return to ? <Link to={to} className={c}>{children}</Link> : <a href={href} className={c} {...(href?.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>;
}
function Actions({ site }: P) {
  const { t, keys } = useWords(site);
  return <div className="flex flex-wrap gap-3.5"><Btn keys={keys} main to="/contact">{t('ask_admission')}</Btn>{site.phone && <Btn keys={keys} href={telLink(site.phone)}><Phone className="h-5 w-5" aria-hidden />{site.phone}</Btn>}</div>;
}

function Keyboard({ site }: P) {
  const { t, name, text } = useWords(site);
  const [i, setI] = useState(0);
  const c = site.courses[i];
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-[1.75rem] bg-[#C9CEE0] p-4 sm:p-6">
      <div aria-live="polite" className="flex min-h-[210px] flex-col gap-2 rounded-2xl bg-foreground p-6 text-background">
        <h2 className="text-[28px] font-bold leading-[1.1]">{name(c)}</h2><p className="flex-1 text-lg font-medium">{text(c)}</p><p className="text-lg font-bold text-[#DDF2A6]">{c.duration || t('ask_duration')}</p>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3.5">
        {site.courses.slice(0, 8).map((x, k) => <button key={x.id} type="button" aria-pressed={k === i} onClick={() => setI(k)} className={cn('min-h-[66px] rounded-[0.875rem] px-2 text-lg font-bold leading-tight', k === i ? 'translate-y-1 bg-[#DDF2A6] shadow-[0_2px_0_#8DA24A]' : 'bg-white shadow-[0_6px_0_#9298B8]')}>{name(x)}</button>)}
      </div>
      <Link to="/contact" className="flex min-h-[56px] items-center justify-center rounded-[0.875rem] bg-white text-lg font-bold shadow-[0_5px_0_#9298B8]">{t('not_sure')}</Link>
    </div>
  );
}

function CourseList({ site, list }: P & { list: SiteCourse[] }) {
  const { t, keys, name, text } = useWords(site);
  if (keys) return <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((c) => <li key={c.id} className="flex flex-col gap-2 rounded-[1.25rem] bg-white p-6"><h3 className="text-2xl font-bold leading-tight">{name(c)}</h3><p className="flex-1 text-lg">{text(c)}</p><p className="text-lg font-bold text-primary">{c.duration || t('ask_duration')}</p><Link to={`/contact?course=${c.id}`} className="py-1.5 text-lg font-bold underline underline-offset-4">{t('ask_this')}</Link></li>)}</ul>;
  return <ul>{list.map((c) => <li key={c.id} className="flex flex-wrap items-baseline gap-x-7 gap-y-1 border-b border-border py-5"><h3 className="flex-[1_1_300px] text-[clamp(1.5rem,2.600vw,2rem)] font-semibold leading-tight">{name(c)}</h3><p className="flex-[2_1_380px] text-lg text-muted-foreground">{text(c)}</p><p className="flex-[0_1_190px] text-lg font-semibold text-primary">{c.duration || t('ask_duration')}</p><Link to={`/contact?course=${c.id}`} className="py-1.5 text-lg font-semibold underline underline-offset-4">{t('ask_this')}</Link></li>)}</ul>;
}

function Visit({ site }: P) {
  const { t, both, address } = useWords(site);
  const services = both(site.services, site.services_mr), hours = both(site.hours, site.hours_mr);
  return (
    <section className={cn(wrap, 'grid gap-10 py-16 md:grid-cols-2')}>
      <div className="space-y-3 text-lg"><h2 className={h2}>{t('visit_us')}</h2>{address && <p>{address}</p>}{hours && <p>{hours}</p>}
        {site.branches.length > 0 && <p>{t('branches_at', { names: site.branches.map((b) => b.name).join(', ') })}</p>}
        {site.map_url && <a href={site.map_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 py-1.5 font-bold text-primary underline underline-offset-4"><MapPin className="h-5 w-5" aria-hidden />{t('open_map')}</a>}</div>
      {services && <div className="space-y-3 text-lg"><h2 className={h2}>{t('site_services')}</h2><p className="whitespace-pre-line">{services}</p></div>}
    </section>
  );
}

export function HomePage({ site }: P) {
  const { t, lang, keys, both } = useWords(site);
  const tagline = both(site.tagline, site.tagline_mr) || t('tagline_default', { place: site.address?.city || site.name });
  const about = both(site.about, site.about_mr);
  const photo = site.photos[0];
  const intro = <div className="flex min-w-0 flex-col gap-6"><h1 className={cn('text-balance font-bold', keys ? 'text-[clamp(2.4rem,5.500vw,4.500rem)]' : 'text-[clamp(2.4rem,6vw,4.750rem)]', lang === 'mr' ? 'leading-[1.25]' : 'leading-[1.05]')}>{tagline}</h1>{about && <p className="max-w-[34em] text-xl font-medium">{about.length > 240 ? `${about.slice(0, 240).replace(/\s+\S*$/, '')}...` : about}</p>}<Actions site={site} /></div>;
  return <>
    {keys && site.courses.length > 0 ? <section className={cn(wrap, 'grid items-center gap-10 pb-16 pt-8 lg:grid-cols-2')}>{intro}<Keyboard site={site} /></section>
      : <section className={cn(wrap, 'grid items-center gap-10 pb-16 pt-10', photo && 'lg:grid-cols-[3fr_2fr]')}>{intro}{photo && <img src={sitePhoto(photo.path)} alt={both(photo.caption, photo.caption_mr)} className="aspect-[4/3] w-full rounded-lg object-cover" />}</section>}
    {site.courses.length > 0 && <section className={cn(!keys && 'border-t border-border')}><div className={cn(wrap, 'space-y-7 py-16')}><h2 className={h2}>{t('our_courses')}</h2><CourseList site={site} list={site.courses.slice(0, 6)} />{site.courses.length > 6 && <Btn keys={keys} to="/courses">{t('all_courses')}</Btn>}</div></section>}
    {keys && photo && <section className={cn(wrap, 'grid gap-4 pt-16 sm:grid-cols-3')}>{site.photos.slice(0, 3).map((p) => <img key={p.path} src={sitePhoto(p.path)} alt={both(p.caption, p.caption_mr)} loading="lazy" className="aspect-[4/3] w-full rounded-[1.25rem] object-cover" />)}</section>}
    <Visit site={site} />
  </>;
}

export function Courses({ site }: P) {
  const { t } = useWords(site);
  return <section className={cn(wrap, 'space-y-8 py-12')}><h1 className="text-[clamp(2.250rem,5vw,3.750rem)] font-bold leading-tight">{t('our_courses')}</h1>{site.courses.length ? <CourseList site={site} list={site.courses} /> : <p className="text-xl">{t('courses_soon')}</p>}<Actions site={site} /></section>;
}
export function Gallery({ site }: P) {
  const { t, both } = useWords(site);
  return <section className={cn(wrap, 'space-y-8 py-12')}><h1 className="text-[clamp(2.250rem,5vw,3.750rem)] font-bold leading-tight">{t('gallery')}</h1>{site.photos.length ? <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{site.photos.map((p) => <li key={p.path}><figure><img src={sitePhoto(p.path)} alt={both(p.caption, p.caption_mr)} loading="lazy" className="aspect-[4/3] w-full rounded-2xl bg-white object-cover" />{both(p.caption, p.caption_mr) && <figcaption className="pt-2 text-lg font-medium">{both(p.caption, p.caption_mr)}</figcaption>}</figure></li>)}</ul> : <p className="text-xl">{t('photos_soon')}</p>}</section>;
}
export function About({ site }: P) {
  const { t, both } = useWords(site);
  return <><section className={cn(wrap, 'space-y-6 py-12')}><h1 className="text-[clamp(2.250rem,5vw,3.750rem)] font-bold leading-tight">{t('about_us')}</h1><p className="max-w-[38em] whitespace-pre-line text-xl leading-relaxed">{both(site.about, site.about_mr) || t('about_default', { name: site.name, place: site.address?.city || '' })}</p><Actions site={site} /></section><Visit site={site} /></>;
}

export function Contact({ site }: P) {
  const { t, keys, name, address, both } = useWords(site);
  const id = useId();
  const courseId = useSearchParams()[0].get('course');
  const wanted = site.courses.find((c) => c.id === courseId);
  const [f, setF] = useState({ name: '', mobile: '', village: '', course: wanted?.name ?? '', question: '', trap: '' });
  const [state, setState] = useState<'open' | 'busy' | 'done'>('open');
  const [bad, setBad] = useState<'name' | 'mobile' | 'send' | 'busy' | 'closed' | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const send = async () => {
    if (f.name.trim().length < 2) { setBad('name'); return; }
    if (!isMobile(f.mobile)) { setBad('mobile'); return; }
    setState('busy'); setBad(null);
    try {
      const r = await rpc<'ok' | 'name' | 'mobile' | 'busy' | 'closed'>('submit_enquiry', { _slug: site.slug, _name: f.name, _mobile: f.mobile, _village: f.village, _course: f.course, _question: f.question, _trap: f.trap });
      if (r === 'ok') { setState('done'); return; }
      setBad(r);
    } catch { setBad('send'); }
    setState('open');
  };
  const box = 'h-[54px] w-full rounded-xl border-2 border-input bg-white px-3.5 text-lg';
  const label = 'flex flex-col gap-1.5 text-lg font-semibold';
  return (
    <section className={cn(wrap, 'grid gap-12 py-12 lg:grid-cols-[2fr_3fr]')}>
      <div className="space-y-5 text-lg"><h1 className="text-[clamp(2.250rem,5vw,3.750rem)] font-bold leading-tight">{t('contact')}</h1>
        {address && <p>{address}</p>}{both(site.hours, site.hours_mr) && <p>{both(site.hours, site.hours_mr)}</p>}
        <div className="flex flex-wrap gap-3.5">{site.phone && <Btn keys={keys} href={telLink(site.phone)}><Phone className="h-5 w-5" aria-hidden />{site.phone}</Btn>}{isMobile(site.whatsapp) && <Btn keys={keys} href={waLink(site.whatsapp!)}><MessageCircle className="h-5 w-5" aria-hidden />WhatsApp</Btn>}{site.map_url && <Btn keys={keys} href={site.map_url}><MapPin className="h-5 w-5" aria-hidden />{t('open_map')}</Btn>}</div>
        {site.branches.map((b) => <p key={b.name}><b>{b.name}</b>{b.phone && <>: <a href={telLink(b.phone)} className="underline">{b.phone}</a></>}</p>)}
      </div>
      <div className="rounded-[1.5rem] bg-white p-6 sm:p-8" aria-live="polite">
        {state === 'done' ? <div className="space-y-3 py-10 text-center"><h2 className={h2}>{t('enquiry_sent')}</h2><p className="text-lg">{t('enquiry_sent_text')}</p></div> : (
          <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (state === 'open') send(); }}>
            <div className="sm:col-span-2"><h2 className="text-3xl font-bold leading-tight">{t('admission_enquiry')}</h2><p className="text-lg text-muted-foreground">{t('admission_enquiry_text')}</p></div>
            <label className={label}>{t('your_name')}<input className={box} autoComplete="name" value={f.name} onChange={set('name')} aria-invalid={bad === 'name'} aria-describedby={bad === 'name' ? id : undefined} /></label>
            <label className={label}>{t('mobile')}<input className={box} type="tel" inputMode="numeric" autoComplete="tel-national" value={f.mobile} onChange={set('mobile')} aria-invalid={bad === 'mobile'} aria-describedby={bad === 'mobile' ? id : undefined} /></label>
            <label className={label}>{t('village')}<input className={box} autoComplete="address-level2" value={f.village} onChange={set('village')} /></label>
            <label className={label}>{t('course')}<select className={box} value={f.course} onChange={set('course')}><option value="">{t('not_sure_yet')}</option>{site.courses.map((c) => <option key={c.id} value={c.name}>{name(c)}</option>)}</select></label>
            <label className={cn(label, 'sm:col-span-2')}>{t('your_question')}<input className={box} value={f.question} onChange={set('question')} /></label>
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" value={f.trap} onChange={set('trap')} />
            {bad && <p id={id} role="alert" className="rounded-xl bg-tile-rose p-3.5 text-lg font-medium sm:col-span-2">{t({ name: 'write_name', mobile: 'mobile_error', send: 'no_internet_text', busy: 'try_later', closed: 'enquiry_closed' }[bad] as 'write_name')}</p>}
            <button type="submit" disabled={state === 'busy'} className={cn('min-h-[58px] bg-primary px-8 text-xl font-bold text-primary-foreground disabled:opacity-60 sm:col-span-2', keys ? 'rounded-[0.875rem]' : 'rounded-full')}>{t(state === 'busy' ? 'sending' : 'send_enquiry')}</button>
            <p className="text-base text-muted-foreground sm:col-span-2">{t('enquiry_privacy')} <Link to="/privacy" className="underline">{t('privacy')}</Link></p>
          </form>
        )}
      </div>
    </section>
  );
}

export function Privacy({ site }: P) {
  const { t, address } = useWords(site);
  return (
    <section className={cn(wrap, 'max-w-3xl space-y-7 py-12 text-lg leading-relaxed')}>
      <h1 className="text-[clamp(2.250rem,5vw,3.750rem)] font-bold leading-tight">{t('privacy')}</h1>
      {([1, 2, 3, 4, 5] as const).map((n) => <div key={n} className="space-y-1.5"><h2 className="text-2xl font-bold">{t(`privacy_h${n}`)}</h2><p>{t(`privacy_p${n}`, { name: site.name, phone: site.phone ?? '', address })}</p></div>)}
    </section>
  );
}
