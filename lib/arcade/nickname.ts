export const NICK_MIN = 2;
export const NICK_MAX = 16;
export const ANONYMOUS = "anonymous";

const BLOCKED = [
  "fuck",
  "fuk",
  "shit",
  "cunt",
  "bitch",
  "dick",
  "cock",
  "pussy",
  "nigg",
  "nigr",
  "fag",
  "slut",
  "whore",
  "rape",
  "nazi",
  "hitler",
  "porn",
  "asshole",
  "bastard",
  "twat",
  "wank",
  "retard",
  "kike",
  "chink",
  "penis",
  "vagina",
  "boob",
  "tits",
  "chutiya",
  "chutia",
  "madarchod",
  "behenchod",
  "bhenchod",
  "bhosd",
  "bsdk",
  "gandu",
  "randi",
  "lund",
  "lavda",
  "lauda",
  "harami",
  "kutta",
  "bolimag",
  "kutte",
];
const RESERVED = ["vishal", "admin", "grid", "official", "moderator", "anthropic", "claude", "system"];
const LEET: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  $: "s",
  "!": "i",
  "|": "i",
};

export const squeeze = (nick: string) =>
  nick
    .toLowerCase()
    .replace(/[0134578@$!|]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1+/g, "$1");

export type NickCheck = { ok: true; nick: string } | { ok: false; reason: string };

export function checkNickname(input: string): NickCheck {
  const nick = input.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (nick === "") return { ok: true, nick: ANONYMOUS };
  if (nick.length < NICK_MIN || nick.length > NICK_MAX)
    return { ok: false, reason: `Use ${NICK_MIN} to ${NICK_MAX} characters, or leave it empty.` };
  if (!/^[A-Za-z0-9 _.-]+$/.test(nick))
    return { ok: false, reason: "Letters, numbers, spaces, _ . and - only." };
  if (/@|\.(com|in|net|org|io|dev|app|co)\b|https?|www/i.test(nick) || /\d{5,}/.test(nick))
    return { ok: false, reason: "No emails, links or phone numbers, please." };
  const flat = squeeze(nick);
  const raw = nick.toLowerCase().replace(/[^a-z]/g, "");
  if (BLOCKED.some((w) => flat.includes(w.replace(/(.)\1+/g, "$1")) || raw.includes(w)))
    return { ok: false, reason: "Pick a friendlier nickname." };
  if (RESERVED.some((w) => flat.includes(w)))
    return { ok: false, reason: "That name is reserved. Pick another." };
  return { ok: true, nick };
}
