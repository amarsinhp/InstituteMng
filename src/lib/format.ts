export const rupees = (n: number | string | null | undefined) => `₹${Number(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const mobile10 = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '').slice(-10);
export const isMobile = (s: string | null | undefined) => /^[6-9]\d{9}$/.test(mobile10(s));
export const telLink = (s: string) => `tel:+91${mobile10(s)}`;
export const waLink = (s: string, text = '') => `https://wa.me/91${mobile10(s)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// Today in India, as yyyy-mm-dd, whatever the phone's time zone.
export const todayIn = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export const dateText = (d: string | null | undefined, lang: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Date(d.length === 10 ? `${d}T12:00:00+05:30` : d).toLocaleDateString(lang === 'mr' ? 'mr-IN' : 'en-IN', { ...opts, timeZone: 'Asia/Kolkata' }) : '';

// "14:30" -> "2:30 pm"
export const timeText = (t: string | null | undefined) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

// Letters for an institute without a logo: "AP-TECH" is AP, "Shree Ganesh" is SG.
export const brandInitials = (name: string) => {
  const w = name.trim().split(/\s+/);
  return (w.length > 1 ? [...w[0]][0] + [...w[1]][0] : [...w[0]].slice(0, 2).join('')).toUpperCase();
};

export const initials = (name: string | null | undefined) =>
  (name ?? '').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
