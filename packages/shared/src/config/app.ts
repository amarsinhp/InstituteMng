// The one place for the product name and platform domain. Change here only.
export const APP_NAME = 'InstuCRM';

// Fill when the domain is bought, for example 'example.in'.
// Then name.example.in opens an institute's website and name-app.example.in opens its app.
export const PLATFORM_DOMAIN = '';

// The three apps. On your own computer (npm run dev) each one has its own port.
export type AppName = 'admin' | 'portal' | 'mobile';
export const DEV_PORTS: Record<AppName, number> = { portal: 8080, admin: 8081, mobile: 8082 };
