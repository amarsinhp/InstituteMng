import { getPlace } from '@/lib/tenant';

// Which portal is open now. It cannot change without loading the page again.
export const place = getPlace(window.location.hostname, window.location.pathname);

// Full address of a page inside this portal, for links in emails and messages.
export const hereUrl = (path: string) => `${window.location.origin}${place.base}${path}`;
