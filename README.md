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
  auth/callback                     Email-confirmation handler
components/
  ui/        Buttons, inputs, cards, alerts, dialogs
  layout/    Sidebar / mobile navigation, theme toggle
  quiz/      Editor, import panel, player, results, quiz list
lib/
  supabase/  Browser, server and proxy (session refresh) clients
  import/    JSON / CSV / XLSX parsers → shared QuizDraft structure
  quiz.ts    Validation and conversions
  data.ts    Server-side queries
proxy.ts     Refreshes the auth session and protects routes
supabase/migrations/0001_initial_schema.sql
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

## 2. Run the database migration

1. In the Supabase dashboard, open **SQL Editor → New query**.
2. Paste the full contents of [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) and click **Run**.

This creates:

| Table          | Purpose                                                   |
| -------------- | --------------------------------------------------------- |
| `profiles`     | One row per user, created automatically on sign-up        |
| `quizzes`      | Quiz title and description, owned by a user               |
| `questions`    | Text, type, `options` (JSONB), correct answer, position   |
| `quiz_results` | Score, total, percentage per attempt (`user_id` nullable) |

It also creates the RLS policies, the `save_quiz` function (atomic create/update) and the triggers. The script can be run more than once safely.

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
npm test           # importer tests + SQL/RLS tests (in-memory Postgres, no Supabase needed)
```

## 5. Deploy to Vercel

1. Push the project to a GitHub, GitLab or Bitbucket repository.
2. In [Vercel](https://vercel.com), click **Add New → Project** and import the repository. The Next.js framework is detected automatically.
3. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (for Production and Preview).
4. Click **Deploy**.
5. In Supabase, go to **Authentication → URL Configuration**. Set **Site URL** to your Vercel URL and add `https://your-app.vercel.app/**` to the redirect URLs, so the confirmation emails link to your deployment.

You can also deploy from the CLI with `npx vercel` and add the variables with `vercel env add`.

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
