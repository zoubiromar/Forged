# Forge — home strength coach

**Live app: [zoubiromar.github.io/Forged](https://zoubiromar.github.io/Forged/)** — open it on your phone and use
**Share → Add to Home Screen** (iPhone) or **⋮ → Install app** (Android). It works offline once installed and keeps
your workouts on the device.

A personal workout app built around one specific home gym:

| Gear | What the app uses it for |
| --- | --- |
| **Yoleo adjustable bench** (7 back · 4 seat · 3 leg positions) | Flat, incline, decline and upright pressing, rows, curls, hip thrusts, decline sit-ups |
| **Eisenlink adjustable dumbbell** — one dumbbell: 10, 15, 20 … 50 lb (5 lb steps) | Every dumbbell move is a single-dumbbell move: goblet, single-arm, or both hands on one bell |
| **RELIFE power tower** | Pull-ups, chin-ups, dips, vertical knee raises, L-sits, inverted rows, deep push-ups on the handles |
| **Gritin mini loop bands** (Light → XX-Heavy) | Pull-aparts, external rotations, pushdowns, lateral walks, hamstring curls |
| **Polygon fabric hip bands** (Light · Medium · Heavy) | Squats, bridges, clamshells, kickbacks, abductions |
| Bodyweight | Push-ups, squats, lunges, core, conditioning, mobility |

Nothing else is ever programmed. Switch any piece off in **Settings → My gym** (e.g. when travelling) and every
workout, coach suggestion and reroll adapts.

## Run it locally

```bash
npm install
npm run dev            # http://localhost:5180
```

### On your phone

Phone and computer on the same Wi-Fi:

```bash
npm run dev:phone      # prints a "Network" URL, e.g. http://192.168.1.20:5180
```

Open that URL on the phone. For the installed, offline-capable version:

```bash
npm run build
npm run preview:phone  # serves the production build on the network
```

Then use **Share → Add to Home Screen** (iOS) or **Install app** (Android). The build uses relative paths and a
hash router, so `dist/` works on any static host.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: it installs, runs the unit tests, builds and publishes
`dist/` to GitHub Pages (Settings → Pages → Source: GitHub Actions). Run it by hand from the Actions tab with
**Run workflow**.

## What's inside

- **Home** — three buttons: Calendar, Today's Workout, Select a Workout.
- **Today** — the coach's pick with plain-language reasons, a live recovery heat map, readiness per muscle group,
  Quick / Standard / Long sessions and alternatives.
- **Select a workout** — 41 programmes (splits, full body, upper/lower, arms, core, HIIT, EMOM, bands-only,
  bodyweight, mobility, prehab) plus a browser for all 177 exercises. Workouts that promise specific gear ("bands only", "no equipment", "one dumbbell") never leave it, even when you reroll.
- **Workout session** — exercises grouped Warm-up → Main work → Accessories → Core → Cool-down, each row with an
  animated image, sets × reps, suggested dumbbell weight or band level, a **reroll** button and a checkbox.
  Supersets are bracketed, circuits show rounds. **Start** plays a 3-2-1-GO countdown; the screen stays awake while
  you train. Finish logs the session to the calendar.
- **Exercise page** — looping animation with play/pause, slow motion, a traced movement path and working-muscle
  glow; set tracker with reps/weight steppers, timed holds, progression advice and your best set. The rest timer
  (beeps + vibration) keeps counting if you go back to the list, and taps through to the exercise.
- **Calendar** — month view with trained days lit by session size, PR markers, day details, a coach forecast for
  future days, an 8-week chart against your weekly goal, personal bests, a monthly muscle-group breakdown and a
  shelf of 20 trophies.
- **Summary** — confetti, stats, personal records, trophies unlocked, how-did-it-feel rating (it feeds the coach's
  fatigue estimate) and the muscles hit.
- **Settings** — 10 themes (Crimson is the red/black/white default; every theme recolours the UI *and* the
  animations), profile, units, weekly goal, equipment, sound/vibration, backup export/import.

## How the coach decides

1. Every logged set adds load to the muscles it trains (primary 1×, secondary 0.5×, scaled by how demanding the
   exercise is).
2. Load decays per muscle on its own recovery clock (calves/abs ~36–40 h, quads/hamstrings ~72 h), giving a
   readiness score.
3. Weekly volume vs. a target per muscle and days since last trained give a "need" score; need × readiness is the
   priority.
4. Each session template is measured by the exercises it would actually generate, then scored on how much
   high-priority muscle it hits, minus a penalty for anything still recovering. Three hard days in a row, or
   everything fatigued, makes Active Recovery win.
5. Coaching rules on top: quads, hamstrings, glutes, chest and lats get a full 48 hours before being trained hard
   again; after a week or more off you come back with full body; once you've trained today the suggestion is
   recovery; workouts your switched-on gear can't really deliver are never suggested. How a session *felt*
   (Easy → Brutal) scales its fatigue.

Example covered by the tests: legs + shoulders on Monday and chest + biceps on Wednesday → Friday's pick is
**Back & Triceps**.

### Ordered slots and rerolls

Workouts are lists of *slots* (role + movement pattern + target muscles), e.g. "Main · vertical pull" or
"Isolation · triceps extension". A reroll only swaps within the same slot, so a heavy compound stays first and
isolation work stays late. Rerolls cycle through fresh options before repeating. Superset pairs hand over with a
15-second switch — the rest timer points you to the partner move, then back for the next round.

## Animation engine

`src/anim/` is a small 2D skeletal system: segment lengths for a ~178 cm athlete, two-bone IK for hands and feet,
keyframed poses with easing, and SVG props drawn after the real equipment (square-plate dumbbell, red-trim bench,
red-pad tower, both band types). Colours are CSS variables, so themes restyle everything. A single shared
`requestAnimationFrame` loop drives every figure and pauses off-screen ones.

Blending between keyframes is anatomical: limbs blend in one consistent representation, joints keep their bend
side, knees and hips stay inside their ranges, feet pivot on the ball of the foot, and moves that keep their
direction flow through waypoints without stopping. `src/anim/anim.test.ts` samples every animation 480 times per
loop and fails on backward knees, joints popping sides, sudden jumps, limbs through the floor or a loop seam.

`/#/dev/gallery` shows every animation in a grid (`?ids=pullup,burpee`, `?only=curl`, `?page=0`, `?size=400`,
`?freeze=0.5`).

## Data

Everything is stored locally in the browser (`localStorage`), so the app works offline and without an account.
With an account (below) it also syncs. Backup files still work: **Settings → Export backup** saves one, and
**Import backup** checks the file really is a Forge backup and asks before replacing anything. On a new phone the
first-run screen has **Restore a backup** too.

## Accounts and sync

Accounts are optional. With one, your settings and every finished workout sync to a small Supabase database,
so a new phone picks up exactly where the old one left off.

### The Supabase project

Forge uses the Supabase project **Forge** (`xtouqbuvhubdtsddqduu`, Canada Central). Its URL and publishable key are
in [`.env.production`](.env.production), which every production build reads. Both are public by design (they ship
inside the app; row-level security keeps each account's data private). The secret key, `service_role` key and
access tokens never go in the app or this repo.

The project is already set up. To set one up from scratch:

1. **Create the project.** At [supabase.com/dashboard](https://supabase.com/dashboard) choose **New project**,
   name it `forge`, pick the region closest to you and the Free plan. Save the database password somewhere safe.
2. **Email + password sign-in, no confirmation email.** Go to **Authentication → Sign In / Providers → Email**:
   turn **Enable Email provider** on, turn **Confirm email** off, set **Minimum password length** to `8`, then
   **Save**.
3. **Site URL.** Go to **Authentication → URL Configuration**, set **Site URL** to
   `https://zoubiromar.github.io/Forged/` and **Save**.
4. **Create the table.** Open **SQL Editor → New query**, paste the whole of
   [`supabase/migrations/20261210000001_forge_state.sql`](supabase/migrations/20261210000001_forge_state.sql)
   and press **Run**. It creates one table, `forge_state`, locked down so each account can only read and write
   its own row. Running it again is safe.
5. **Give the build the two public values.** From **Project Settings → API Keys** and **Data API**, copy the
   **publishable** key (older projects: **anon public**) and the **Project URL** into `.env.production` as
   `VITE_SUPABASE_ANON_KEY` and `VITE_SUPABASE_URL`. Pushing to `main` redeploys.

Without those values the app still builds and works exactly as before, just without accounts. Development
servers (`npm run dev`) and the tests never read `.env.production`, so they don't touch the real project.

### How sync works

- **The phone stays the source.** Progress is saved on the phone first, exactly as before; the account holds one
  synced copy (settings, every finished workout, and markers for deleted workouts). The workout you're in the
  middle of never leaves the phone, so two phones can't fight over it.
- **When.** On logging in or creating an account, when the app opens, about 3 seconds after any change, and when
  the app comes back online or into view. Failed syncs retry on their own. Offline, nothing is lost: Settings shows
  "Offline · will sync when online" and the changes go up later.
- **Merging, never overwriting.** Each sync downloads the account's copy, merges it with the phone's, keeps the
  result on the phone and saves it back. Workouts from both sides are combined; when both have the same workout,
  the newer edit wins; a workout deleted on either phone stays deleted; the newer settings win, except that
  logging in adopts the account's settings. Every save names the version it read, so if another phone saved in
  between, the sync merges again instead of overwriting.
- **Safety copy.** Before sync changes a phone's data for the first time, the previous copy is kept on the phone.
  **Settings → Account → Restore this phone's copy** puts it back.

### Progress from before accounts

A phone that already has workouts and no account asks once when it opens: **Save your N workouts?**

- **Create account** uploads the phone's progress unchanged.
- **I already have an account** logs in and merges the phone's workouts with the account's.
- **Not now** keeps everything as it is and asks again in 3 days. Until then Home shows a **Not backed up** chip
  that opens the same choice.

Logging out (**Settings → Account → Log out**) only signs this phone out; its workouts stay on it and in the account.

### Forgotten passwords and removing accounts

There is no reset-by-email in the app. To give someone a new password, open **SQL Editor → New query** in the
Supabase project and run (with their email and the new password):

```sql
update auth.users
set encrypted_password = extensions.crypt('their-new-password', extensions.gen_salt('bf'))
where email = 'person@example.com';
```

**Authentication → Users** lists every account. Deleting a user there also deletes their synced copy; phones
keep their own.

## Tests

```bash
npm test                                         # library, animation quality, coach, generator, reroll, progression
CHROME_PATH=/path/to/chrome npm run test:e2e      # phone + desktop user flows (needs the dev server port free or running)
```

The end-to-end tests run the app with accounts on, talking to an in-memory Supabase
(`tests/e2e/supabase-mock.ts`), so they never touch the real project.

To check a real project (after the setup above), point the live tests at it. They run the sync engine against the
real database (first upload, two phones, a save race, row-level security, sign-in errors), then two browser
"phones" through the app. They sign up a few throwaway `forge-live-…@example.com` users; delete them afterwards
under **Authentication → Users**.

```bash
LIVE_SUPABASE_URL=https://<project>.supabase.co LIVE_SUPABASE_ANON_KEY=<anon key> CHROME_PATH=/path/to/chrome npm run test:live
```

## Layout

```
src/
  anim/        skeleton, IK, timeline, SVG renderer, equipment props
  data/        muscles, 177 exercises (push, pull, legs, core, conditioning, mobility), workout templates
  engine/      recovery model, coach ranking, slot generator + reroll, progression, logging, stats
  store/       local persistence, actions and the additive state migration
  sync/        merging two copies of progress, the sync engine and its status
  auth/        accounts: register, log in, log out, friendly errors
  lib/         dates, sounds, the Supabase client and other helpers
  pages/       Home, Today, Library, Session, Exercise, Summary, Calendar, Settings
  ui/          shared components, muscle map, icons, onboarding
  theme/       theme palettes
supabase/
  migrations/  the forge_state table and its row-level security
```
