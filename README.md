# Quizzo

**Quizzo** is a quiz platform for classrooms. Teachers build quizzes in a slide editor or import them from files, then run them as live games that students join from their phones, or assign them as homework with a deadline. Every game is saved as a report that can be exported.

The interface is in Albanian. This document is in English.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_Auth-3FCF8E?logo=supabase&logoColor=white)

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Database migrations](#database-migrations)
- [Deploying to Vercel](#deploying-to-vercel)
- [Running a live game](#running-a-live-game)
- [Importing quizzes](#importing-quizzes)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Security](#security)

---

## Features

### Building quizzes

| Feature | Details |
| --- | --- |
| **Slide editor** | A full-screen builder with a slide rail you can drag to reorder, a large question canvas and per-question settings. Input is validated before saving, and each save runs as one database transaction. |
| **Question types** | Multiple choice (2–6 options), true/false, and polls (*Sondazh*) that collect opinions with no correct answer and no points. |
| **Several correct answers** | Mark more than one option as correct, and choose whether any one of them scores or students must pick all of them. |
| **Explanations** | An optional short text per question saying why the answer is right. It appears after the reveal on the host screen, on phones, in the end-of-game review, in solo results and in the printed answer key. It is never sent to players before the reveal. |
| **Per-question settings** | Time limit (5–240 s), standard, double or no points, and an image (uploaded, dragged in, pasted with Ctrl+V, or linked). Photos are resized before upload. |
| **Productivity tools** | Undo/redo, duplicating questions, pasting many questions at once as plain text, copying questions from your other quizzes, and keyboard shortcuts (press `?` in the builder to see them). |
| **Autosave** | Unsaved work is kept in the browser and offered back after a crash, a closed tab or a reload. |
| **Import and export** | Import from JSON, CSV or Excel with an editable preview that highlights problems. Export any quiz as JSON or Excel in the same format, ready to re-import. |
| **Print / PDF** | A clean test sheet with a name line, and the answer key on its own page, marked on the questions, or left out. |

### Organising quizzes

- **Tags.** Label quizzes by subject, class or topic and filter the list with one click.
- **Search and sort.** Search by title, description or tag, and sort the list.
- **Bulk actions.** Select several quizzes to tag or delete them together.
- **Duplicate.** Copy any quiz in one click.
- **Sharing between teachers.** Turn on a share link for a quiz. Any signed-in teacher who opens it can preview the questions and add a copy to their own library. The original never changes, and the link can be turned off at any time.

### Live games

- **Joining without accounts.** Students join from any device with a 6-digit code or by scanning a QR code. A student who closes the tab can rejoin from the same device.
- **Synced host screen.** Every question opens with a 3-second lead-in, then a timer ring, an answer chart and an animated scoreboard. The game ends on a podium with confetti.
- **Speed-based scoring.** A correct answer is worth up to 1000 points (2000 on double-points questions), falling to 500 at the time limit.
- **Double-points moments.** A double-points question opens with a gold "×2" stamp that slams onto the screen, spinning rays, a screen shake and a drum roll. Phones flash gold and vibrate, the question card glows, and a correct answer shows a "×2" badge.
- **Avatars that dress up.** Sixteen illustrated characters drawn for Quizzo, each with its own silhouette, tail and markings (SVG, so they look the same on every device), with hats, glasses, neckwear and backgrounds that students combine in a dressing room. The animals blink, laugh, cry and fall asleep, and the outfit follows them through the lobby, race and podium.
- **Gift boxes.** Three right answers in a row win a gift box with a rare item (golden crown, astronaut helmet, robot visor…) that can be worn straight away. Won items are remembered on the student's device.
- **A playable lobby.** While the class gathers, every phone is a controller: animals on the big screen jump, dance, spin and throw snowballs at each other. Every tap charges the class's shared energy until the Christmas tree lights up (or the disco starts).
- **Live reactions.** Between questions students send 👏 😂 😮 🔥 ❤️ that float up the host screen. The host can switch moves and reactions off with **R**.
- **Who has answered.** Animals hop onto the question screen once their owner has answered, without showing the answer.
- **Winter holidays theme.** From 1 December to 10 January the app turns into a snowy night with fairy lights, Santa's sleigh, sled races, a podium of wrapped gifts, New Year's fireworks and "Jingle Bells" in the lobby. The host chooses per game (by season, winter or classic), and the snowflake button turns it off for the rest of the app.
- **The race ("Gara").** Between questions the scoreboard is a race: every animal runs in its own lane towards a finish flag that stands for a perfect score, dashing forward by the points it just earned. Press **G** (or the button) to switch to the classic list.
- **Earned badges.** Avatars collect live badges during the game: 👑 in the lead, 🔥 three or more right in a row (with a glowing fire aura), ⚡ the fastest right answer to the question, 🚀 climbed two or more places.
- **Talking avatars.** After each question the student's animal jumps for joy or wobbles sadly on their phone and says something in a speech bubble ("Jam zjarr! 3 radhazi 🔥", "Hmm… afër!", "Më zuri gjumi!").
- **Class awards ("Çmimet e klasës").** After the podium, award cards flip in one by one: 🎯 Snajperi (most right answers), ⚡ Rrufeja (fastest right answers), 🔥 Zjarri (longest streak), 🚀 Raketa (biggest comeback) and 🧠 Truri (cracked the hardest question). Nobody gets more than two, so more of the class is celebrated.
- **Lobby controls.** Lock the lobby, remove players, shuffle questions or answers, play only *N* random questions from a larger bank, and give every player a random, child-friendly nickname.
- **During a question.** Give everyone 10 more seconds, reveal the answer early, or see who hasn't answered yet.
- **On the phone.** Students get instant feedback, points that count up, rank changes, vibration, and a review of all their answers when the game ends.
- **Classroom-ready host screen.** It has a full-screen mode, keyboard shortcuts and sound effects that can be muted. The sound is generated in the browser, so there are no audio files.

### Homework and reports

- **Challenges.** Assign a quiz with a deadline. Students play at their own pace with instant feedback, and you watch their progress live.
- **Reports.** Every game is saved with a leaderboard, a per-question breakdown and each player's answers. Reports can be exported to Excel or CSV, and deleted when no longer needed.
- **Solo practice.** Play any quiz yourself, then see your score, a per-question review and the history of your attempts.

### Accounts and interface

- Registration with optional email confirmation, password reset by email, password change, and signing out of every device.
- Light and dark themes, and a responsive layout for desktop, tablet and phone.
- A fully Albanian interface: screens, messages, dates and file templates. Imports also accept Albanian true/false words such as *E vërtetë / E gabuar* and *po / jo*.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack, `proxy.ts`) |
| UI | React 19, Tailwind CSS 4, [Lucide](https://lucide.dev) icons, Fredoka and Nunito fonts |
| Language | TypeScript |
| Backend | [Supabase](https://supabase.com): Postgres, Auth, Storage and Realtime |
| Files | [SheetJS](https://sheetjs.com) for Excel import and export |
| Hosting | [Vercel](https://vercel.com) |

All game logic runs in Postgres functions, protected by Row Level Security. There is no separate backend server.

---

## Getting started

### Prerequisites

- Node.js **20.9 or newer** (the current LTS is recommended)
- A free [Supabase](https://supabase.com) project

### 1. Install

```bash
git clone https://github.com/ArtinKastrati/quiz-app.git
cd quiz-app
npm install
```

### 2. Create a Supabase project

1. At [supabase.com](https://supabase.com), click **New project**, pick a name, a database password and a region, and wait for it to finish provisioning.
2. Open **Project Settings → API** (called **API Keys** in newer dashboards) and copy the **Project URL** and the **anon / public** key. Newer projects call it the *publishable* key; either works.

> [!WARNING]
> Never use the `service_role` / secret key in this app. It isn't needed, and every variable prefixed `NEXT_PUBLIC_` is sent to the browser.

### 3. Configure environment variables

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY
```

### 4. Set up the database

Run the SQL migrations as described in [Database migrations](#database-migrations).

### 5. Configure authentication

In Supabase, open **Authentication → Sign In / Providers → Email**:

- **Confirm email ON** (the default): new users must click the link in the confirmation email before signing in.
- **Confirm email OFF**: users are signed in as soon as they register.

Under **Authentication → URL Configuration**, set the **Site URL** to your production URL. Add `http://localhost:3000/**` and `https://your-app.vercel.app/**` to the redirect URLs. Confirmation and password-reset links use these addresses.

### 6. Run

```bash
npm run dev
```

Open <http://localhost:3000>, register an account and create your first quiz.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Type-check the project |
| `npm test` | Run the importer and database test suites |

---

## Database migrations

In the Supabase dashboard, open **SQL Editor → New query**. For each file, paste its full contents and click **Run**, in order:

| # | File | Adds |
| --- | --- | --- |
| 1 | [`0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) | Profiles, quizzes, questions, results, RLS policies and `save_quiz` |
| 2 | [`0002_live_games.sql`](supabase/migrations/0002_live_games.sql) | Live games, players and answers |
| 3 | [`0003_reports_and_duplicate.sql`](supabase/migrations/0003_reports_and_duplicate.sql) | Game reports and quiz duplication |
| 4 | [`0004_game_features.sql`](supabase/migrations/0004_game_features.sql) | Per-question settings, lobby lock, shuffling, rejoining and challenges |
| 5 | [`0005_multiple_answers.sql`](supabase/migrations/0005_multiple_answers.sql) | Several correct answers per question and deleting reports |
| 6 | [`0006_polls_and_images.sql`](supabase/migrations/0006_polls_and_images.sql) | Poll questions and the `quiz-images` Storage bucket |
| 7 | [`0007_points_cap.sql`](supabase/migrations/0007_points_cap.sql) | The 1000 / 2000 points cap |
| 8 | [`0008_extra_time_and_review.sql`](supabase/migrations/0008_extra_time_and_review.sql) | Extra time for the host and the answer review for players |
| 9 | [`0009_sharing_and_tags.sql`](supabase/migrations/0009_sharing_and_tags.sql) | Share links between teachers and tags |
| 10 | [`0010_question_count_and_random_names.sql`](supabase/migrations/0010_question_count_and_random_names.sql) | Playing only some questions and random nicknames |
| 11 | [`0011_explanations_and_avatars.sql`](supabase/migrations/0011_explanations_and_avatars.sql) | Question explanations and player avatars |
| 12 | [`0012_outfits_and_themes.sql`](supabase/migrations/0012_outfits_and_themes.sql) | Avatar outfits and game themes |

When updating an existing database, run only the files you haven't run yet.

> [!NOTE]
> Migrations **0005 and later** are safe to run again, in order. Migrations **0001–0004** refuse to run on a database that already has 0005, because they would replace newer functions. If an older file was re-run before this check existed, run 0005 and every later file again, in order.

If you use the Supabase CLI instead: `supabase link`, then `supabase db push`.

---

## Deploying to Vercel

1. Push the repository to GitHub, GitLab or Bitbucket.
2. In [Vercel](https://vercel.com), click **Add New → Project** and import the repository. Next.js is detected automatically.
3. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Production and Preview.
4. Click **Deploy**.
5. In Supabase, go to **Authentication → URL Configuration**. Set the **Site URL** to your Vercel URL and add `https://your-app.vercel.app/**` to the redirect URLs.

You can also deploy from the command line with `npx vercel` and add the variables with `vercel env add`.

---

## Running a live game

1. On a quiz card, click **Nis lojën**, choose **Lojë live** and click **Hap lojën**. Put the lobby on a projector, and press **F** for full screen.
2. Students scan the QR code, or open your site (or `/join`) and enter the 6-digit code.
3. In the lobby, optionally set the time per question, the number of questions, shuffling and random nicknames. Use **Kyç** to stop new players joining.
4. Click **Fillo lojën**. The answer is revealed when time runs out, when everyone has answered, or when you click **Shfaq përgjigjen**.
5. After each question, the host sees an answer chart and the scoreboard, while each student sees their result, points and rank.
6. The game ends on a podium. Click **Shiko raportin** for the full results, or find them later under **Raportet**.

**Host shortcuts:** `Space` / `→` next, `T` +10 seconds, `G` race or list, `R` moves and reactions on or off, `F` full screen, `M` mute.

**Challenges (homework):** choose **Sfidë me afat** instead of **Lojë live**, set a deadline and share the code or link. Students start whenever they like. **Mbyll sfidën** ends the challenge early.

**Scoring:** a correct answer earns 1000 points if instant, falling to 500 at the time limit. Double-points questions score twice that, and no-points questions score 0. Streaks are shown but add no extra points. The server timestamps every answer, so the timing can't be faked on the student's device.

---

## Importing quizzes

Open **Importo kuiz**, choose a file, review the preview and save. Templates for every format can be downloaded from the Import page or from [`public/templates/`](public/templates).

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
      "question": "Which of these are planets?",
      "type": "multiple_choice",
      "options": ["Mars", "The Moon", "Venus", "The Sun"],
      "correct_answers": ["Mars", "Venus"],
      "select_all": true,
      "time_limit": 30
    },
    {
      "question": "The Pacific is the largest ocean on Earth.",
      "type": "true_false",
      "correct_answer": "True"
    }
  ]
}
```

- A top-level array of questions is also accepted.
- Some keys have aliases:
  - `question_text` / `text`
  - `question_type`
  - `answers` / `choices`
  - `correct` / `answer`
  - `correct_index` (0-based)
- Options may be objects, such as `{ "text": "Paris", "correct": true }`.
- Optional keys on each question: `time_limit`, `points` (`standard`, `double`, `none`), `image_url` and `explanation` (also `shpjegimi`, up to 500 characters).

### CSV and Excel

The first row holds the column names. Case, spaces and underscores in the names are ignored.

| question | type | option_1 | option_2 | option_3 | option_4 | correct_answer |
| --- | --- | --- | --- | --- | --- | --- |
| What is the capital of France? | multiple_choice | Berlin | Madrid | Paris | Rome | Paris |
| Which planet is red? | multiple_choice | Venus | Mars | Jupiter | | B |
| The Pacific is the largest ocean. | true_false | | | | | True |

- Up to `option_6`. The forms `option_a`…`option_f`, `a`…`f`, or a single `options` column separated by `|` also work.
- `correct_answer` can be the option text, a letter (A–F) or a 1-based number.
  - For several correct answers, put them in one cell separated by `;` or `|`, for example `A;C`.
  - A `select_all` column (`yes` / `po`) means students must pick all of them.
- `type` is optional. Rows with no options, or with only True/False, are treated as true/false.
- Optional columns:
  - `quiz_title` and `quiz_description`. Otherwise the file name is used as the title.
  - `time_limit`, `points`, `image_url` and `explanation` (or `shpjegimi`).
- Excel files use the first sheet that has data. CSV files may use commas or semicolons.

Unreadable files are rejected with an explanation, and so are files missing required columns. Problems in individual questions are listed as warnings and highlighted in the preview, so you can fix them before saving.

---

## Testing

```bash
npm test
```

| Suite | What it covers |
| --- | --- |
| `test:import` | The JSON, CSV, Excel and plain-text parsers, aliases, warnings and edge cases |
| `test:sql` | All migrations on an in-memory Postgres ([PGlite](https://pglite.dev)). It covers Row Level Security, `save_quiz`, the full live-game flow, scoring, challenges, sharing and the migration safety checks. |

No Supabase project is needed to run the tests.

---

## Project structure

```text
app/
  (auth)/                  Sign in, register, forgot password
  (app)/dashboard          Overview and recent quizzes
  (app)/quizzes            Quiz library, create, import, edit, play, results
  (app)/reports            Game history and reports
  (app)/share/[token]      Preview and copy a shared quiz
  (app)/account            Password and sessions
  live/host/[gameId]       Host screen (signed in)
  live/play/[gameId]       Player screen (no account)
  join                     Enter a game code
  print/[id]               Printable test sheet
  auth/callback            Email confirmation and password reset
components/
  ui/                      Buttons, inputs, cards, dialogs, menus
  layout/                  App shell, navigation, theme toggle
  quiz/                    Editor, importer, library, sharing, tags, printing
  live/                    Host and player screens, timer, effects
  avatar/                  Drawn animals, their clothes and the dressing room
  festive/                 Winter holidays theme
  reports/                 Report view and exports
lib/
  supabase/                Browser, server and proxy clients
  import/                  JSON / CSV / XLSX / text parsers → one shared format
  live.ts                  Live-game sync, clock and helpers
  quiz.ts, data.ts         Validation, conversions and server queries
  errors.ts                Database errors translated into Albanian
proxy.ts                   Session refresh and route protection
supabase/migrations/       SQL schema, policies and functions (0001–0012)
public/templates/          Downloadable import templates
scripts/                   Test suites
```

---

## Security

- **No secret keys in the browser.** Only the public anon key is used. All data access goes through Row Level Security policies that allow each user to see only their own rows.
- **Players never touch tables directly.** Every player action goes through a database function that checks the player's secret token. Correct answers, and a player's own score, are only sent after the question is revealed.
- **The server is the referee.** Answer times are measured by the database clock, scores are calculated in Postgres, and late or repeated answers are rejected.
- **Owner functions run with the caller's rights.** `save_quiz` and `set_quiz_sharing` run as `SECURITY INVOKER`, so RLS applies to them too. Functions that must run with higher rights, such as the player functions and opening a shared quiz, each do one narrow job and check who is calling.
- **The database enforces the data rules.** Constraints check question types, the number of options, correct answers, tags and scores, as well as the app.
- **Inactive games expire.** Live games inactive for 12 hours can no longer be joined.
