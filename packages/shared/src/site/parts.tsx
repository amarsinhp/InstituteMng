import { ReactNode, useId, useState } from 'react';
import { Link, NavLink, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, MapPin, Menu, MessageCircle, Phone, X } from 'lucide-react';
import { rpc } from '@shared/lib/rpc';
import { brandInitials, isMobile, telLink, waLink } from '@shared/lib/format';
import { siteLinks, sitePhoto } from '@shared/lib/site';
import { cn } from '@shared/lib/utils';
import { P, useLook, useWords } from './words';

export function Btn({ main, href, to, className, children }: { main?: boolean; href?: string; to?: string; className?: string; children: ReactNode }) {
  const look = useLook();
  const c = cn('inline-flex min-h-[54px] items-center justify-center gap-2.5 px-6 text-lg font-bold', main ? look.main : look.plain, className);
  return to ? <Link to={to} className={c}>{children}</Link> : <a href={href} className={c} {...(href?.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>;
}
export function Actions({ site }: P) {
  const { t } = useWords(site);
  return <div className="flex flex-wrap gap-3.5"><Btn main to="/contact">{t('ask_admission')}</Btn>{site.phone && <Btn href={telLink(site.phone)}><Phone className="h-5 w-5" aria-hidden />{site.phone}</Btn>}</div>;
}
export function Logo({ site, className }: P & { className?: string }) {
  return site.logo_url ? <img src={site.logo_url} alt="" className={cn('shrink-0 bg-white object-contain', className)} /> : <span aria-hidden className={cn('flex shrink-0 items-center justify-center bg-primary font-bold text-primary-foreground', className)}>{brandInitials(site.short_name || site.name || 'A')}</span>;
}
export function LangButton({ site, className }: P & { className?: string }) {
  const { lang, setLang } = useWords(site);
  return <button type="button" lang={lang === 'en' ? 'mr' : 'en'} className={cn('min-h-[44px] px-2.5 font-semibold', className)} onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}>{lang === 'en' ? 'मराठी' : 'English'}</button>;
}
export function Login({ site, className }: P & { className?: string }) {
  const { t } = useWords(site);
  return <a href={siteLinks(site.slug, site).portal} className={cn('flex min-h-[44px] items-center px-2.5 font-semibold', className)}>{t('login')}</a>;
}
// One line on a computer, a button with a list on a phone.
export function Nav({ nav, line, item, on, button, sheet }: { nav: [string, string][]; line: string; item: string; on: string; button: string; sheet: string }) {
  const { t } = useWords({} as P['site']);
  const [open, setOpen] = useState(false);
  const link = (close: boolean) => nav.map(([p, label]) => <NavLink key={p} to={p} end onClick={() => close && setOpen(false)} className={({ isActive }) => cn('flex min-h-[44px] items-center', item, isActive && on)}>{label}</NavLink>);
  return (
    <>
      <nav aria-label={t('main_menu')} className={cn('hidden lg:flex', line)}>{link(false)}</nav>
      <button type="button" aria-expanded={open} aria-label={t('menu')} onClick={() => setOpen(!open)} className={cn('flex h-11 w-11 items-center justify-center lg:hidden', button)}>{open ? <X aria-hidden /> : <Menu aria-hidden />}</button>
      {open && <nav aria-label={t('main_menu')} className={cn('absolute inset-x-0 top-full z-40 flex flex-col lg:hidden', sheet)}>{link(true)}</nav>}
    </>
  );
}
export function Points({ site, className }: P & { className?: string }) {
  const { points } = useWords(site);
  const look = useLook();
  return <ul className={cn('grid gap-3 sm:grid-cols-2', className)}>{points.map((p) => <li key={p} className={cn('flex items-start gap-3 text-lg font-medium leading-snug', look.point)}><Check className="mt-0.5 h-6 w-6 shrink-0" strokeWidth={3} aria-hidden />{p}</li>)}</ul>;
}
export function Questions({ site }: P) {
  const { faqs } = useWords(site);
  return <div className="divide-y divide-current/20 border-y border-current/20">{faqs.map((f) => (
    <details key={f.q} className="group"><summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-4 py-3 text-xl font-bold leading-snug [&::-webkit-details-marker]:hidden"><span className="flex-1">{f.q}</span><ChevronDown className="h-6 w-6 shrink-0 transition-transform group-open:rotate-180" aria-hidden /></summary><p className="max-w-[60ch] pb-5 text-lg leading-relaxed">{f.a}</p></details>
  ))}</div>;
}
export function Visit({ site }: P) {
  const { t, address, hours } = useWords(site);
  const row = 'border-t border-current/20 py-3.5 first:border-0 first:pt-0';
  return (
    <dl className="text-lg [&_dt]:text-base [&_dt]:opacity-75 [&_dd]:font-semibold">
      {address && <div className={row}><dt>{t('address')}</dt><dd>{address}</dd>{site.map_url && <a href={site.map_url} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-2 font-bold underline underline-offset-4"><MapPin className="h-5 w-5" aria-hidden />{t('open_map')}</a>}</div>}
      {hours && <div className={row}><dt>{t('site_hours')}</dt><dd>{hours}</dd></div>}
      {site.phone && <div className={row}><dt>{t('phone')}</dt><dd><a className="inline-flex min-h-[44px] items-center text-2xl font-bold" href={telLink(site.phone)}>{site.phone}</a></dd></div>}
      {site.branches.length > 0 && <div className={row}><dt>{t('branches')}</dt><dd>{site.branches.map((b) => b.name).join(', ')}</dd></div>}
    </dl>
  );
}
export function Photos({ site, max }: P & { max?: number }) {
  const { both } = useWords(site);
  const look = useLook();
  return <ul className={cn('grid gap-4 sm:grid-cols-2', max === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4')}>{site.photos.slice(0, max).map((p) => { const c = both(p.caption, p.caption_mr); return <li key={p.path}><figure className={look.photo}><img src={sitePhoto(p.path)} alt={c} loading="lazy" className="aspect-[4/3] w-full object-cover" />{c && <figcaption className="px-1 pt-2 text-lg font-medium">{c}</figcaption>}</figure></li>; })}</ul>;
}
// On a phone the three ways to reach the institute stay under the thumb.
export function PhoneBar({ site, className }: P & { className?: string }) {
  const { t } = useWords(site);
  if (!site.phone) return null;
  const c = 'flex min-h-[52px] flex-1 items-center justify-center gap-2 text-base font-bold';
  return (
    <div className={cn('fixed inset-x-0 bottom-0 z-30 flex pb-[env(safe-area-inset-bottom,0px)] lg:hidden', className)}>
      <a className={c} href={telLink(site.phone)}><Phone className="h-5 w-5" aria-hidden />{t('call')}</a>
      {isMobile(site.whatsapp) && <a className={c} target="_blank" rel="noreferrer" href={waLink(site.whatsapp!)}><MessageCircle className="h-5 w-5" aria-hidden />{t('whatsapp')}</a>}
      <Link className={cn(c, 'bg-primary text-primary-foreground')} to="/contact">{t('admission')}</Link>
    </div>
  );
}

export function EnquiryForm({ site, short }: P & { short?: boolean }) {
  const { t, name } = useWords(site);
  const look = useLook();
  const id = useId();
  const params = useSearchParams()[0];
  const [f, setF] = useState({ name: '', mobile: '', village: '', course: site.courses.find((c) => c.id === params.get('course'))?.name ?? '', question: '', trap: '' });
  const [state, setState] = useState<'open' | 'busy' | 'done'>('open');
  const [bad, setBad] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setBad(null); };
  const send = async () => {
    if (f.name.trim().length < 2) return setBad('name');
    if (!isMobile(f.mobile)) return setBad('mobile');
    setState('busy');
    try {
      const r = await rpc<string>('submit_enquiry', { _slug: site.slug, _name: f.name, _mobile: f.mobile, _village: f.village, _course: f.course, _question: f.question, _trap: f.trap });
      if (r === 'ok') setState('done'); else { setBad(r); setState('open'); }
    } catch { setBad('send'); setState('open'); }
  };
  const box = cn('mt-1.5 block h-[54px] w-full px-4 text-lg font-medium', look.input);
  const label = 'block text-lg font-bold';
  if (state === 'done') return <div role="status" className="space-y-2 py-6"><h3 className="text-3xl font-bold">{t('enquiry_sent')}</h3><p className="text-xl">{t('enquiry_sent_text')}</p></div>;
  return (
    <form noValidate className={cn('grid gap-4', !short && 'sm:grid-cols-2')} onSubmit={(e) => { e.preventDefault(); if (state === 'open') send(); }}>
      <label className={label}>{t('your_name')}<input className={box} autoComplete="name" value={f.name} onChange={set('name')} aria-invalid={bad === 'name'} aria-describedby={bad === 'name' ? id : undefined} /></label>
      <label className={label}>{t('mobile')}<input className={box} type="tel" inputMode="numeric" autoComplete="tel-national" value={f.mobile} onChange={set('mobile')} aria-invalid={bad === 'mobile'} aria-describedby={bad === 'mobile' ? id : undefined} /></label>
      {!short && <label className={label}>{t('village')}<input className={box} autoComplete="address-level2" value={f.village} onChange={set('village')} /></label>}
      <label className={label}>{t('course')}<select className={box} value={f.course} onChange={set('course')}><option value="">{t('not_sure_yet')}</option>{site.courses.map((c) => <option key={c.id} value={c.name}>{name(c)}</option>)}</select></label>
      {!short && <label className={cn(label, 'sm:col-span-2')}>{t('your_question')}<input className={box} value={f.question} onChange={set('question')} /></label>}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" value={f.trap} onChange={set('trap')} />
      {bad && <p id={id} role="alert" className={cn('rounded-lg bg-tile-rose p-3.5 text-lg font-medium text-foreground', !short && 'sm:col-span-2')}>{t({ name: 'write_name', mobile: 'mobile_error', send: 'no_internet_text', busy: 'try_later', closed: 'enquiry_closed' }[bad] as 'write_name')}</p>}
      <button type="submit" disabled={state === 'busy'} className={cn('min-h-[58px] px-8 text-xl font-bold disabled:opacity-60', look.main, !short && 'sm:col-span-2')}>{t(state === 'busy' ? 'sending' : 'send_enquiry')}</button>
      <p className={cn('text-base opacity-80', !short && 'sm:col-span-2')}>{t('enquiry_privacy')} <Link to="/privacy" className="underline">{t('privacy')}</Link></p>
    </form>
  );
}
export function Footer({ site, className }: P & { className?: string }) {
  const { t, town } = useWords(site);
  return <footer className={cn('flex flex-wrap items-center gap-x-7 gap-y-1 text-lg font-semibold', className)}><span className="mr-auto">{[site.name, town].filter(Boolean).join(', ')}</span><Link to="/contact" className="py-2.5">{t('contact')}</Link><Link to="/privacy" className="py-2.5">{t('privacy')}</Link></footer>;
}
