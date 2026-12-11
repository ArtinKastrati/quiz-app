# QuizDesk: Quiz Management App

A simple, responsive web app for creating, importing, editing and playing quizzes.

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres + Auth), Lucide icons. Ready to deploy on Vercel.

## Features

- **Auth:** register, sign in, sign out. Every page except the auth pages requires sign-in, and each user sees only their own quizzes (enforced by Postgres Row Level Security).
- **Dashboard:** total quizzes, total questions, quiz attempts, recently created quizzes, and a searchable list of all quizzes with Play, Edit and Delete buttons.
- **Create and edit:** title, description, and any number of questions. Questions can be multiple choice (2–6 options) or true/false (options filled in automatically). You can reorder and remove questions, and click to mark the correct answer. Input is validated before saving, and each save runs as one database transaction.
- **Import:** JSON, CSV and Excel (`.xlsx`). The file is read and validated in the browser and converted to one internal format. You get an editable preview with any problems highlighted, and you save when ready. Templates for all three formats can be downloaded.
- **Play:** one question at a time, with a progress bar, Previous/Next buttons and keyboard shortcuts (1–6 / A–F to answer, Enter to continue).
- **Results:** total, correct, incorrect, score and percentage, a per-question review, and a history of previous attempts. Includes Restart Quiz and Back to Dashboard buttons.
- **Home page:** at `/`, players can type a game code directly, and teachers can sign in or create an account.
- **Reports:** every live game is saved. You get a leaderboard, a per-question breakdown, each player's answers, and export to Excel or CSV.
- **Duplicate:** copy any quiz from the ⋯ menu on its card.
- **Live games:** host a quiz for a room of players. Players join on their phones at `/join` with a 6-digit code and a nickname, with no account needed. Faster correct answers earn more points, with a bonus for answer streaks. There is a leaderboard after every question and a podium at the end. See [Live games](#live-games).
- Light and dark themes.

## Project structure

```
app/
  (auth)/login, (auth)/register     Auth pages
  (app)/dashboard                   Dashboard (protected)
  (app)/quizzes                     All quizzes
  (app)/quizzes/create              New quiz
  (app)/quizzes/import              Import from file
  (app)/quizzes/[id]/edit|play|results
  (app)/reports, (app)/reports/[gameId]   Live game history and reports
  live/host/[gameId]                Host screen for a live game (signed in)
  live/play/[gameId]                Player screen (no account)
  join                              Enter game code + nickname (no account)
  auth/callback                     Email-confirmation handler
components/
  ui/        Buttons, inputs, cards, alerts, dialogs
  layout/    Sidebar / mobile navigation, theme toggle
  quiz/      Editor, import panel, player, results, quiz list
  live/      Host screen (full screen, QR code), join form, player screen
  reports/   Game report view
lib/
  supabase/  Browser, server and proxy (session refresh) clients
  import/    JSON / CSV / XLSX parsers → shared QuizDraft structure
  quiz.ts    Validation and conversions
  data.ts    Server-side queries
proxy.ts     Refreshes the auth session and protects routes
supabase/migrations/   0001 core schema, 0002 live games, 0003 reports + duplicate
public/templates/   Downloadable import templates
scripts/            Tests for importers and SQL/RLS
```

## 1. Create a Supabase project

1. Sign in at [supabase.com](https://supabase.com) and click **New project**.
2. Pick a name, a database password and a region, then wait for it to finish provisioning.
3. Open **Project Settings → API** (called **API Keys** in newer dashboards) and copy:
   - the **Project URL**
   - the **anon / public** key (newer projects call it the *publishable* key; either works)

Never put the `service_role` / secret key in this app. It isn't needed, and anything prefixed `NEXT_PUBLIC_` is sent to the browser.

## 2. Run the database migrations

In the Supabase dashboard, open **SQL Editor → New query** and run each file in order, pasting its full contents and clicking **Run**:

1. [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql): quizzes, questions, results, auth
2. [`supabase/migrations/0002_live_games.sql`](supabase/migrations/0002_live_games.sql): live games
3. [`supabase/migrations/0003_reports_and_duplicate.sql`](supabase/migrations/0003_reports_and_duplicate.sql): live game reports and duplicating quizzes

If you already ran the earlier files, run only the ones you haven't run yet.

This creates:

| Table          | Purpose                                                   |
| -------------- | --------------------------------------------------------- |
| `profiles`     | One row per user, created automatically on sign-up        |
| `quizzes`      | Quiz title and description, owned by a user               |
| `questions`    | Text, type, `options` (JSONB), correct answer, position   |
| `quiz_results` | Score, total, percentage per attempt (`user_id` nullable) |

It also creates the RLS policies, the `save_quiz` function (atomic create/update) and the triggers. Migration 0002 adds `live_games`, `live_players` and `live_answers`, plus the functions that run a live game. Both scripts can be run more than once safely.

If you use the Supabase CLI instead: `supabase link` then `supabase db push`.

**Auth settings (Authentication → Sign In / Providers → Email):**

- **Confirm email ON** (the default): new users must click the link in the confirmation email before signing in. Add your site URLs under **Authentication → URL Configuration**. Set the Site URL to your production URL, and add `http://localhost:3000/**` and `https://your-app.vercel.app/**` to the redirect URLs.
- **Confirm email OFF**: users are signed in as soon as they register.

## 3. Configure environment variables

```bash
cp .env.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY
```

## 4. Run locally

Requires Node.js 20.9 or newer (the current LTS is recommended).

```bash
npm install
npm run dev
```

Open http://localhost:3000, register an account and create your first quiz.

Other scripts:

```bash
npm run build      # production build
npm run typecheck  # TypeScript only
npm test           # importer tests + SQL/RLS/live-game tests (in-memory Postgres, no Supabase needed)
```

## 5. Deploy to Vercel

1. Push the project to a GitHub, GitLab or Bitbucket repository.
2. In [Vercel](https://vercel.com), click **Add New → Project** and import the repository. The Next.js framework is detected automatically.
3. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (for Production and Preview).
4. Click **Deploy**.
5. In Supabase, go to **Authentication → URL Configuration**. Set **Site URL** to your Vercel URL and add `https://your-app.vercel.app/**` to the redirect URLs, so the confirmation emails link to your deployment.

You can also deploy from the CLI with `npx vercel` and add the variables with `vercel env add`.

## Live games

1. On any quiz card, click **Host live**. This opens the host page with a 6-digit code and a QR code. Put it on a projector or shared screen, and click **Full screen** (or press **F**) to hide the browser bars.
2. Players scan the QR code, or open your site (or `/join`) on their phones or laptops, enter the code and a nickname, and they're in. No account is needed. The host can remove a player by clicking the × next to their name.
3. Pick the time per question (5–120 seconds) and click **Start game**.
4. Each question is shown on the host screen and on every player's device. The answer is revealed automatically when time runs out or everyone has answered, or when the host clicks **Show answer now**.
5. After each question, players see whether they were right, their points, streak and rank. The host sees how many people chose each answer and the top 5.
6. The final screen shows a podium. Players see their final place and the top 10.
7. Open **Reports** in the sidebar, or click **View report** on the final screen, to see the full results and export them to Excel or CSV.

**Scoring:** a correct answer is worth 1000 points if instant, falling to 500 points at the time limit. Each answer in a row after the first adds +100, up to +500. Wrong or missing answers score 0 and reset the streak. The server timestamps every answer, so the timing can't be faked on the player's device.

**How it works:** the host must be signed in and can only host their own quizzes. Players never get direct access to the tables. Every player action goes through a database function that checks the player's secret token, and correct answers (and the player's own score) are only sent after a question is revealed. Screens stay in sync with Supabase Realtime broadcast messages, with polling every 2 seconds as a fallback, so nothing needs to be configured in Supabase. Games that are inactive for 12 hours can no longer be joined.

## Import file formats

Download the templates from the Import page or from `public/templates/`.

### JSON

```json
{
  "title": "General Knowledge",
  "description": "Optional",
  "questions": [
    {
      "question": "What is the capital of France?",
      "type": "multiple_choice",
      "options": ["Berlin", "Madrid", "Paris", "Rome"],
      "correct_answer": "Paris"
    },
    {
      "question": "The Pacific is the largest ocean on Earth.",
      "type": "true_false",
      "correct_answer": "True"
    }
  ]
}
```

A top-level array of questions is also accepted. Some keys have aliases: `question_text` / `text`, `question_type`, `answers` / `choices`, `correct` / `answer`, and `correct_index` (0-based). Options can also be objects such as `{ "text": "Paris", "correct": true }`.

### CSV / Excel

The first row is a header row. Column names ignore case, spaces and underscores.

| question                       | type            | option_1 | option_2 | option_3 | option_4 | correct_answer |
| ------------------------------ | --------------- | -------- | -------- | -------- | -------- | -------------- |
| What is the capital of France? | multiple_choice | Berlin   | Madrid   | Paris    | Rome     | Paris          |
| Which planet is red?           | multiple_choice | Venus    | Mars     | Jupiter  |          | B              |
| The Pacific is the largest...  | true_false      |          |          |          |          | True           |

- Up to `option_6`. `option_a`…`option_f`, `a`…`f` or a single `options` column separated by `|` also work.
- `correct_answer` can be the option text, a letter (A–F) or a 1-based number.
- `type` is optional. Rows with no options, or only True/False, are treated as true/false.
- Optional `quiz_title` and `quiz_description` columns set the quiz details. Otherwise the file name is used as the title.
- For Excel, the first sheet that has data is used. CSV files can use commas or semicolons.

Files that are unreadable, or missing the required columns, are rejected with an explanation. Problems in individual questions, such as a correct answer that matches no option, are listed as warnings and highlighted in the preview so you can fix them before saving.

## Security notes

- Only the public anon key is used in the browser. All data access goes through RLS policies that allow access only to the signed-in user's own rows.
- `save_quiz` runs as `SECURITY INVOKER`, so RLS applies to it as well. Only the `handle_new_user` trigger runs with elevated rights, and all it does is insert a profile row.
- Constraints in the database also check questions: valid type, 2–6 options, and a correct answer that is one of the options.
