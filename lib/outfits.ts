import { AVATARS } from "./avatars";

/**
 * What an animal wears. Saved in live_players.avatar as "🦊~3102": the
 * animal, then one base-36 character per slot (hat, glasses, neck,
 * background). "0" means nothing. Never reuse a code: they are saved.
 */
export type Slot = "hat" | "glasses" | "neck" | "bg";
export const SLOTS: Slot[] = ["hat", "glasses", "neck", "bg"];

export interface Item {
  code: string;
  name: string;
  /** Won from gift boxes during games. */
  rare?: boolean;
  /** Only offered during the winter holidays. */
  winter?: boolean;
}

export const ITEMS: Record<Slot, Item[]> = {
  hat: [
    { code: "1", name: "Kapelja e Babagjyshit", winter: true },
    { code: "2", name: "Brirë dreri", winter: true },
    { code: "3", name: "Kapelja e kukudhit", winter: true },
    { code: "4", name: "Kapuç leshi" },
    { code: "5", name: "Kapele sportive" },
    { code: "6", name: "Kapele feste" },
    { code: "7", name: "Cilindër" },
    { code: "b", name: "Kapelja e diplomimit" },
    { code: "c", name: "Kapele kauboji" },
    { code: "d", name: "Kurorë lulesh" },
    { code: "e", name: "Kufje" },
    { code: "f", name: "Kapele kuzhinieri" },
    { code: "h", name: "Plis" },
    { code: "i", name: "Kapele pirati" },
    { code: "j", name: "Helmetë vikingu" },
    { code: "l", name: "Shirit ninxhe" },
    { code: "8", name: "Kurora e artë", rare: true },
    { code: "9", name: "Kapelja e magjistarit", rare: true },
    { code: "a", name: "Aureola", rare: true },
    { code: "g", name: "Helmeta e astronautit", rare: true },
    { code: "k", name: "Kapele me helikë", rare: true },
    { code: "m", name: "Flokë flakë", rare: true },
  ],
  glasses: [
    { code: "5", name: "Syzet e Vitit të Ri", winter: true },
    { code: "6", name: "Syze skijimi", winter: true },
    { code: "1", name: "Syze dielli" },
    { code: "2", name: "Syze të rrumbullakëta" },
    { code: "3", name: "Syze zemra" },
    { code: "7", name: "Syze 3D" },
    { code: "8", name: "Monokël" },
    { code: "b", name: "Syri i piratit" },
    { code: "c", name: "Maskë zhytjeje" },
    { code: "4", name: "Syze yje", rare: true },
    { code: "9", name: "Syze piksel", rare: true },
    { code: "a", name: "Vizor robotik", rare: true },
    { code: "d", name: "Syze rrufe", rare: true },
  ],
  neck: [
    { code: "4", name: "Shall me vija", winter: true },
    { code: "5", name: "Zile festive", winter: true },
    { code: "1", name: "Shall i kuq" },
    { code: "2", name: "Papion" },
    { code: "6", name: "Kravatë" },
    { code: "c", name: "Shall kuq e zi" },
    { code: "9", name: "Varëse me lule" },
    { code: "a", name: "Aparat fotografik" },
    { code: "3", name: "Medalje ari", rare: true },
    { code: "7", name: "Pelerinë superheroi", rare: true },
    { code: "8", name: "Zinxhir ari", rare: true },
    { code: "b", name: "Krahë engjëlli", rare: true },
  ],
  bg: [
    { code: "9", name: "Natë dimri", winter: true },
    { code: "1", name: "Lime" },
    { code: "2", name: "Qiell" },
    { code: "3", name: "Trëndafil" },
    { code: "4", name: "Diell" },
    { code: "5", name: "Vjollcë" },
    { code: "6", name: "Mente" },
    { code: "a", name: "Oqean" },
    { code: "b", name: "Perëndim dielli" },
    { code: "c", name: "Kuq e zi" },
    { code: "7", name: "Ylber", rare: true },
    { code: "8", name: "Galaktikë", rare: true },
    { code: "d", name: "Konfeti", rare: true },
  ],
};

export const BACKGROUNDS: Record<string, string> = {
  "0": "#ffffff",
  "1": "#c6f36b",
  "2": "#8fd3ff",
  "3": "#ffa8cf",
  "4": "#ffd65c",
  "5": "#c5a3ff",
  "6": "#7fe5d2",
  "7": "conic-gradient(#ff6b6b,#ffd65c,#c6f36b,#6bd5ff,#c08bff,#ff6b6b)",
  "8": "radial-gradient(circle at 30% 30%,#ff8ae2 0,transparent 40%),radial-gradient(circle at 75% 70%,#48c6ff 0,transparent 45%),#2a1466",
  "9": "radial-gradient(circle at 20% 25%,#fff 0 4%,transparent 5%),radial-gradient(circle at 82% 30%,#fff 0 3%,transparent 4%),radial-gradient(circle at 10% 62%,#fff 0 3%,transparent 4%),linear-gradient(#1d4e89,#9fd8ff)",
  a: "radial-gradient(circle at 22% 70%,#ffffffa6 0 4%,transparent 5%),radial-gradient(circle at 76% 34%,#ffffffa6 0 5%,transparent 6%),radial-gradient(circle at 84% 66%,#ffffff80 0 3%,transparent 4%),linear-gradient(#6fe3f5,#1470c4)",
  b: "radial-gradient(circle at 50% 78%,#fff3a8 0 17%,transparent 18%),linear-gradient(#6a3fc4,#ff6f91 48%,#ffb65c 78%,#ff8a3d)",
  c: "repeating-conic-gradient(from 0deg at 50% 50%,#d8152f 0 20deg,#2b1016 20deg 40deg)",
  d: "radial-gradient(circle at 18% 22%,#ff5fa8 0 5%,transparent 6%),radial-gradient(circle at 78% 18%,#33c4ff 0 5%,transparent 6%),radial-gradient(circle at 88% 58%,#ffbf1f 0 5%,transparent 6%),radial-gradient(circle at 10% 60%,#58c93a 0 5%,transparent 6%),radial-gradient(circle at 26% 88%,#8a4dfb 0 5%,transparent 6%),radial-gradient(circle at 70% 88%,#ff6145 0 5%,transparent 6%),radial-gradient(circle at 48% 8%,#58c93a 0 4%,transparent 5%),#fff6df",
};

export interface Look {
  animal: string;
  hat: string;
  glasses: string;
  neck: string;
  bg: string;
}

export const plainLook = (animal: string): Look => ({ animal, hat: "0", glasses: "0", neck: "0", bg: "0" });

export function parseLook(avatar: string): Look {
  const [animal, codes = ""] = avatar.split("~");
  const at = (slot: Slot, i: number) => (ITEMS[slot].some((x) => x.code === codes[i]) ? codes[i] : "0");
  return { animal, hat: at("hat", 0), glasses: at("glasses", 1), neck: at("neck", 2), bg: at("bg", 3) };
}

export function encodeLook(look: Look): string {
  const codes = SLOTS.map((s) => look[s]).join("");
  return codes === "0000" ? look.animal : `${look.animal}~${codes}`;
}

/** An item's key in the list of won items, such as "hat:8". */
export const itemKey = (slot: Slot, code: string) => `${slot}:${code}`;

export function rareItems() {
  return SLOTS.flatMap((slot) => ITEMS[slot].filter((i) => i.rare).map((item) => ({ slot, item })));
}

/** Items a player may pick now: rare ones only once won. */
export function canWear(slot: Slot, code: string, won: readonly string[], festive: boolean) {
  if (code === "0") return true;
  const item = ITEMS[slot].find((i) => i.code === code);
  if (!item) return false;
  return item.rare ? won.includes(itemKey(slot, code)) : !item.winter || festive;
}

export function randomLook(won: readonly string[], festive: boolean, random = Math.random, animals: readonly string[] = AVATARS): Look {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const look = plainLook(pick(animals));
  for (const slot of SLOTS) {
    const options = ITEMS[slot].filter((i) => canWear(slot, i.code, won, festive));
    // In the holidays most outfits are festive ones.
    const festiveOnes = options.filter((i) => i.winter);
    const from = festive && slot !== "bg" && festiveOnes.length && random() < 0.6 ? festiveOnes : options;
    const chance = slot === "hat" ? 0.9 : slot === "bg" ? 1 : 0.5;
    if (random() < chance) look[slot] = pick(from).code;
  }
  return look;
}

/** A rare item the player has not won yet, or null when they have them all. */
export function drawGift(won: readonly string[], random = Math.random) {
  const left = rareItems().filter(({ slot, item }) => !won.includes(itemKey(slot, item.code)));
  return left.length ? left[Math.floor(random() * left.length)] : null;
}

/** Three right answers in a row earn a gift box, and every third one after. */
export const earnsGift = (correct: boolean, streak: number | null | undefined) => correct && !!streak && streak % 3 === 0;

// ---------------- Remembered on this device ----------------
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
const readList = (key: string) => {
  const list = read(key);
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
};

export const loadWon = () => readList("quizzo-won");
export function addWon(key: string) {
  const won = [...new Set([...loadWon(), key])];
  write("quizzo-won", won);
  return won;
}

/** The look used last time, without items that can't be worn now. */
export function loadLook(festive: boolean, animals: readonly string[] = AVATARS): Look | null {
  const saved = read("quizzo-look");
  if (typeof saved !== "string") return null;
  const look = parseLook(saved);
  if (!animals.includes(look.animal)) return null;
  const won = loadWon();
  for (const slot of SLOTS) if (!canWear(slot, look[slot], won, festive)) look[slot] = "0";
  return look;
}
export const saveLook = (look: Look) => write("quizzo-look", encodeLook(look));

const giftsKey = (gameId: string) => `quizzo-gifts:${gameId}`;
export const giftOpened = (gameId: string, index: number) => readList(giftsKey(gameId)).includes(String(index));
export const markGiftOpened = (gameId: string, index: number) => write(giftsKey(gameId), [...readList(giftsKey(gameId)), String(index)]);
