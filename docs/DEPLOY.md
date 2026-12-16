# Deploy online (Vercel + Supabase)

1. Supabase: create a project `zondertech-racing`, run `supabase/migrations/001_leaderboard.sql` in the SQL editor.
2. Vercel: import the GitHub repo (framework Vite). Add env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project Settings > API).
3. Every push to `main` auto-deploys. Without env vars the game runs in offline mode.

Anti-cheat note: anonymous inserts are open. Before launch, move submission into a Supabase Edge Function that validates lap times against checkpoint timestamps.
