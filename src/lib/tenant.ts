import { PLATFORM_DOMAIN } from '@/config/app';

// Decides what to open from the web address. The address selects only the name, logo and colour.
// What a user may see or change is always decided by the database from his role.
export type Place =
  | { kind: 'website'; key: string; base: string }
  | { kind: 'app'; key: string | null };

export function getPlace(host: string, path: string, platform = PLATFORM_DOMAIN): Place {
  const h = host.toLowerCase();

  // Works on any address, so a website can be checked before any domain is bought.
  const preview = path.match(/^\/site\/([a-z0-9-]+)/);
  if (preview) return { kind: 'website', key: preview[1], base: `/site/${preview[1]}` };

  if (platform && h.endsWith(`.${platform}`)) {
    const name = h.slice(0, -platform.length - 1);
    if (name === 'app' || name === 'www') return { kind: 'app', key: null };
    if (name.endsWith('-app')) return { kind: 'app', key: name.slice(0, -4) };
    return { kind: 'website', key: name, base: '' };
  }
  const isDevHost = h === 'localhost' || /^[\d.]+$/.test(h) || h.endsWith('.workers.dev') || h.endsWith('.lovable.app') || h.endsWith('.lovableproject.com');
  if (!platform || h === platform || isDevHost) return { kind: 'app', key: null };

  // An institute's own domain.
  if (h.startsWith('app.')) return { kind: 'app', key: h };
  return { kind: 'website', key: h, base: '' };
}

const FILLERS = ['computer', 'computers', 'institute', 'center', 'centre', 'education', 'educational', 'academy', 'classes', 'class', 'training', 'the', 'and', 'of', 'infotech', 'technology', 'technologies', 'it'];

// "Shree Ganesh Computer Institute", "Kodoli" -> shreeganesh, ganesh-kodoli, shree-kodoli ...
export function suggestSlugs(name: string, village = ''): string[] {
  const words = name.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/([a-z])-([a-z])/g, '$1$2').split(/[\s-]+/).filter(Boolean);
  const main = words.filter((w) => !FILLERS.includes(w));
  const use = main.length ? main : words;
  const place = village.toLowerCase().replace(/[^a-z0-9]/g, '');
  const last = use[use.length - 1] ?? '';
  const list = [use.join(''), last, place && `${last}-${place}`, place && `${use.join('')}-${place}`, use.length > 1 && use.map((w) => w[0]).join('') + (place ? `-${place}` : '')];
  return [...new Set(list.filter((s): s is string => !!s && s.length >= 3 && s.length <= 15 && !s.endsWith('-app')))].slice(0, 3);
}
