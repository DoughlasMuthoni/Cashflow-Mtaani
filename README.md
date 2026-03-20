# Cashflow Mtaani MVP

A Next.js starter for a Nairobi Gen Z cashflow game focused on Kenyan youth.

## What's inside
- Next.js 15 app router
- Tailwind styling
- multi-file component/data structure
- 5 playable characters
- local save state
- event/choice loop
- XP, streaks, badges, monthly summary
- sponsor-ready challenge and leaderboard slots
- 100-event content library (40 common + 12 per character)

## Run locally
```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## File structure
- `app/page.tsx` - main playable MVP shell
- `data/game-data.ts` - characters, challenges, badges, event cards
- `lib/types.ts` - core types
- `lib/game-utils.ts` - economy and progression helpers
- `components/ui.tsx` - lightweight UI primitives

## What this is
This is a front-end MVP starter. It is suitable for:
- UX testing
- event writing iteration
- sponsor slot planning
- early investor/demo walkthroughs
- handoff to a developer or Codex for backend buildout

## What still needs to be built
- persistent backend save/profile system
- analytics
- real leaderboard persistence
- authentication
- audio and animation polish
- ad integrations
- sponsor management layer
- event balancing and deeper economy tuning


## Supabase Cloud Save

This starter now includes an optional Supabase-backed cloud save layer.

### What it does
- creates an anonymous player session
- stores a player profile with nickname and favorite character
- saves the current game state to `game_saves`
- loads the latest cloud save back into the MVP

### Setup
1. Copy `.env.example` to `.env.local`
2. Add your Supabase URL and anon key
3. In Supabase Auth, enable **Anonymous Sign-Ins**
4. Run the SQL in `supabase/schema.sql` in the Supabase SQL editor
5. Start the app

### Notes
- Without Supabase env vars, the game still works with local browser save
- This is MVP cloud persistence, not a full production auth/account system
- Next sensible build step: analytics + real leaderboard tables + event telemetry
