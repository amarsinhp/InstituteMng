import { AppName } from '@shared/config/app';
import { getPlace, Place } from '@shared/lib/tenant';

// Set at build time by packages/shared/build/app.ts: which of the three apps this code is running in.
declare const __APP__: AppName;
export const APP: AppName = __APP__;

const OWN: Record<AppName, Place['kind'][]> = { admin: ['admin'], portal: ['portal', 'website', 'start'], mobile: ['app'] };
const found = getPlace(window.location.hostname, window.location.pathname);
// Which institute and part is open now. It cannot change without loading the page again.
// On your own computer the address may have no institute in it; then the app opens at "/" and finds the institute from the login.
export const place: Place = OWN[APP].includes(found.kind) ? found : { kind: OWN[APP][0], key: null, base: '' };

// Full address of a page inside this app, for links in emails and messages.
export const hereUrl = (path: string) => `${window.location.origin}${place.base}${path}`;
