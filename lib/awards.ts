/**
 * Class awards for the end of a live game, worked out from every answer.
 * Pure functions, so they can be tested without a browser or database.
 */

export interface AwardAnswer {
  player_id: string;
  question_index: number;
  /** null for poll answers (never right or wrong). */
  is_correct: boolean | null;
  points: number;
  response_ms: number;
}

export interface AwardPlayer {
  id: string;
  nickname: string;
  avatar?: string | null;
  score: number;
}

export interface Award {
  key: "lightning" | "sniper" | "fire" | "rocket" | "brain";
  emoji: string;
  title: string;
  /** What the award is for. */
  reason: string;
  player: AwardPlayer;
  /** The winning number, ready to show (e.g. "2,4 sek"). */
  detail: string;
}

// Albanian decimal comma, whatever locales the browser has.
const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} sek`;

/**
 * Up to five awards. A player wins at most two, so more of the class gets
 * one; ties go to the higher score, then the earlier name.
 */
export function computeAwards(players: AwardPlayer[], answers: AwardAnswer[], totalQuestions: number): Award[] {
  if (!players.length) return [];
  const scored = answers.filter((a) => a.is_correct !== null);
  if (!scored.length) return [];
  const byId = new Map(players.map((p) => [p.id, p]));
  const better = (a: AwardPlayer, b: AwardPlayer) => b.score - a.score || a.nickname.localeCompare(b.nickname, "sq");

  const stats = players.map((p) => {
    const mine = scored.filter((a) => a.player_id === p.id).sort((x, y) => x.question_index - y.question_index);
    const correct = mine.filter((a) => a.is_correct);
    // Longest run of correct answers in question order (a missed question breaks it).
    let streak = 0;
    let best = 0;
    let last = -2;
    for (const a of mine) {
      if (a.is_correct && a.question_index === last + 1) streak += 1;
      else streak = a.is_correct ? 1 : 0;
      last = a.question_index;
      best = Math.max(best, streak);
    }
    const avgMs = correct.length ? correct.reduce((s, a) => s + a.response_ms, 0) / correct.length : Infinity;
    return { p, correct: correct.length, best, avgMs };
  });

  // Rank after every question, to find the biggest comeback.
  const questionIndexes = [...new Set(scored.map((a) => a.question_index))].sort((a, b) => a - b);
  const running = new Map(players.map((p) => [p.id, 0]));
  const worstRank = new Map(players.map((p) => [p.id, 1]));
  for (const qi of questionIndexes) {
    for (const a of answers) if (a.question_index === qi) running.set(a.player_id, (running.get(a.player_id) ?? 0) + a.points);
    for (const p of players) {
      const mine = running.get(p.id) ?? 0;
      const rank = 1 + players.filter((o) => (running.get(o.id) ?? 0) > mine).length;
      worstRank.set(p.id, Math.max(worstRank.get(p.id) ?? 1, rank));
    }
  }
  const finalOrder = [...players].sort(better);
  const finalRank = new Map(finalOrder.map((p, i) => [p.id, i + 1]));

  // The hardest scored question: the lowest share of right answers.
  let hardest: { qi: number; rate: number } | null = null;
  for (const qi of questionIndexes) {
    const here = scored.filter((a) => a.question_index === qi);
    const rate = here.filter((a) => a.is_correct).length / Math.max(1, players.length);
    if (!hardest || rate < hardest.rate) hardest = { qi, rate };
  }

  const wins = new Map<string, number>();
  const pick = <T,>(items: T[], ok: (t: T) => boolean, cmp: (a: T, b: T) => number, who: (t: T) => AwardPlayer) => {
    const sorted = items.filter(ok).sort(cmp);
    return sorted.find((t) => (wins.get(who(t).id) ?? 0) < 2) ?? null;
  };
  const awards: Award[] = [];
  const give = (award: Omit<Award, "player">, player: AwardPlayer) => {
    wins.set(player.id, (wins.get(player.id) ?? 0) + 1);
    awards.push({ ...award, player });
  };

  const sniper = pick(stats, (s) => s.correct > 0, (a, b) => b.correct - a.correct || better(a.p, b.p), (s) => s.p);
  if (sniper)
    give({ key: "sniper", emoji: "🎯", title: "Snajperi", reason: "Më shumë përgjigje të sakta", detail: `${sniper.correct} nga ${totalQuestions}` }, sniper.p);

  const lightning = pick(stats, (s) => s.correct > 0, (a, b) => a.avgMs - b.avgMs || better(a.p, b.p), (s) => s.p);
  if (lightning)
    give({ key: "lightning", emoji: "⚡", title: "Rrufeja", reason: "Përgjigjet e sakta më të shpejta", detail: `mesatarisht ${seconds(lightning.avgMs)}` }, lightning.p);

  const fire = pick(stats, (s) => s.best >= 3, (a, b) => b.best - a.best || better(a.p, b.p), (s) => s.p);
  if (fire) give({ key: "fire", emoji: "🔥", title: "Zjarri", reason: "Seria më e gjatë pa gabim", detail: `${fire.best} radhazi` }, fire.p);

  const rockets = players.map((p) => ({ p, climb: (worstRank.get(p.id) ?? 1) - (finalRank.get(p.id) ?? 1) }));
  const rocket = pick(rockets, (r) => r.climb >= 2, (a, b) => b.climb - a.climb || better(a.p, b.p), (r) => r.p);
  if (rocket) give({ key: "rocket", emoji: "🚀", title: "Raketa", reason: "Kthesa më e madhe në renditje", detail: `u ngjit ${rocket.climb} vende` }, rocket.p);

  if (hardest && hardest.rate < 1) {
    const solvers = scored
      .filter((a) => a.question_index === hardest!.qi && a.is_correct)
      .map((a) => ({ a, p: byId.get(a.player_id) }))
      .filter((x): x is { a: AwardAnswer; p: AwardPlayer } => !!x.p);
    const brain = pick(solvers, () => true, (x, y) => x.a.response_ms - y.a.response_ms, (x) => x.p);
    if (brain)
      give(
        {
          key: "brain",
          emoji: "🧠",
          title: "Truri",
          reason: `E qëlloi pyetjen më të vështirë (nr. ${hardest.qi + 1})`,
          detail: `vetëm ${Math.round(hardest.rate * 100)}% e klasës e qëlluan`,
        },
        brain.p,
      );
  }
  return awards;
}

/** Live badges an avatar earns during a game. */
export interface AvatarBadge {
  emoji: string;
  label: string;
}

export function liveBadges(opts: { rank?: number | null; streak?: number | null; fastest?: boolean; climbed?: number | null }): AvatarBadge[] {
  const badges: AvatarBadge[] = [];
  if (opts.rank === 1) badges.push({ emoji: "👑", label: "I pari" });
  if ((opts.streak ?? 0) >= 3) badges.push({ emoji: "🔥", label: `${opts.streak} radhazi` });
  if (opts.fastest) badges.push({ emoji: "⚡", label: "Më i shpejti" });
  if ((opts.climbed ?? 0) >= 2) badges.push({ emoji: "🚀", label: `U ngjit ${opts.climbed} vende` });
  return badges;
}
