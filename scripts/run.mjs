// Runs one command for all three apps.  node scripts/run.mjs dev | build | check | deploy
// "dev" keeps all three open together. The others run one after another and stop at the first mistake.
import { spawn } from 'node:child_process';

const job = process.argv[2];
// Mobile and admin first: when going live, the portal's address passes visitors to them, so they must be there already.
const apps = ['mobile', 'admin', 'portal'];
const start = (app) => spawn(`npm run ${job} -w @institute/${app}`, { stdio: 'inherit', shell: true });

if (job === 'dev') {
  console.log('\n  Portal and websites  http://localhost:8080\n  Admin                http://localhost:8081\n  Mobile app           http://localhost:8082\n');
  const all = apps.map(start);
  const stop = () => { all.forEach((p) => p.kill()); process.exit(); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
} else {
  for (const app of apps) {
    const code = await new Promise((done) => start(app).on('close', done));
    if (code) { console.error(`\n${job} stopped: there is a mistake in "${app}".`); process.exit(1); }
  }
}
