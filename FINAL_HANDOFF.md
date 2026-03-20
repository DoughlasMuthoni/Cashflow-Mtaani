# Cashflow Mtaani - Final MVP Handoff

## Product status
This package is the finalized MVP starter for **Cashflow Mtaani**:
- Next.js app router project
- Kenyan Gen Z / Nairobi Sheng money game
- 5 playable characters
- structured event library
- balancing config
- local save
- optional Supabase cloud save
- analytics write path
- leaderboard submit/read path
- sponsor/admin dashboard
- rollup endpoint for sponsor metrics
- PWA manifest for add-to-home-screen testing

## Main routes
- `/` - game
- `/admin` - sponsor/admin dashboard
- `/api/analytics` - analytics ingest
- `/api/leaderboard` - leaderboard submit/read
- `/api/admin/rollup` - sponsor metrics rollup trigger

## Environment variables
Required for full cloud mode:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET`

## Deployment order
1. Create Supabase project
2. Enable Anonymous Sign-Ins
3. Run `supabase/schema.sql`
4. Add env vars locally and in Vercel
5. Deploy to Vercel
6. Verify `/`, `/admin`, `/api/admin/rollup`
7. Test cloud save and leaderboard

## MVP scope included
- onboarding
- character select
- gameplay dashboard
- event cards and choices
- month summaries
- badges / XP / streak logic
- sponsor-facing reporting concept

## Not yet production-complete
- no full QA/build verification in this environment
- no native app packaging
- no real push notifications
- no fully polished visual/audio layer
- no advanced moderation / anti-abuse beyond basic server protections
- no CMS for live ops content editing

## Recommended immediate next step after deployment
Run a **20-50 user closed test** and tune:
- onboarding friction
- first-month completion rate
- event balance
- leaderboard engagement
- sponsor/admin metrics accuracy
