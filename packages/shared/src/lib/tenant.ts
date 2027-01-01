import { PLATFORM_DOMAIN } from '../config/app';

// Decides what to open from the web address. The address selects only the portal, name, logo and colour.
// What a user may see or change is always decided by the database from his role.
//
//   admin    the platform owner's portal: all institutes          admin.example.in          /admin
//   portal   an institute's partner portal: full management       name.example.in/portal    /site/name/portal
//   app      an institute's mobile app: daily work                name-app.example.in       /site/name/app
//   website  an institute's public pages                          name.example.in           /site/name
//   start    our own first page                                   example.in                /
// The right column works on any address, so everything can be tested before a domain is bought.
export interface Place { kind: 'admin' | 'portal' | 'app' | 'website' | 'start'; key: string | null; base: string }

export function getPlace(host: string, path: string, platform = PLATFORM_DOMAIN): Place {
  const h = host.toLowerCase();
  const area = (p: string) => p.match(/^\/(portal|app)(?=\/|$)/)?.[1] as 'portal' | 'app' | undefined;
  const tenant = (key: string, base: string, rest: string): Place => {
    const a = area(rest);
    return a ? { kind: a, key, base: `${base}/${a}` } : { kind: 'website', key, base };
  };

  const preview = path.match(/^\/site\/([a-z0-9-]+)(.*)/);
  if (preview) return tenant(preview[1], `/site/${preview[1]}`, preview[2]);

  if (platform && h.endsWith(`.${platform}`)) {
    const name = h.slice(0, -platform.length - 1);
    if (name === 'admin') return { kind: 'admin', key: null, base: '' };
    if (name !== 'app' && name !== 'www') return name.endsWith('-app') ? { kind: 'app', key: name.slice(0, -4), base: '' } : tenant(name, '', path);
  } else {
    const isDevHost = h === 'localhost' || /^[\d.]+$/.test(h) || h.endsWith('.workers.dev') || h.endsWith('.lovable.app') || h.endsWith('.lovableproject.com');
    if (platform && h !== platform && !isDevHost) return h.startsWith('app.') ? { kind: 'app', key: h, base: '' } : tenant(h, '', path);   // an institute's own domain
    if (/^\/admin(\/|$)/.test(path) && h !== platform) return { kind: 'admin', key: null, base: '/admin' };
  }
  const a = area(path);   // login without an institute's name in the address: the institute is found from the login
  return a ? { kind: a, key: null, base: `/${a}` } : { kind: 'start', key: null, base: '' };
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
