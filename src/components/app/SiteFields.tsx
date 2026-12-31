import { AreaField, Choice, TextField } from '@/components/app/Field';
import { Key, useLang } from '@/hooks/useLang';
import { cn } from '@/lib/utils';

export const SITE_BLANK = { short_name: '', template: 'keys' as 'keys' | 'plain', accent: '#5430D6', tagline: '', tagline_mr: '', about: '', about_mr: '', services: '', services_mr: '', hours: '', hours_mr: '', public_phone: '', whatsapp: '', map_url: '' };
export type SiteForm = typeof SITE_BLANK;
// Every colour here is dark enough for white text.
export const COLOURS = ['#5430D6', '#1C4FC4', '#0B6B62', '#1F6B2E', '#B3164B', '#B0106B', '#9A3412', '#334155'];

// The same boxes are used when a new institute is added and when an owner edits the website.
export function SiteLook({ f, set }: { f: SiteForm; set: (k: keyof SiteForm, v: string) => void }) {
  const { t } = useLang();
  return (
    <div className="space-y-4">
      <TextField label={t('app_short_name')} hint={t('app_short_name_hint')} maxLength={12} value={f.short_name} onChange={(e) => set('short_name', e.target.value)} />
      <div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('colour')}</p><div role="radiogroup" aria-label={t('colour')} className="flex flex-wrap gap-2">
        {COLOURS.map((c) => <button key={c} type="button" role="radio" aria-checked={f.accent.toLowerCase() === c.toLowerCase()} aria-label={c} onClick={() => set('accent', c)} style={{ background: c }} className={cn('h-11 w-11 rounded-2xl', f.accent.toLowerCase() === c.toLowerCase() && 'ring-[3px] ring-foreground ring-offset-2 ring-offset-card')} />)}
        <label className="relative flex h-11 items-center rounded-2xl bg-background px-3.5 text-[15px] font-semibold">{t('own_colour')}<input type="color" value={f.accent} onChange={(e) => set('accent', e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={t('own_colour')} /></label>
      </div></div>
      <div className="space-y-1.5 [&_button[aria-checked=false]]:bg-background"><p className="text-[15px] font-semibold">{t('website_design')}</p><Choice label={t('website_design')} value={f.template} onChange={(v) => set('template', v)} options={[{ value: 'keys', label: t('design_keys') }, { value: 'plain', label: t('design_plain') }]} /></div>
    </div>
  );
}

export function SiteText({ f, set }: { f: SiteForm; set: (k: keyof SiteForm, v: string) => void }) {
  const { t } = useLang();
  const x = (k: keyof SiteForm) => ({ value: f[k], onChange: (e: { target: { value: string } }) => set(k, e.target.value) });
  const pair = (k: 'tagline' | 'about' | 'services' | 'hours', long = false) => {
    const F = long ? AreaField : TextField;
    return <div className="grid gap-3 md:grid-cols-2"><F label={t(`site_${k}` as Key)} hint={t(`site_${k}_hint` as Key)} {...x(k)} /><F label={t('in_marathi', { what: t(`site_${k}` as Key) })} lang="mr" {...x(`${k}_mr` as keyof SiteForm)} /></div>;
  };
  return (
    <div className="space-y-4">
      {pair('tagline')}{pair('about', true)}{pair('services', true)}{pair('hours')}
      <div className="grid gap-3 md:grid-cols-2"><TextField label={t('site_phone')} type="tel" {...x('public_phone')} /><TextField label={t('site_whatsapp')} type="tel" {...x('whatsapp')} /></div>
      <TextField label={t('site_map')} type="url" hint={t('site_map_hint')} {...x('map_url')} />
    </div>
  );
}
// Empty text is saved as empty, so that part does not show on the website.
export const siteRow = (f: SiteForm) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() === '' ? null : v.trim()]));
