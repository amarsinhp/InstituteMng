import { lazy, Suspense, useDeferredValue, useEffect, useState } from 'react';
import { Check, Eye, Monitor, Smartphone } from 'lucide-react';
import { Sheet } from '@shared/components/app/Sheet';
import { Button } from '@shared/components/ui/button';
import { Key, Lang, useLang } from '@shared/hooks/useLang';
import { Site, TEMPLATES } from '@shared/lib/site';
import { cn } from '@shared/lib/utils';
import { COLOURS, SetSite, SiteForm } from './form';

const SitePreview = lazy(() => import('@shared/site/SitePreview').then((m) => ({ default: m.SitePreview })));
const wait = <div className="absolute inset-0 animate-pulse bg-secondary" />;

// Five ready designs, each one drawn with this institute's own name, colour and courses.
export function Designs({ f, set, site }: { f: SiteForm; set: SetSite; site: Site }) {
  const { t, lang } = useLang();
  const shown = useDeferredValue(site);
  return (
    <div role="radiogroup" aria-label={t('website_design')} className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
      {TEMPLATES.map((k) => { const on = f.template === k; return (
        <button key={k} type="button" role="radio" aria-checked={on} onClick={() => set({ template: k })} className={cn('overflow-hidden rounded-2xl bg-background text-left ring-1 ring-border', on && 'ring-[3px] ring-primary')}>
          <span className="relative block aspect-[1280/800] w-full"><Suspense fallback={wait}><SitePreview still site={{ ...shown, template: k }} width={1280} height={800} lang={lang} title={t(`design_${k}`)} /></Suspense></span>
          <span className="flex items-start gap-3 p-3.5"><span className="flex-1"><span className="block text-base font-bold">{t(`design_${k}`)}</span><span className="block text-sm text-muted-foreground">{t(`design_${k}_text`)}</span></span>{on && <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-4 w-4" strokeWidth={3} aria-label={t('chosen')} /></span>}</span>
        </button>
      ); })}
    </div>
  );
}
export function Colours({ f, set }: { f: SiteForm; set: SetSite }) {
  const { t } = useLang();
  return (
    <div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('colour')}</p><div role="radiogroup" aria-label={t('colour')} className="flex flex-wrap gap-2">
      {COLOURS.map((c) => { const on = f.accent.toLowerCase() === c.toLowerCase(); return <button key={c} type="button" role="radio" aria-checked={on} aria-label={c} onClick={() => set({ accent: c })} style={{ background: c }} className={cn('h-11 w-11 rounded-2xl', on && 'ring-[3px] ring-foreground ring-offset-2 ring-offset-card')} />; })}
      <label className="relative flex h-11 items-center gap-2 rounded-2xl bg-background px-3.5 text-[15px] font-semibold"><span aria-hidden className="h-5 w-5 rounded-full" style={{ background: f.accent }} />{t('own_colour')}<input type="color" value={f.accent} onChange={(e) => set({ accent: e.target.value })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={t('own_colour')} /></label>
    </div></div>
  );
}

function View({ site }: { site: Site }) {
  const { t, lang } = useLang();
  const [phone, setPhone] = useState(false);
  const [say, setSay] = useState<Lang>(lang);
  const shown = useDeferredValue(site);
  const tab = (on: boolean) => cn('flex h-11 items-center gap-2 rounded-xl px-3.5 text-[15px] font-semibold', on ? 'bg-foreground text-background' : 'bg-background');
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={!phone} className={tab(!phone)} onClick={() => setPhone(false)}><Monitor className="h-4 w-4" aria-hidden />{t('laptop')}</button>
        <button type="button" aria-pressed={phone} className={tab(phone)} onClick={() => setPhone(true)}><Smartphone className="h-4 w-4" aria-hidden />{t('phone_screen')}</button>
        <button type="button" className={cn(tab(false), 'ml-auto')} onClick={() => setSay(say === 'en' ? 'mr' : 'en')}>{say === 'en' ? 'मराठी' : 'English'}</button>
      </div>
      <Suspense fallback={<div className="relative aspect-[4/3]">{wait}</div>}>
        {phone ? <SitePreview key="p" site={shown} width={390} height={760} lang={say} title={t('live_preview')} className="mx-auto max-w-[19rem] rounded-[1.5rem] ring-[6px] ring-foreground" />
          : <SitePreview key="l" site={shown} width={1280} height={960} lang={say} title={t('live_preview')} className="rounded-xl ring-1 ring-border" />}
      </Suspense>
    </div>
  );
}
// Always open beside the form on a computer. On a phone it opens with a button.
export function LivePreview({ site }: { site: Site }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState(() => window.matchMedia('(min-width: 1280px)').matches);
  useEffect(() => { const m = window.matchMedia('(min-width: 1280px)'), on = () => setSide(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  if (side) return <aside aria-label={t('live_preview')} className="sticky top-6 self-start rounded-tile bg-card p-4"><h2 className="pb-3 text-lg font-bold">{t('live_preview')}</h2><View site={site} /></aside>;
  return <><Button type="button" variant="ink" size="lg" className="w-full" onClick={() => setOpen(true)}><Eye aria-hidden />{t('see_website')}</Button>{open && <Sheet open onClose={() => setOpen(false)} title={t('live_preview')} size="big"><View site={site} /></Sheet>}</>;
}
