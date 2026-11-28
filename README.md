# HealthOS — Your Health. Your Memory. Your Voice.

HealthOS is a mobile-first, voice-first family health-memory prototype. It helps a family keep visit notes, test dates, follow-ups, reminders, vaccination records, allergies, family-entered health conditions, and notes for the next doctor appointment together.

> **Important:** HealthOS is a hackathon prototype and is not a medical record system. It does not diagnose, prescribe, or replace a clinician. Use fictional sample records for demonstrations. Browser `localStorage` and JSON backups are not encrypted medical storage.

## What's included

- React + Vite + Tailwind CSS interface.
- English, Tamil, Malayalam, Hindi, Kannada and Telugu interface language options.
- Browser voice input and speech output with text fallback.
- Visit confirmation, editing, timeline, sourced memory questions, reminders, and report-explanation demo.
- Family profiles with age, gender, weight, blood group, food allergies, vaccination records and editable health-condition checkboxes.
- Quick family-member summaries, notes to discuss with a doctor, specialist-navigation suggestions, JSON backup/restore, and a large-text memory view with read-aloud toggle.
- A fictional Amma/Appa dataset containing all 14 visits supplied for the hackathon demo. Each profile starts with its corresponding condition checkboxes selected.
- Additive sample-history migration: existing visit records are retained; missing sample records are added only once. In Settings, **Restore sample records** can add missing fictional records without deleting personal entries.
- Supabase email/password authentication and per-account cloud data storage with row-level security. Each account's records are private to that account.
- Docker Compose, Vercel and Netlify deployment configuration.

## Sample family profile flags

**Amma (Mother):** diabetes, high blood pressure, hypothyroidism/thyroid condition, knee pain (reported), and iron deficiency anaemia.

**Appa (Father):** heart condition, cataract-related changes, lower back pain (reported), and hearing difficulty (reported).

The app labels symptoms as reported symptoms rather than verified diagnoses. The sample medical records, readings and dates are fictional demo content.

## Run locally on Windows

Requirements: Node.js 22.12+ (Node 22 LTS recommended) and npm.

```powershell
# from the extracted healthos folder
npm.cmd install
npm.cmd run test:parser
npm.cmd run dev
```

Open `http://localhost:3000`. In PowerShell, use `npm.cmd` if the `npm.ps1` execution policy blocks `npm`.

The project includes the Rollup WebAssembly override because some Windows Application Control policies block Rollup's native `.node` module. Keep the `overrides` section in `package.json`.

## Production build

```powershell
npm.cmd run build
npm.cmd run preview
```

## Docker

The provided Dockerfile builds the static Vite app and serves it through Nginx. Docker Compose exposes port 3000:

```powershell
docker compose up --build
```

Open `http://localhost:3000`.

## Publish for friends and hackathon teammates

The application can be hosted as a public website. Before enabling real registrations, configure Supabase and deploy the repository:

1. Create a Supabase project.
2. Run the SQL in `supabase/schema.sql` in its SQL Editor. Keep Row Level Security enabled.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the Supabase project URL and public anon/publishable key. Never put a Supabase `service_role` key in this frontend.
4. Push this project to a public GitHub repository.
5. Import that repository into Vercel (or Netlify), set the same two environment variables, run `npm install` as the install command, `npm run build` as the build command, and `dist` as the output directory.
6. In Supabase Authentication settings, set the hosted site URL and allowed redirect URL to the exact deployed HTTPS URL. Set up SMTP/email confirmation before inviting external users.
7. Test sign-up, email verification, logout, login, and isolation using two different email accounts.

See [PUBLISHING.md](PUBLISHING.md) and [SUPABASE-SETUP.md](SUPABASE-SETUP.md) for full instructions.

### How teammates use the published app

Share the public website URL. Each friend/team member creates an account using their own Gmail, Yahoo, Outlook or other email address and a separate HealthOS password (not their mailbox password). Yahoo addresses work through email/password sign-up. Google and Microsoft OAuth need provider credentials to be configured in Supabase.

**Account privacy model:** each user's records are private to that authenticated account. The current prototype does not provide a shared team/family workspace where one account can see another account's data. Do not share a single account or real health details among team members.

## Tests

```powershell
npm.cmd run test:parser
```

This runs visit/date/voice/profile/specialist tests and the sample-history tests, including all 14 exact visit dates, all follow-up dates, same-day default test dates, condition flags, migration preservation and duplicate prevention.

## Main limitations

- Speech recognition availability and quality depend on Chrome/browser speech services and language support. Typing is always available as fallback.
- AI intent extraction and report OCR in this hackathon build are deterministic/mock functions, not a hosted medical AI service.
- The report explanation uses clearly labelled fictional sample data.
- Browser notifications may not fire while the browser is closed.
- Supabase account separation works only after your own Supabase project is configured and verified. Google/Microsoft OAuth need provider setup.
- Local browser storage and JSON backups are not encrypted medical storage. Complete a security/privacy review before any real patient use.
