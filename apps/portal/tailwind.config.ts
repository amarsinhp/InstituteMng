import type { Config } from 'tailwindcss';
import theme from '../../packages/shared/tailwind.theme';

export default { ...theme, content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/shared/src/**/*.{ts,tsx}'] } satisfies Config;
