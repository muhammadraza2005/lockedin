# LockedIn

A habit tracker where the total only goes up. Log your prayers, Quran, gym, study and anything else, and watch the cumulative line climb. Missing a day does not reset anything.

One website for phone and laptop. On a phone it installs to the home screen and opens like an app.

## What it does

- **Today:** tick prayers by name, tap habits done, or enter a number. Fill in any earlier day.
- **What you have done:** active days and totals over the last 7, 20 or 30 days.
- **Progress:** one rising line per group, over the last 7 days or all time, always from 0.
  - On the combined chart each group adds at most 1 a day, the average of its habits. All 5 prayers but no Quran is 0.5. On the prayer page it is 5.
- **Habits:** add, edit, reorder, archive or delete habits and groups, and pick any line color from a color wheel.
- **Settings:** light and dark theme, CSV download, password change, account deletion.
- **Demo:** `/demo` runs the whole app on made-up data, without an account.

## Set up

### 1. Database

In Supabase, open **SQL Editor > New query**, paste all of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), and press **Run**. Then do the same with [`0002_any_group_color.sql`](supabase/migrations/0002_any_group_color.sql). Run each one once.

### 2. Keys

Copy `.env.example` to `.env.local` and fill in both values from **Project Settings > API Keys**. Never put the secret or `service_role` key in this app. It does not need one.

### 3. Run it

```bash
npm install
npm run dev
```

### 4. Deploy on Vercel

1. Import this repository in Vercel.
2. Add the same two variables from `.env.local` under **Environment Variables**, then deploy.
3. In Supabase, open **Authentication > URL Configuration**:
   - Set **Site URL** to your Vercel address.
   - Add `https://your-app.vercel.app/auth/confirm**` and `http://localhost:3000/auth/confirm**` to **Redirect URLs**.

### 5. Emails for other people

Supabase's built-in email service is for testing: it has a low hourly limit and only sends to members of your Supabase team. Before other people sign up, either connect your own SMTP service under **Authentication > Emails**, or turn off **Confirm email** under **Authentication > Sign In / Providers > Email**. With confirmation off, people can sign up with an address they do not own.

### 6. Google login (optional)

The **Continue with Google** button appears by itself once Google is switched on in Supabase, within a minute or two.

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), create a **Web application** client.
2. **Authorized JavaScript origins:** your Vercel address, and `http://localhost:3000`.
3. **Authorized redirect URIs:** the callback address shown on the Google page in Supabase, `https://your-project-ref.supabase.co/auth/v1/callback`.
4. In Supabase, open **Authentication > Sign In / Providers > Google**, switch it on, and paste the Client ID and Client Secret. The secret belongs only there, never in this code.

## Put it on a phone

- **Android, in Chrome:** menu, then **Add to Home screen**.
- **iPhone, in Safari:** Share, then **Add to Home Screen**.

Logging needs an internet connection.

## Code

| Path | What is there |
| --- | --- |
| `supabase/migrations` | Tables and security rules |
| `src/lib/stats.ts` | All counting: cumulative totals, points, periods |
| `src/lib/catalog.ts` | The starting habits |
| `src/lib/backend.ts` | Reading and saving, for the real app and the demo |
| `src/components` | Screens and charts |
| `src/app/globals.css` | Colors and styles. The palette is at the top. |
| `src/proxy.ts` | Session refresh and login redirects |

```bash
npm test           # counting, saving, and database security tests
npm run typecheck
npm run lint
npm run build
```

The database tests run the real SQL file in an in-memory Postgres and check that one user cannot read or change another user's rows.
