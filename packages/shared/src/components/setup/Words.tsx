import { ReactNode, useEffect, useState } from 'react';
import { Mic, Plus, RefreshCw, Sparkles, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AreaField, TextField } from '@shared/components/app/Field';
import { Spin } from '@shared/components/app/States';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { useLang } from '@shared/hooks/useLang';
import { useSpeechRecognition } from '@shared/hooks/useSpeechRecognition';
import type { Faq } from '@shared/lib/site';
import { Facts, HOURS, POINTS, readyAbouts, readyFaqs, readyTaglines, SERVICES, Two } from '@shared/lib/ready';
import { cn } from '@shared/lib/utils';
import { askSetup, Setup } from './ask';
import { SetSite, SiteForm } from './form';

export const chip = (on: boolean) => cn('min-h-[44px] rounded-2xl px-4 py-2 text-left text-[15px] font-semibold leading-tight', on ? 'bg-foreground text-background' : 'bg-background');

// One big box: say it, type it or paste it. The AI fills the rest and asks what is missing.
export function TellAi({ facts, onFill, placeholder, children }: { facts: unknown; onFill: (s: Setup) => string; placeholder: string; children?: ReactNode }) {
  const { t, lang } = useLang();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [ask, setAsk] = useState<string[]>([]);
  const speech = useSpeechRecognition({ language: lang === 'mr' ? 'mr-IN' : 'en-IN', continuous: true });
  useEffect(() => { if (!speech.isListening && speech.transcript) setText((x) => `${x} ${speech.transcript}`.trim()); }, [speech.isListening, speech.transcript]);
  const go = async () => {
    setBusy(true); setNote(null);
    const { data, problem } = await askSetup({ text, facts, lang });
    setBusy(false);
    if (!data) { setNote({ ok: false, text: t(problem!) }); return; }
    setNote({ ok: true, text: onFill(data) }); setAsk(data.ask ?? []);
  };
  return (
    <section className="space-y-3 rounded-tile bg-tile-lilac p-4 lg:p-6">
      <div><h2 className="flex items-center gap-2 text-lg font-bold"><Sparkles className="h-5 w-5 text-primary" aria-hidden />{t('tell_ai')}</h2><p className="text-[15px]">{t('tell_ai_text')}</p></div>
      <textarea aria-label={t('tell_ai')} rows={5} value={speech.isListening ? `${text} ${speech.transcript}${speech.interimTranscript}`.trim() : text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-input bg-card p-3.5 text-base" />
      {ask.length > 0 && <div className="space-y-1.5"><p className="text-[15px] font-semibold">{t('ai_asks')}</p><div className="flex flex-wrap gap-2">{ask.map((q) => <button key={q} type="button" onClick={() => { setText((x) => `${x}\n${q} `); setAsk((a) => a.filter((y) => y !== q)); (document.querySelector(`[aria-label="${t('tell_ai')}"]`) as HTMLElement)?.focus(); }} className="min-h-[44px] rounded-2xl bg-card px-4 py-2 text-left text-[15px] font-medium">{q}</button>)}</div></div>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="lg" disabled={busy || speech.isListening || text.trim().length < 8} onClick={go}>{busy ? <Spin /> : <Sparkles aria-hidden />}{t(busy ? 'ai_writing' : 'ai_fill')}</Button>
        {speech.isSupported && <Button type="button" size="lg" variant={speech.isListening ? 'destructive' : 'ink'} onClick={speech.isListening ? speech.stopListening : speech.startListening}>{speech.isListening ? <Square aria-hidden /> : <Mic aria-hidden />}{t(speech.isListening ? 'stop' : 'speak')}</Button>}
        {children}
      </div>
      {speech.error && <p className="text-sm text-destructive">{t('mic_error')}</p>}
      {note && <p role="status" className={cn('rounded-xl p-3.5 text-[15px] font-medium', note.ok ? 'bg-tile-lime' : 'bg-tile-rose')}>{note.text}</p>}
    </section>
  );
}

// Tick what is true. The words of the website are made from these.
export function PointPicker({ f, set }: { f: SiteForm; set: SetSite }) {
  const { t, lang } = useLang();
  const [own, setOwn] = useState('');
  const own_ones = f.highlights.filter((h) => !POINTS.some((p) => p.en === h.en));
  const has = (en: string) => f.highlights.some((h) => h.en === en);
  const add = () => { if (own.trim().length > 2) { const x = own.trim(), mr = /[\u0900-\u097F]/.test(x); set({ highlights: [...f.highlights, { en: mr ? '' : x, mr: mr ? x : '' }] }); setOwn(''); } };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {POINTS.map((p) => <button key={p.en} type="button" aria-pressed={has(p.en)} className={chip(has(p.en))} onClick={() => set({ highlights: has(p.en) ? f.highlights.filter((h) => h.en !== p.en) : [...f.highlights, { en: p.en, mr: p.mr }] })}>{lang === 'mr' ? p.mr : p.en}</button>)}
        {own_ones.map((h) => <button key={h.en + h.mr} type="button" aria-pressed className={chip(true)} onClick={() => set({ highlights: f.highlights.filter((x) => x !== h) })}>{(lang === 'mr' ? h.mr || h.en : h.en || h.mr)}</button>)}
      </div>
      <div className="flex max-w-xl gap-2"><Input value={own} maxLength={80} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} placeholder={t('own_point')} aria-label={t('own_point')} /><Button type="button" variant="secondary" className="h-12" onClick={add} disabled={own.trim().length < 3}>{t('add')}</Button></div>
    </div>
  );
}

// Text in use, other ready texts to tap, and new ideas from the AI.
function Pair({ k, f, set, facts, ready, long }: { k: 'tagline' | 'about'; f: SiteForm; set: SetSite; facts: Facts; ready: Two[]; long?: boolean }) {
  const { t, lang } = useLang();
  const [ideas, setIdeas] = useState<Two[]>([]);
  const [busy, setBusy] = useState('');
  const mr = `${k}_mr` as 'tagline_mr' | 'about_mr';
  const F = long ? AreaField : TextField;
  const more = async (wish: string) => {
    setBusy(wish);
    const { data, problem } = await askSetup({ facts: { ...facts, hours: f.hours, services: f.services }, only: k, wish, current: `${f[k]}\n${f[mr]}`, lang });
    setBusy('');
    const got = k === 'tagline' ? data?.taglines : data?.abouts;
    if (!got?.length) toast.error(t(problem ?? 'ai_not_ready_setup')); else setIdeas(got);
  };
  const list = [...ideas, ...ready].filter((x, i, a) => x.en !== f[k] && a.findIndex((y) => y.en === x.en) === i).slice(0, long ? 3 : 4);
  return (
    <section className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2"><F label={t(`site_${k}`)} rows={long ? 5 : undefined} value={f[k]} onChange={(e: { target: { value: string } }) => set({ [k]: e.target.value })} /><F label={t('in_marathi', { what: t(`site_${k}`) })} lang="mr" rows={long ? 5 : undefined} value={f[mr]} onChange={(e: { target: { value: string } }) => set({ [mr]: e.target.value })} /></div>
      {list.length > 0 && <div className="space-y-1.5"><p className="text-sm font-medium text-muted-foreground">{t('tap_to_use')}</p><div className={cn('grid gap-2', long ? 'xl:grid-cols-2' : 'sm:grid-cols-2')}>{list.map((x) => <button key={x.en + x.mr} type="button" onClick={() => set({ [k]: x.en, [mr]: x.mr })} className="rounded-2xl bg-tile-sky p-3.5 text-left text-[15px] font-medium leading-snug">{lang === 'mr' ? x.mr || x.en : x.en || x.mr}</button>)}</div></div>}
      <div className="flex flex-wrap gap-2">{([['new', 'ai_new_ideas'], ...(long ? [['shorter', 'ai_shorter'], ['simpler', 'ai_simpler'], ['warmer', 'ai_warmer']] : [])] as [string, 'ai_new_ideas'][]).map(([w, label]) => <Button key={w} type="button" size="sm" variant={w === 'new' ? 'ink' : 'secondary'} disabled={!!busy} onClick={() => more(w)}>{busy === w ? <Spin /> : w === 'new' && <RefreshCw aria-hidden />}{t(label)}</Button>)}</div>
    </section>
  );
}

export function SiteWords({ f, set, facts }: { f: SiteForm; set: SetSite; facts: Facts }) {
  const { t, lang } = useLang();
  const [busy, setBusy] = useState(false);
  const x = (k: keyof SiteForm) => ({ value: f[k] as string, onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }) });
  // Services are ticked, not typed. The two texts are lists with commas.
  const parts = (s: string) => s.split(/\s*[,\n]\s*/).map((y) => y.replace(/\.$/, '')).filter(Boolean);
  const hasService = (s: Two) => parts(f.services).includes(s.en);
  const service = (s: Two) => set(hasService(s) ? { services: parts(f.services).filter((y) => y !== s.en).join(', '), services_mr: parts(f.services_mr).filter((y) => y !== s.mr).join(', ') } : { services: [...parts(f.services), s.en].join(', '), services_mr: [...parts(f.services_mr), s.mr].join(', ') });
  const faq = (i: number, c: Partial<Faq>) => set({ faqs: f.faqs.map((q, k) => (k === i ? { ...q, ...c } : q)) });
  const left = readyFaqs(facts).filter((q) => !f.faqs.some((y) => y.q === q.q));
  const aiFaqs = async () => {
    setBusy(true);
    const { data, problem } = await askSetup({ facts: { ...facts, hours: f.hours, services: f.services }, only: 'faqs', current: f.faqs.map((q) => q.q).join('\n'), lang });
    setBusy(false);
    const fresh = (data?.faqs ?? []).filter((q) => !f.faqs.some((y) => y.q === q.q));
    if (!fresh.length) toast.error(t(problem ?? 'ai_not_ready_setup')); else set({ faqs: [...f.faqs, ...fresh].slice(0, 10) });
  };
  const h = 'text-lg font-bold';
  return (
    <div className="space-y-9">
      <Pair k="tagline" f={f} set={set} facts={facts} ready={readyTaglines(facts)} />
      <Pair k="about" long f={f} set={set} facts={facts} ready={readyAbouts(facts)} />
      <section className="space-y-3"><div><h3 className={h}>{t('what_you_get')}</h3><p className="text-[15px] text-muted-foreground">{t('tick_true')}</p></div><PointPicker f={f} set={set} /></section>
      <section className="space-y-3"><h3 className={h}>{t('site_services')}</h3><div className="flex flex-wrap gap-2">{SERVICES.map((s) => <button key={s.en} type="button" aria-pressed={hasService(s)} className={chip(hasService(s))} onClick={() => service(s)}>{lang === 'mr' ? s.mr : s.en}</button>)}</div>
        <div className="grid gap-3 lg:grid-cols-2"><AreaField label={t('site_services')} rows={2} {...x('services')} /><AreaField label={t('in_marathi', { what: t('site_services') })} rows={2} lang="mr" {...x('services_mr')} /></div></section>
      <section className="space-y-3"><h3 className={h}>{t('site_hours')}</h3><div className="flex flex-wrap gap-2">{HOURS.map((s) => <button key={s.en} type="button" aria-pressed={f.hours === s.en} className={chip(f.hours === s.en)} onClick={() => set({ hours: s.en, hours_mr: s.mr })}>{lang === 'mr' ? s.mr : s.en}</button>)}</div>
        <div className="grid gap-3 lg:grid-cols-2"><TextField label={t('site_hours')} {...x('hours')} /><TextField label={t('in_marathi', { what: t('site_hours') })} lang="mr" {...x('hours_mr')} /></div></section>
      <section className="space-y-3"><div><h3 className={h}>{t('questions')}</h3><p className="text-[15px] text-muted-foreground">{t('questions_text')}</p></div>
        {f.faqs.map((q, i) => <div key={i} className="grid gap-3 rounded-2xl bg-background p-3.5 lg:grid-cols-2">
          <div className="space-y-2"><Input aria-label={t('question_n', { n: i + 1 })} value={q.q} onChange={(e) => faq(i, { q: e.target.value })} /><textarea aria-label={t('answer_n', { n: i + 1 })} rows={2} value={q.a} onChange={(e) => faq(i, { a: e.target.value })} className="w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-base" /></div>
          <div lang="mr" className="space-y-2"><Input aria-label={`${t('question_n', { n: i + 1 })}, ${t('marathi')}`} value={q.q_mr} onChange={(e) => faq(i, { q_mr: e.target.value })} /><textarea aria-label={`${t('answer_n', { n: i + 1 })}, ${t('marathi')}`} rows={2} value={q.a_mr} onChange={(e) => faq(i, { a_mr: e.target.value })} className="w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-base" /></div>
          <Button type="button" size="sm" variant="ghost" className="justify-self-start text-destructive" onClick={() => set({ faqs: f.faqs.filter((_, k) => k !== i) })}><Trash2 aria-hidden />{t('remove')}</Button></div>)}
        <div className="flex flex-wrap gap-2">{left.map((q) => <button key={q.q} type="button" onClick={() => set({ faqs: [...f.faqs, q] })} className="flex min-h-[44px] items-center gap-2 rounded-2xl bg-tile-sky px-4 py-2 text-left text-[15px] font-semibold"><Plus className="h-4 w-4 shrink-0" aria-hidden />{lang === 'mr' ? q.q_mr : q.q}</button>)}</div>
        <Button type="button" size="sm" variant="ink" disabled={busy || f.faqs.length >= 10} onClick={aiFaqs}>{busy ? <Spin /> : <RefreshCw aria-hidden />}{t('ai_new_ideas')}</Button></section>
      <section className="grid gap-3 lg:grid-cols-3"><TextField label={t('site_phone')} type="tel" {...x('public_phone')} /><TextField label={t('site_whatsapp')} type="tel" {...x('whatsapp')} /><TextField label={t('site_map')} type="url" hint={t('site_map_hint')} {...x('map_url')} /></section>
    </div>
  );
}

// First words from the ticked facts, so nobody starts with an empty page. Words already written stay.
export function firstWords(f: SiteForm, facts: Facts): Partial<SiteForm> {
  const line = readyTaglines(facts)[0], about = readyAbouts(facts)[0];
  return { ...(f.tagline || f.tagline_mr ? {} : { tagline: line.en, tagline_mr: line.mr }), ...(f.about || f.about_mr ? {} : { about: about.en, about_mr: about.mr }), ...(f.faqs.length ? {} : { faqs: readyFaqs(facts).slice(0, 4) }) };
}
