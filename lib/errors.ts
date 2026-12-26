/** Known server / auth messages and their Albanian text. */
const TRANSLATIONS: [RegExp, string][] = [
  [/A quiz needs at least one question/i, "Kuizi duhet të ketë të paktën një pyetje."],
  [/Could not create a game code/i, "Nuk u krijua kodi i lojës. Provo përsëri."],
  [/^Game not found/i, "Loja nuk u gjet."],
  [/Invalid answer/i, "Përgjigje e pavlefshme."],
  [/(?:Could not find the function public\.|function public\.)(set_quiz_sharing|shared_quiz_preview|copy_shared_quiz)\b|column quizzes\.(tags|share_token) does not exist|Could not find the '(tags|share_token)' column/i, "Kjo veçori kërkon migrimin 0009 në Supabase."],
  [/This share link does not work any more/i, "Kjo lidhje nuk punon më. Mund të jetë çaktivizuar nga mësuesi që e ndau."],
  [/(?:Could not find the function public\.|function public\.)(host_add_time|player_review)\b/i, "Kjo veçori kërkon migrimin 0008 në Supabase."],
  [/(?:Could not find the function public\.|function public\.)(host_set_question_count|host_set_random_names)\b/i, "Kjo veçori kërkon migrimin 0010 në Supabase."],
  [/(?:Could not find the function public\.|function public\.)(host_set_theme|set_avatar)\b/i, "Kjo veçori kërkon migrimin 0012 në Supabase."],
  [/(?:Could not find the function public\.|function public\.)(publish_quiz|unpublish_quiz|public_quizzes|public_quiz_preview|copy_public_quiz|report_public_quiz)\b/i, "Biblioteka publike kërkon migrimin 0013 në Supabase."],
  [/(?:Could not find the function public\.|function public\.)(host_set_test_mode|host_mark_written|submit_written_answer)\b|violates check constraint "questions_options_check"/i, "Përgjigjet me shkrim dhe mënyra test kërkojnë migrimin 0015 në Supabase."],
  [/(?:Could not find the (?:function|table) '?public\.|(?:function|relation) "?public\.)(save_class|host_set_class|join_class_game|class_gradebook|classes|class_students)\b/i, "Klasat kërkojnë migrimin 0016 në Supabase."],
  [/(?:Could not find the function public\.|function public\.)(save_class_test|delete_class_test|set_class_mark)\b/i, "Rezultatet me dorë kërkojnë migrimin 0017 në Supabase."],
  [/violates check constraint "questions_question_type_check"/i, "Ky lloj pyetjeje kërkon migrimet 0015 dhe 0018 në Supabase."],
  [/(?:Could not find the function public\.|function public\.)host_revote\b/i, "Votimi i dytë kërkon migrimin 0018 në Supabase."],
  [/cannot be answered twice/i, "Kjo pyetje nuk mund të votohet përsëri."],
  [/Points must be between/i, "Pikët duhet të jenë nga 0 deri te maksimumi."],
  [/maximum must be between/i, "Maksimumi duhet të jetë nga 1 deri në 1000 pikë."],
  [/^Test not found/i, "Ky test nuk ekziston më."],
  [/Class not found/i, "Kjo klasë nuk ekziston më."],
  [/Two students in the class/i, "Dy nxënës kanë të njëjtin emër. Shto edhe shkronjën e parë të mbiemrit."],
  [/up to 100 students/i, "Një klasë mund të ketë deri në 100 nxënës."],
  [/class can only be changed/i, "Klasa mund të ndryshohet vetëm para se të hyjë dikush."],
  [/Pick your name/i, "Zgjidh emrin tënd nga lista e klasës."],
  [/already joined with this name/i, "Dikush ka hyrë tashmë me këtë emër. Thuaji mësuesit."],
  [/Wait until the question is over/i, "Prit derisa të mbyllet pyetja."],
  [/at least one accepted answer/i, "Duhet të mbetet të paktën një përgjigje e pranuar."],
  [/This quiz is not in the library any more/i, "Ky kuiz nuk është më në bibliotekë. Mund ta ketë hequr mësuesi që e publikoi."],
  [/unchanged copy of another teacher/i, "Kjo është një kopje e pandryshuar e kuizit të një mësuesi tjetër. Përshtate sipas dëshirës, pastaj publikoje."],
  [/Enter the name to show in the library/i, "Shkruaj një emër me 2 deri në 40 shkronja, jo adresën e email-it."],
  [/Choose at least one question/i, "Zgjidh të paktën një pyetje."],
  [/The review opens when your game is over/i, "Përgjigjet shihen kur të mbarojë loja."],
  [/Could not choose the best candidate function|Could not find the function public\.submit_answer/i, "Databaza nuk është përditësuar. Mësuesi duhet të ekzekutojë migrimin 0006 në Supabase."],
  [/No game found with that code/i, "Nuk ka lojë me këtë kod. Kontrollo kodin dhe provo përsëri."],
  [/Pick a deadline/i, "Zgjidh një afat nga 5 minuta deri në 60 ditë nga tani."],
  [/Please enter a nickname/i, "Shkruaj një emër."],
  [/^Quiz not found/i, "Kuizi nuk u gjet."],
  [/Quiz title is required/i, "Shkruaj titullin e kuizit."],
  [/nickname is already taken/i, "Ky emër është zënë. Provo një tjetër."],
  [/locked this game/i, "Mësuesi e ka kyçur lojën. Kërkoji ta hapë."],
  [/can only be changed before the game starts/i, "Këto cilësime ndryshohen vetëm para fillimit të lojës."],
  [/This game has ended/i, "Kjo lojë ka mbaruar."],
  [/This game is full/i, "Loja është plot."],
  [/This quiz has no questions/i, "Ky kuiz nuk ka pyetje."],
  [/Unknown game mode/i, "Lloj i panjohur loje."],
  [/no longer in this game/i, "Nuk je më në këtë lojë."],
  [/Invalid login credentials/i, "Email-i ose fjalëkalimi është i gabuar."],
  [/Email not confirmed/i, "Konfirmo email-in tënd përpara se të hysh. Kontrollo kutinë postare."],
  [/User already registered|already been registered/i, "Ekziston tashmë një llogari me këtë email. Hyr në llogari."],
  [/New password should be different/i, "Fjalëkalimi i ri duhet të ndryshojë nga i vjetri."],
  [/Auth session missing|session.*not found/i, "Seanca ka skaduar. Kërko një lidhje të re ose hyr përsëri."],
  [/email link is invalid or has expired|otp.*expired|token has expired/i, "Lidhja nga email-i ka skaduar ose është e pavlefshme. Kërko një të re."],
  [/A true\/false question has exactly one correct answer/i, "Pyetjet e vërtetë/e gabuar kanë vetëm një përgjigje të saktë."],
  [/Password should be at least (\d+)/i, "Fjalëkalimi duhet të ketë të paktën $1 karaktere."],
  [/Unable to validate email|invalid format|email address .* is invalid/i, "Kjo adresë email-i nuk është e vlefshme."],
  [/rate limit|only request this after/i, "Shumë përpjekje. Prit pak dhe provo përsëri."],
  [/row-level security|permission denied/i, "Nuk ke leje për këtë veprim."],
];

/** Turn Supabase / network errors into an Albanian message suitable for users. */
export function friendlyError(err: unknown, fallback = "Diçka shkoi keq. Provo përsëri."): string {
  const message =
    typeof err === "string" ? err : err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  if (!message) return fallback;
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
    return "Nuk u lidh me serverin. Kontrollo internetin dhe provo përsëri.";
  }
  if (/jwt expired|invalid jwt|not authenticated|must be signed in/i.test(message)) {
    return "Seanca ka skaduar. Hyr përsëri në llogari.";
  }
  for (const [re, text] of TRANSLATIONS) {
    const m = message.match(re);
    if (m) return text.replace("$1", m[1] ?? "");
  }
  return message;
}

/** True when the error means this player was removed from the game. */
export function isRemovedError(err: unknown) {
  if (!err || typeof err !== "object") return false;
  const e = err as { message?: string; hint?: string };
  return e.hint === "removed" || /no longer in this game/i.test(e.message ?? "");
}
