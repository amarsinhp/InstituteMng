import type { Config } from 'tailwindcss';
import theme from '../../packages/shared/tailwind.theme';

// The mobile app always shows its phone layout. On a laptop it stands in the middle as a phone-wide column.
const never = Object.fromEntries(['sm', 'md', 'lg', 'xl', '2xl'].map((k, i) => [k, `${9000 + i}px`]));

export default { ...theme, theme: { ...theme.theme, screens: never }, content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/shared/src/**/*.{ts,tsx}'] } satisfies Config;
