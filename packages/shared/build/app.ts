import path from 'path';
import react from '@vitejs/plugin-react-swc';
import { defineConfig, PluginOption } from 'vite';
import { APP_NAME, AppName, DEV_PORTS } from '../src/config/app';

// One build set-up for all three apps. Each app is still built, tested and put live alone.
// Live, the files of admin and mobile are under /_admin/ and /_mobile/, so all three can also work on one address.
export const appConfig = (app: AppName, dir: string, plugins: PluginOption[] = []) => defineConfig(({ command }) => ({
  root: dir,
  base: command === 'build' && app !== 'portal' ? `/_${app}/` : '/',
  define: { __APP__: JSON.stringify(app) },
  server: { host: 'localhost', port: DEV_PORTS[app], strictPort: true },
  plugins: [react(), { name: 'app-name', transformIndexHtml: (html: string) => html.replaceAll('%APP_NAME%', APP_NAME) }, ...plugins],
  resolve: { alias: { '@shared': path.resolve(__dirname, '../src'), '@': path.resolve(dir, 'src') } },
  build: { outDir: 'dist', emptyOutDir: true },
}));
