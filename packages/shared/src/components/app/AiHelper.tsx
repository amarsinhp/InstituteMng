import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Mic, Phone, MessageCircle, Send, Square } from 'lucide-react';
import { Sheet } from '@shared/components/app/Sheet';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { Spin } from '@shared/components/app/States';
import { useLang } from '@shared/hooks/useLang';
import { useSpeechRecognition } from '@shared/hooks/useSpeechRecognition';
import { supabase } from '@shared/integrations/supabase/client';
import { rpc } from '@shared/lib/rpc';
import { telLink, waLink } from '@shared/lib/format';
import { tipText, tipMessage, HomeSummary, Tip } from '@shared/lib/tips';
import { useInstitute } from '@shared/hooks/useInstitute';

interface Person { id: string; kind: 'student' | 'enquiry'; name: string; mobile: string | null }
interface Answer { answer: string; people?: Person[]; open?: string | null; message?: string | null }

// Ask by typing or speaking. The three ready questions work without AI.
// Every answer is only a suggestion: a person makes the call, sends the message or saves the record.
export function AiHelper({ onClose }: { onClose: () => void }) {
  const { t, lang } = useLang();
  const { me } = useInstitute();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const speech = useSpeechRecognition({ language: lang === 'mr' ? 'mr-IN' : 'en-IN' });
  const home = useQuery({ queryKey: ['home'], queryFn: () => rpc<HomeSummary>('home_summary', {}, { offline: true }) });

  const go = (path: string) => { onClose(); navigate(path); };
  const ask = async (text: string) => {
    if (!text.trim()) return;
    setBusy(true); setError(''); setAnswer(null);
    const { data, error } = await supabase.functions.invoke('ai-helper', { body: { action: 'ask', question: text.trim(), lang } });
    setBusy(false);
    if (error || !data?.answer) setError(data?.error === 'limit' ? t('ai_limit') : t('ai_not_ready'));
    else setAnswer(data);
  };
  useEffect(() => {
    if (!speech.isListening && speech.transcript) { setQ(speech.transcript); ask(speech.transcript); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.isListening]);

  const ready = (kind: Tip['kind']) => {
    const list = (home.data?.tips ?? []).filter((x) => x.kind === kind);
    setError('');
    setAnswer({
      answer: list.length ? list.map((x) => `${tipText(x, t, lang).title}. ${tipText(x, t, lang).why}`).join('\n') : t('ai_none'),
      people: list.map((x) => ({ id: x.id, kind: x.kind === 'enquiry' ? 'enquiry' : 'student', name: x.name, mobile: x.mobile })),
      open: kind === 'due' ? '/fees' : kind === 'enquiry' ? '/inquiries' : null,
    });
  };

  return (
    <Sheet open onClose={onClose} title={t('ai_title')} text={t('ai_text')}>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
        <Input value={speech.isListening ? speech.interimTranscript || speech.transcript : q} onChange={(e) => setQ(e.target.value)} placeholder={speech.isListening ? t('ai_listening') : t('ai_placeholder')} aria-label={t('ai_placeholder')} />
        {speech.isSupported && (
          <Button type="button" variant={speech.isListening ? 'destructive' : 'ink'} size="icon" className="h-12 w-12 shrink-0" aria-label={speech.isListening ? t('stop') : t('speak')} onClick={speech.isListening ? speech.stopListening : speech.startListening}>
            {speech.isListening ? <Square aria-hidden /> : <Mic aria-hidden />}
          </Button>
        )}
        <Button type="submit" size="icon" className="h-12 w-12 shrink-0" aria-label={t('ask')} disabled={busy || !q.trim()}>{busy ? <Spin /> : <Send aria-hidden />}</Button>
      </form>
      {speech.error && <p className="mt-2 text-sm text-destructive">{t('mic_error')}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {([['absent', 'ai_q_absent'], ['due', 'ai_q_due'], ['enquiry', 'ai_q_enquiry']] as const).map(([k, label]) => (
          <button key={k} type="button" disabled={!home.data} onClick={() => ready(k)} className="min-h-[44px] rounded-2xl bg-tile-lilac px-4 text-[15px] font-semibold disabled:opacity-60">{t(label)}</button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4">
        {busy && <p className="text-[15px] text-muted-foreground">{t('ai_thinking')}</p>}
        {error && <p className="rounded-2xl bg-tile-rose p-4 text-[15px]">{error}</p>}
        {answer && (
          <div className="space-y-3 rounded-tile bg-tile-lime p-4">
            <p className="whitespace-pre-line text-base font-medium">{answer.answer}</p>
            {answer.people?.map((p) => (
              <div key={p.kind + p.id} className="flex items-center gap-2 rounded-2xl bg-card p-2 pl-3.5">
                <button type="button" className="min-h-[44px] flex-1 text-left text-[15px] font-semibold" onClick={() => go(p.kind === 'student' ? `/students/${p.id}` : `/inquiries/${p.id}`)}>{p.name}</button>
                {p.mobile && <>
                  <a aria-label={t('call_name', { name: p.name })} href={telLink(p.mobile)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-background"><Phone className="h-5 w-5" aria-hidden /></a>
                  <a aria-label={t('message_name', { name: p.name })} target="_blank" rel="noreferrer" className="flex h-11 w-11 items-center justify-center rounded-xl bg-background"
                    href={waLink(p.mobile, answer.message || (() => { const x = home.data?.tips.find((k) => k.id === p.id); return x ? tipMessage(x, t, me?.org_name ?? '') : ''; })())}><MessageCircle className="h-5 w-5" aria-hidden /></a>
                </>}
              </div>
            ))}
            {answer.message && <p className="rounded-2xl bg-card p-3.5 text-[15px]"><b>{t('ai_draft')}</b> {answer.message}</p>}
            {answer.open && <Button variant="ink" onClick={() => go(answer.open!)}>{t('open_page')}</Button>}
            <p className="text-sm">{t('ai_check')}</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
