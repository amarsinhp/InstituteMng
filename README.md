# Institute management platform

One app and one database for many computer institutes. Each institute gets a public website, the
management app (installs on a phone from the browser) and its own private data.

- App: React, Vite, TypeScript, Tailwind. Database, login and files: Supabase. Hosting: Cloudflare (`worker/`, `wrangler.jsonc`).
- Product name and platform domain are in one file: `src/config/app.ts`.
- Text of every new screen is in `src/locales/en.json` and `mr.json`.

## The three portals

| Portal | For | Before a domain is bought | After |
|---|---|---|---|
| Admin portal | Platform owner: all institutes, plans, pause and start | `/admin` | `admin.domain` |
| Partner portal | One institute: full management | `/site/web-name/portal` | `web-name.domain/portal` |
| Website | Public pages of that institute | `/site/web-name` | `web-name.domain` |
| Mobile app | Daily work of that institute, with its own name and icon | `/site/web-name/app` | `web-name-app.domain` |

`/portal` and `/app` also work without a web name; the institute is found from the login.
All are one code and one database. `src/lib/tenant.ts` decides which one opens. The database decides what a login may see.

## Run on your computer
```
npm install
npm run dev
```
Open `http://localhost:8080`. The first page links to all three portals.

## Database: quick way for a new or empty database
1. Paste all of `sql/SETUP_1_database.sql` in the Supabase SQL editor and run it. Every row of the result must say OK.
2. Write your email and name at the top of `sql/SETUP_2_first_login.sql`, then paste and run it.

Do not run the separate files below after this.

## Database files one by one, for a database that is already in use
Take a backup first. Run each file in the Supabase SQL editor.

| Order | File | What it does |
|---|---|---|
| 1 | `sql/02_check_before_foundation.sql` | Only reads. Shows if the database is ready. |
| 2 | `sql/03_new_roles.sql` | Adds manager and other roles. Run it alone. |
| 3 | `sql/04_foundation.sql` | Courses, batches, branches, guardians, activity log, access rules. |
| 4 | `sql/05_check_after.sql` | Only reads. |
| 5 | `sql/06_platform.sql` | Websites, ready courses, receipts, onboarding, fast lists. |
| 6 | `sql/07_check_after_platform.sql` | Only reads. Every row must say OK. |
| 7 | `sql/09_exams.sql` | Exams, results and certificates. |
| 8 | `sql/10_check_after_exams.sql` | Only reads. Every row must say OK. |
| 9 | `sql/11_admin_portal.sql` | Admin portal lists, and real pause of an institute. |
| 10 | `sql/12_check_after_admin.sql` | Only reads. Every row must say OK. |
| 11 | `sql/08_private_photos.sql` | Makes student photos private. Run LAST, ONLY after the new app is live. |

`sql/01_security.sql` must already be live. No file deletes data. Files 04, 06, 08, 09 and 11 can be run twice. If 01, 04 or 06 is run again, run 11 again after it.

## Edge functions to deploy
`team-member`, `ai-helper`, `voice-enrollment`. The AI helper needs the secret `AI_API_KEY`
(optional: `AI_BASE_URL`, `AI_MODEL`). Without it the app works and only the AI helper says it is not ready.
Never put a secret key in this repo.

## Go live on Cloudflare
```
npm run build
npx wrangler deploy
```
When the domain is bought, write it in `src/config/app.ts`, build again, and point `*.domain` to this worker.
Then every address in the table above works. An institute's own domain is added from the platform panel.

## Access test (needs PostgreSQL 15 on a computer, never use the live database)
`sh sql/tests/run.sh`
