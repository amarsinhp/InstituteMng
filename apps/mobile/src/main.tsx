import { startApp } from '@shared/start';
import { place } from '@shared/lib/place';
import App from './App';
import './mobile.css';

// The page saved for "no internet" is the same for every institute. So the install link is pointed at this institute's own name and icon here.
if (import.meta.env.PROD) {
  document.querySelector('link[rel=manifest]')?.setAttribute('href', `${place.base}/manifest.webmanifest`);
  if (place.key) document.querySelector('link[rel=icon]')?.setAttribute('href', `${place.base}/brand-icon.svg`);
}

startApp(<App />);

// Makes the app open without internet. Each institute's address has its own, so two institutes on one phone do not mix.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: `${place.base}/` }).catch(() => undefined);
}
