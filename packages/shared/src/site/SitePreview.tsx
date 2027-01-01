import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FixedLang, Lang } from '@shared/hooks/useLang';
import { Site } from '@shared/lib/site';
import { cn } from '@shared/lib/utils';
import { SiteView } from './SiteView';

const client = new QueryClient();
// The real website, drawn small. It is inside its own frame, so it thinks it is on a phone or a laptop of that width.
// "still" is a picture to choose from. Without it a person can open the pages and press the buttons.
export function SitePreview({ site, width, height, lang = 'en', still, title, className }: { site: Site; width: number; height: number; lang?: Lang; still?: boolean; title: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const root = useRef<Root | null>(null);
  const [scale, setScale] = useState(0);
  const [inner, setInner] = useState<Lang>(lang);
  useEffect(() => setInner(lang), [lang]);

  useLayoutEffect(() => {
    const o = new ResizeObserver(([e]) => setScale(e.contentRect.width / width));
    o.observe(box.current!);
    return () => o.disconnect();
  }, [width]);

  useEffect(() => {
    const doc = frame.current!.contentDocument!;
    doc.documentElement.className = 'light';
    doc.body.style.margin = '0';
    // Same style sheets as this page, also the ones that load later with a design.
    const copy = () => { const have = new Set([...doc.head.children].map((n) => n.outerHTML)); document.head.querySelectorAll('style,link[rel="stylesheet"]').forEach((n) => { const html = n instanceof HTMLLinkElement ? `<link rel="stylesheet" href="${n.href}">` : n.outerHTML; if (!have.has(html)) doc.head.insertAdjacentHTML('beforeend', html); }); };
    copy();
    const watch = new MutationObserver(copy);
    watch.observe(document.head, { childList: true });
    // Links to phone, WhatsApp, map and login must not open inside the frame.
    const stop = (e: Event) => { const a = (e.target as Element).closest?.('a'); if (a && /^(tel:|https?:)/.test(a.getAttribute('href') ?? '')) e.preventDefault(); if ((e.target as Element).closest?.('form') && e.type === 'submit') { e.preventDefault(); e.stopPropagation(); } };
    doc.addEventListener('click', stop, true); doc.addEventListener('submit', stop, true);
    const r = createRoot(doc.body.appendChild(doc.createElement('div')));
    root.current = r;
    return () => { watch.disconnect(); root.current = null; setTimeout(() => r.unmount()); };
  }, []);
  useEffect(() => {
    root.current?.render(<QueryClientProvider client={client}><FixedLang lang={inner} setLang={setInner}><MemoryRouter><SiteView site={site} /></MemoryRouter></FixedLang></QueryClientProvider>);
  }, [site, inner]);

  return (
    <div ref={box} className={cn('relative overflow-hidden bg-white', className)} style={{ aspectRatio: `${width} / ${height}` }}>
      <iframe ref={frame} title={title} tabIndex={still ? -1 : 0} aria-hidden={still} className={cn('absolute left-0 top-0 origin-top-left border-0', still && 'pointer-events-none')} style={{ width, height, transform: `scale(${scale})` }} />
    </div>
  );
}
