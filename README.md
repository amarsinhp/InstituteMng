# Institute management platform

One repo, three separate apps, one database, for many computer institutes.
A new institute never needs a new build: its name, colour, website and courses are read from the database.

```
apps/admin      Admin portal. Only the platform owner. Made for a laptop.
apps/portal     Partner portal of an institute, its public website, and the first page. Laptop first, also works on a phone.
apps/mobile     Mobile app for teachers and office staff. Own phone screens. Installs from the browser, attendance works without internet.
packages/shared Common parts: database connection, login, text in two languages, colours, receipt, and the rules of fees, admission and exams.
sql, supabase   Database files and edge functions.
```

- Each app has its own screens, menu, login, build and go-live. A change in one app can go live alone.
- A change in `packages/shared` is used by all three, so put all three live after it.
- Product name and platform domain: `packages/shared/src/config/app.ts`. Text: `packages/shared/src/locales/en.json` and `mr.json`.

| Part | Before a domain is bought | After |
|---|---|---|
| Admin portal | `/admin` | `admin.domain` |
| Partner portal | `/site/web-name/portal` | `web-name.domain/portal` |
| Website | `/site/web-name` | `web-name.domain` |
| Mobile app | `/site/web-name/app` | `web-name-app.domain` |

`/portal` and `/app` also work without a web name; the institute is found from the login.
`packages/shared/src/lib/tenant.ts` decides which part an address belongs to. The database decides what a login may see.

## Run on your computer
```
npm install
npm run dev
```

| App | Address | Only this one |
|---|---|---|
| Portal and websites | `http://localhost:8080` | `npm run dev:portal` |
| Admin | `http://localhost:8081` | `npm run dev:admin` |
| Mobile app | `http://localhost:8082/site/web-name/app` | `npm run dev:mobile` |

`npm run check` finds mistakes in all three. `npm run live` opens all three on one address (`http://localhost:8090`) like the live server.
For "Forgot password" mails, add these addresses in Supabase, Authentication, URL configuration:
`http://localhost:8080/**`, `http://localhost:8081/**`, `http://localhost:8082/**`, and later the live address.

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
| 11 | `sql/13_website_templates.sql` | Five website designs, facilities, questions, own courses, AI limit for set-up. Gives its own check result. |
| 12 | `sql/08_private_photos.sql` | Makes student photos private. Run LAST, ONLY after the new app is live. |

`sql/01_security.sql` must already be live. No file deletes data. Files 04, 06, 08, 09, 11 and 13 can be run twice. If 01, 04 or 06 is run again, run 11 and then 13 again after it.
If the database was made earlier with `SETUP_1_database.sql`, run only the new file 13.

## Edge functions to deploy
`team-member`, `ai-helper`, `voice-enrollment`. The AI helper needs the secret `AI_API_KEY`
(optional: `AI_BASE_URL`, `AI_MODEL`). Without it the app works and only the AI helper says it is not ready.
Never put a secret key in this repo.

## Website designs
`packages/shared/src/site/templates/` has the five designs: keys, desk, book, campus, poster. `packages/shared/src/site/SiteView.tsx` opens the one saved for the institute.
The same part draws the live website and every preview, so they cannot differ. Ready words without AI are in `packages/shared/src/lib/ready.ts`.

## Go live on Cloudflare
First time, all three in the right order (mobile, admin, portal):
```
npm run build
npm run deploy
```
Later, one app alone:
```
npm run build -w @institute/mobile
npm run deploy:mobile
```
Only the portal has a public address. It passes admin and mobile visitors to their own programs.
When the domain is bought, write it in `packages/shared/src/config/app.ts`, build and deploy all three, and point `*.domain` to the worker `institute-portal`.
An institute's own domain is added from the admin portal.

## Access test (needs PostgreSQL 15 on a computer, never use the live database)
`sh sql/tests/run.sh`
