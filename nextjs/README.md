# Shababna Next.js migration preview

This is an isolated migration workspace. It does not replace the existing GitHub Pages website.

## Stack
- Next.js 16.5.3 App Router
- React 19.3.1
- Supabase SSR cookies using @supabase/ssr 0.12.7
- Existing Supabase project is reused; no database migration is run by this app.

## Local setup
1. Use Node.js 20.9 or newer.
2. Copy .env.example to .env.local.
3. Add the existing Supabase publishable key to NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
4. Run npm install, then npm run dev.

## Vercel setup
- Connect the repository to Vercel.
- Set Root Directory to nextjs.
- Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to Preview and Production environments.
- Keep this as a Preview deployment until all legacy pages, permissions, Storage, push notifications, quizzes, attendance, and PWA offline behavior have passed parity testing.

## Performance design
- The initial sign-in page is statically rendered and does not wait for a Supabase network request before displaying its HTML.
- Protected portal requests refresh/verify the auth session using Next.js Proxy and Supabase SSR cookies.
- No broad service-worker pre-cache runs during the initial page load.

## Migration safety
- Do not change the production GitHub Pages workflow or production domain as part of this preview.
- Do not migrate or modify the existing Supabase database, Edge Functions, or Storage buckets in this first phase.
- Existing binary uploads remain in the original Supabase Storage project.


## Compatibility phase (current)
Before replacing the original pages one by one, the build copies the existing browser-facing assets into `nextjs/public`:
- All current HTML modules (Bible, Agpeya, journal, attendance, quizzes, lessons, trips, chat, admin and servant screens, etc.).
- Shared browser JS/CSS, images, manifest and service worker.
- All Bible JSON files under `bible-data/`.

This keeps existing page URLs and browser-side Supabase/RLS behavior working when served by the Next.js app. The portal dashboard now links to same-origin Next.js-hosted paths instead of GitHub Pages. This is a compatibility bridge, not a claim that every page has already been rewritten as a native React Server/Client Component.

## Remaining parity work before production cutover
- Rewrite each legacy module as native App Router UI and route handlers, preserving its exact workflows.
- Test all role boundaries and database RLS behavior against real member/servant/admin accounts.
- Verify seat booking/change approvals, payments and trip receipts, exams/reviews, attendance/points, profile/account switching, chat, birthdays, push notifications and offline Bible/Agpeya.
- Verify Storage binary files and push delivery on supported mobile devices.
- Run end-to-end tests before changing the production domain or disabling GitHub Pages.
