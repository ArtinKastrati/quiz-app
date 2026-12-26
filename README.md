# Quizzo

**Live site: [quizzo-ks.vercel.app](https://quizzo-ks.vercel.app)** · Students join a game at [quizzo-ks.vercel.app/join](https://quizzo-ks.vercel.app/join)

Quizzo is a quiz platform for classrooms. Teachers build a quiz, import one, or pick a ready-made one from the public library. They run it as a live game that students join from their phones, or assign it as homework with a deadline. Students need no account, and every game is saved as a report.

The interface is in Albanian. This document is in English.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_Auth-3FCF8E?logo=supabase&logoColor=white)

![Students' animals in the lobby, around a Christmas tree they lit together](docs/images/lobby.jpg)

| The race between questions | The podium |
| --- | --- |
| ![Animals racing on sleds towards the finish line](docs/images/race.jpg) | ![The three winners on a podium of wrapped gifts](docs/images/podium.jpg) |

<sub>Screenshots show the winter theme, with sample players.</sub>

## Contents

- [Features](#features)
- [Running a live game](#running-a-live-game)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Database migrations](#database-migrations)
- [Deploying](#deploying)
- [Importing quizzes](#importing-quizzes)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Security and privacy](#security-and-privacy)

---

## Features

### Building quizzes

| Feature | Details |
| --- | --- |
| **Slide editor** | A full-screen builder with a slide rail you can drag to reorder, a large question canvas and per-question settings. |
| **Question types** | Multiple choice (2–6 options), true/false, written answers (*Përgjigje me shkrim*), putting items in order (*Renditje*), and polls (*Sondazh*) with no correct answer and no points. |
| **Several correct answers** | Any one of them scores, or students must pick all of them. |
| **Written answers** | Students type the answer. Capitals, extra spaces, a final full stop and *ë*/*ç* make no difference, up to six answers can be accepted, and the teacher can accept another one after the question. |
| **Ordering** | Write the items in the right order, such as events by year, steps of a task or lines of a program. Students always see them mixed. |
| **Explanations** | An optional short text saying why the answer is right, shown only after the reveal. |
| **Per-question settings** | Time limit (5–240 s), standard, double or no points, and an image (uploaded, dragged in, pasted or linked). |
| **Productivity tools** | Undo and redo, duplicating questions, pasting many at once as plain text, copying from other quizzes, and keyboard shortcuts (press `?`). |
| **Autosave** | Unsaved work is kept in the browser and offered back after a crash, a closed tab or a reload. |
| **Import, export and print** | JSON, CSV and Excel import with an editable preview, JSON and Excel export, and a printable test sheet with an optional answer key, in up to four versions (A–D) with the questions and answers in a different order. |

### Finding and sharing quizzes

- **Public library (*Biblioteka publike*).** Any teacher can make a quiz public, with a name of their choice, a subject and a class level. Other signed-in teachers can search titles, tags and the questions themselves (with or without *ë* and *ç*), preview the quiz, and play it with a class in one click.
- **Everyone works on their own copy.** The original never changes, and its owner can take it out of the library at any time. The library shows how many teachers use a quiz, never who they are.
- **Reporting.** Once three teachers report a quiz, it is hidden until the site owner reviews it.
- **Private share links.** Send a quiz to one colleague without making it public.
- **Organising.** Tags, search, sorting, duplicating, and tagging or deleting several quizzes at once.

### Live games

- **No accounts for students.** They scan a QR code or type a 6-digit code, and can rejoin from the same device if they close the tab.
- **A synced big screen.** Each question has a countdown, a timer, an answer chart and a scoreboard shown as a race or a list. Double-points questions get their own dramatic opening.
- **Control for the teacher.** Lock the lobby, remove players, shuffle, play only some of the questions, give everyone a random nickname, add 10 seconds, reveal early, or see who hasn't answered.
- **Discuss and vote again (*Diskuto dhe voto përsëri*).** When fewer than 70% get a multiple-choice or true/false question right, the class sees how it voted, but not the answer. Students talk it over and vote once more, and only the second vote counts. The report keeps both. It can be turned off in the lobby settings.
- **Feedback on every phone.** Points, rank, streaks and explanations after each question, and a review of all answers at the end.
- **Test mode (*Mënyra test*).** For a graded test: speed doesn't matter, and there is no ranking, podium or music. In a homework test, students see their results only once it closes.
- **A fair finish.** After the podium, the class awards (*Çmimet e klasës*) also celebrate the most accurate student, the fastest, the longest streak, the biggest comeback, and whoever cracked the hardest question.

### Characters

![The twenty-four Quizzo characters](docs/images/characters.jpg)

- **Twenty-four illustrated characters**, from a fox to a robot, that students dress in hats, glasses, neckwear and backgrounds. They blink, laugh, cry and fall asleep.
- **Gift boxes.** Every three right answers in a row win a rare item, remembered on the student's device.
- **A playable lobby.** While the class gathers, phones make the animals jump, dance, spin and throw snowballs on the big screen. Together the taps light the Christmas tree or start the disco.
- **Reactions.** Students send 👏 😂 😮 🔥 ❤️ between questions. The teacher can switch moves and reactions off.
- **Winter theme.** On by itself from 1 December to 10 January. The teacher can choose the theme for each game.

### Homework, reports and the app itself

- **Challenges.** Assign a quiz with a deadline. Students play at their own pace while the teacher follows their progress.
- **Practising mistakes (*Ushtro gabimet*).** After a quiz, students can go over the questions they got wrong until every one is right.
- **Reports.** A leaderboard, a breakdown of each question and every student's answers, with Excel and CSV export.
- **Classes and gradebook (*Klasat*).** Teachers keep a list of names per class (paste it from Word or Excel). Students in a class game pick their name instead of typing one, the teacher sees who hasn't joined, and the gradebook collects every student's grade, average and absences, with Excel export. Teachers can also enter paper or oral tests by hand, a make-up result for a student who missed a quiz, and excused absences. It can show one period of the school year, and prints a results sheet per student for parents.
- **Grades.** Each student gets a grade from 1 to 5, from their share of right answers. Teachers set their own limits.
- **Revision quizzes.** One click turns the questions the class found hard (under 60% right) into a new quiz.
- **Solo practice.** Teachers can try any of their quizzes and review the result.
- **Everywhere.** Light and dark themes, and layouts for desktop, tablet and phone.

---

## Running a live game

1. On a quiz card, or on a quiz in the public library, click **Nis lojën**, choose **Lojë live** and click **Hap lojën**. Put the lobby on a projector, and press **F** for full screen.
2. Students scan the QR code, or open [quizzo-ks.vercel.app/join](https://quizzo-ks.vercel.app/join) and enter the 6-digit code. They pick a nickname and dress a character.
3. Open **Cilësimet** in the lobby to set the theme, the time per question, the number of questions, shuffling and random nicknames. Use **Kyç** to stop new players joining.
4. Click **Fillo lojën**. The answer is revealed when time runs out, when everyone has answered, or when you click **Shfaq përgjigjen**.
5. After each question, the big screen shows an answer chart and the race, while each student sees their result, points and rank.
6. The game ends on a podium, followed by the class awards. Click **Shiko raportin** for the full results, or find them later under **Raportet**.

**Host shortcuts:** `Space` / `→` next, `T` +10 seconds, `G` race or list, `R` moves and reactions on or off, `F` full screen, `M` mute.

**Challenges (homework):** choose **Sfidë me afat** instead of **Lojë live**, set a deadline and share the code or link. Students start whenever they like. **Mbyll sfidën** ends the challenge early.

**Classes:** create the class once under **Klasat**, then choose it in the **Nis lojën** dialog. Anyone with the code of an open class game can see the names in the list, so first names with an initial are enough.

**Test mode:** switch on **Mënyra test** when you start the game, or in **Cilësimet** in the lobby. Every correct answer is then worth 1000 points at any speed.

**Written answers:** when the answer is revealed, click **Prano** next to what a student wrote to count it as right. Everyone who wrote it gets the points. You can also do this later in the report.

**Scoring:** a correct answer earns 1000 points if instant, falling to 500 at the time limit. Double-points questions score twice that, and no-points questions score 0. Streaks are shown but add no extra points. The server timestamps every answer, so the timing can't be faked on the student's device.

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

> [!IMPORTANT]
> Supabase's built-in email service is only for testing. It delivers only to members of your Supabase project team, and only a couple of messages per hour. Before other people register, set up your own email provider under **Authentication → Emails → SMTP Settings** ([Supabase guide](https://supabase.com/docs/guides/auth/auth-smtp)). Without it, they never receive the confirmation email, or the password-reset email.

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
| 13 | [`0013_public_library.sql`](supabase/migrations/0013_public_library.sql) | Public library, copies and reports |
| 14 | [`0014_more_characters.sql`](supabase/migrations/0014_more_characters.sql) | Eight more characters |
| 15 | [`0015_written_answers_and_tests.sql`](supabase/migrations/0015_written_answers_and_tests.sql) | Written answers and test mode |
| 16 | [`0016_classes.sql`](supabase/migrations/0016_classes.sql) | Classes, student lists and the gradebook |
| 17 | [`0017_class_marks.sql`](supabase/migrations/0017_class_marks.sql) | Paper tests, make-up results and excused absences in the gradebook |
| 18 | [`0018_ordering_and_revote.sql`](supabase/migrations/0018_ordering_and_revote.sql) | Ordering questions and voting again after a discussion |

When updating an existing database, run only the files you haven't run yet.

> [!NOTE]
> Migrations **0005 and later** are safe to run again, in order. Migrations **0001–0004** refuse to run on a database that already has 0005, because they would replace newer functions. If an older file was re-run before this check existed, run 0005 and every later file again, in order.

If you use the Supabase CLI instead: `supabase link`, then `supabase db push`.

---

## Deploying

The public site, [quizzo-ks.vercel.app](https://quizzo-ks.vercel.app), runs on Vercel. To deploy your own copy:

1. In [Vercel](https://vercel.com), click **Add New → Project** and import the repository. Next.js is detected automatically.
2. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Production and Preview.
3. Click **Deploy**.
4. In Supabase, go to **Authentication → URL Configuration**. Set the **Site URL** to your site's address and add it with `/**` to the redirect URLs, for example `https://quizzo-ks.vercel.app/**`.
5. Set up an email provider, as described in [Configure authentication](#5-configure-authentication).

**Releasing an update:** when it includes a new file in `supabase/migrations/`, run that file in Supabase too. Until then the app keeps working, and features that need it say which migration is missing.

**How many students at once:** every phone in a game holds one Supabase Realtime connection. The free plan allows [200 at the same time](https://supabase.com/docs/guides/realtime/limits), about six full classes. Phones that can't connect still play, but update every two seconds instead of instantly.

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
    },
    {
      "question": "How many days are in a week?",
      "type": "short_answer",
      "options": ["7", "seven"]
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
- For `short_answer`, `options` holds the answers that are accepted.
- For `ordering`, `options` lists the items in the right order.
- Optional keys on each question: `time_limit`, `points` (`standard`, `double`, `none`), `image_url` and `explanation` (also `shpjegimi`, up to 500 characters).

### CSV and Excel

The first row holds the column names. Case, spaces and underscores in the names are ignored.

| question | type | option_1 | option_2 | option_3 | option_4 | correct_answer |
| --- | --- | --- | --- | --- | --- | --- |
| What is the capital of France? | multiple_choice | Berlin | Madrid | Paris | Rome | Paris |
| Which planet is red? | multiple_choice | Venus | Mars | Jupiter | | B |
| The Pacific is the largest ocean. | true_false | | | | | True |
| How many days are in a week? | short_answer | | | | | 7;seven |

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
| `test:import` | The JSON, CSV, Excel and plain-text parsers, plus the rules for written answers, grades, revision quizzes, the gradebook, printed test versions, class awards, outfits and the holiday season |
| `test:sql` | All migrations on an in-memory Postgres ([PGlite](https://pglite.dev)). It covers Row Level Security, `save_quiz`, the full live-game flow, scoring, written answers, test mode, classes, challenges, outfits, sharing, the public library and the migration safety checks. |

No Supabase project is needed to run the tests.

---

## Project structure

```text
app/
  (auth)/                  Sign in, register, forgot password
  (app)/dashboard          Overview and recent quizzes
  (app)/quizzes            My quizzes: create, import, edit, play, results
  (app)/classes            Classes and gradebooks
  (app)/reports            Game history and reports
  (app)/share/[token]      Preview and copy a shared quiz
  (app)/library            Public library: browse, preview, play or copy
  (app)/account            Password and sessions
  live/host/[gameId]       Host screen (signed in)
  live/play/[gameId]       Player screen (no account)
  join                     Enter a game code
  print/[id]               Printable test sheet
  auth/callback            Email confirmation and password reset
components/
  ui/                      Buttons, inputs, cards, dialogs, menus
  layout/                  App shell, navigation, theme toggle
  quiz/                    Editor, importer, quiz list, sharing, tags, printing
  live/                    Host and player screens, timer, effects
  library/                 Public library and the publish dialog
  avatar/                  Drawn characters, their clothes and the dressing room
  festive/                 Winter holidays theme
  reports/                 Report view and exports
lib/
  supabase/                Browser, server and proxy clients
  import/                  JSON / CSV / XLSX / text parsers → one shared format
  live.ts                  Live-game sync, clock and helpers
  quiz.ts, data.ts         Validation, conversions and server queries
  outfits.ts, awards.ts    Rules for characters, gifts and class awards
  library.ts               Subjects, levels and filters of the public library
  errors.ts                Database errors translated into Albanian
proxy.ts                   Session refresh and route protection
supabase/migrations/       SQL schema, policies and functions (0001–0018)
public/templates/          Downloadable import templates
docs/images/               Pictures used in this document
scripts/                   Test suites
```

---

## Security and privacy

- **No secret keys in the browser.** Only the public anon key is used. Row Level Security lets each teacher read only their own rows.
- **Little student data.** Students have no account. A game stores a nickname, an animal and the answers.
- **Public quizzes show their answers** to anyone with an account, so don't publish a test before using it. Teachers' email addresses are never shown.
- **Players never touch tables directly.** Every player action goes through a database function that checks the player's secret token. Correct answers, and a player's own score, are only sent after the question is revealed.
- **The server is the referee.** Answer times are measured by the database clock, scores are calculated in Postgres, and late or repeated answers are rejected.
- **Owner functions run with the caller's rights.** `save_quiz` and `set_quiz_sharing` run as `SECURITY INVOKER`, so RLS applies to them too. Functions that must run with higher rights, such as the player functions, shared quizzes and the public library, each do one narrow job and check who is calling.
- **The database enforces the data rules.** Constraints check question types, the number of options, correct answers, tags and scores, as well as the app.
- **Inactive games expire.** Live games inactive for 12 hours can no longer be joined.
