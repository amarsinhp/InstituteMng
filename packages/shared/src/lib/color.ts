// Puts an institute's colour into the central theme, readable in light and dark mode.
function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
function luminance(h: number, s: number, l: number) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(0) + 0.7152 * f(8) + 0.0722 * f(4);
}
// Moves only the lightness until the colour has 4.5:1 contrast with the text and background beside it.
export function accentTokens(hex: string, dark: boolean) {
  const [h, s, l0] = toHsl(/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#5430D6');
  let l = l0;
  if (dark) while (l < 95 && (luminance(h, s, l) + 0.05) / 0.066 < 4.8) l += 1;
  else while (l > 5 && 0.88 / (luminance(h, s, l) + 0.05) < 4.6) l -= 1;
  const v = `${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(0)}%`;
  return { '--primary': v, '--ring': v, '--gradient-start': v, '--gradient-end': v, '--primary-foreground': dark ? '237 34% 9%' : '0 0% 100%' };
}
export function applyAccent(hex: string | null | undefined, dark: boolean) {
  const root = document.documentElement;
  Object.entries(accentTokens(hex || '#5430D6', dark)).forEach(([k, v]) => root.style.setProperty(k, v));
}
