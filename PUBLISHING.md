# Publishing HealthOS for friends and hackathon teammates

This is a deployment guide for the HealthOS prototype. The project files are prepared for hosting, but this guide does not mean a public site has already been deployed. You must configure your own Supabase project and hosting account.

## A. Configure Supabase authentication and private storage

1. Create a Supabase project.
2. Open the SQL Editor and run `supabase/schema.sql`.
3. In Project Settings → API, copy the **Project URL** and **anon/public key**.
4. Locally, copy `.env.example` to `.env.local` and set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
```

5. Enable Email in Authentication → Providers. Keep email confirmation enabled for shared/public testing.
6. Configure SMTP for dependable verification messages before inviting friends.
7. Add your eventual HTTPS site address to Authentication → URL Configuration → Site URL and Redirect URLs.

Never put a service-role key in Vite environment variables or frontend source. The browser only receives the public anon key; Row Level Security is what protects user rows.

## B. Push to a public GitHub repository

Create a new public empty repository named `healthos`. In the extracted project folder:

```powershell
git init
git add .
git commit -m "Build HealthOS family health memory prototype"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/healthos.git
git push -u origin main
```

After running `npm install`, commit the generated `package-lock.json` too so hosted builds use a reproducible dependency tree. Do not commit `.env.local`.

## C. Deploy with Vercel

1. Sign in to Vercel and import the public `healthos` repository.
2. Framework preset: Vite.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as project environment variables.
6. Deploy.
7. Copy the deployed HTTPS URL into Supabase's Site URL and Redirect URLs, then redeploy if needed.

The included `vercel.json` provides an SPA fallback rewrite.

## D. Alternative: Netlify

Import the GitHub repository. The included `netlify.toml` configures `npm run build` and `dist`. Add the same two Vite environment variables in the Netlify site settings. Add the resulting HTTPS URL to Supabase's allowed redirect URLs.

## E. How your team uses it

Send friends the public website URL. Each person signs up with their own email address and a separate HealthOS password. Gmail/Yahoo/Outlook addresses may be used as the account email, but users must never enter their mailbox password into HealthOS.

Each account receives a private data space. The current schema intentionally prevents cross-account access. This means teammates can each test HealthOS independently; it does **not** yet mean they can collaborate on one shared family record.

## F. Pre-share checklist

- Sign up with a test email and verify it.
- Add a fictional profile and save a visit.
- Log out and use a second test email.
- Confirm that the second account cannot see the first account's data.
- Log back into the first account and confirm its data is still present.
- Test backup/restore and account logout.
- Confirm the demo/sample label is visible.
- Do not enter real patient data into this hackathon prototype.
