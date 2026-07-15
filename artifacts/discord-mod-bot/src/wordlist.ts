// Profanity word list — English & German
// Each entry is lowercased; the filter matches whole words and common leet-speak variants.

export const BANNED_WORDS: string[] = [
  // ── English ──────────────────────────────────────────────────────────────
  "fuck", "fucker", "fucking", "fucked", "fucks", "fuckhead", "motherfucker",
  "motherfucking", "clusterfuck",
  "shit", "shits", "shitty", "bullshit", "horseshit", "dipshit", "shitheads",
  "asshole", "assholes", "ass", "asses",
  "bitch", "bitches", "bitchy", "son of a bitch",
  "bastard", "bastards",
  "cunt", "cunts",
  "dick", "dicks", "dickhead", "dickheads",
  "cock", "cocks", "cocksucker",
  "pussy", "pussies",
  "whore", "whores",
  "slut", "sluts",
  "nigger", "niggers", "nigga",
  "faggot", "faggots", "fag", "fags",
  "retard", "retards", "retarded",
  "idiot", "idiots",
  "moron", "morons",
  "stupid",
  "loser", "losers",
  "kike", "spic", "chink", "gook", "wetback", "cracker",
  "crap", "crappy",
  "piss", "pissed",
  "damn", "dammit", "damned",
  "hell",
  "wanker", "wankers", "wank",
  "twat", "twats",
  "bollocks",
  "prick", "pricks",
  "arse", "arsehole",
  "tosser",
  "git",
  "numpty",
  "dumbass", "dumb ass",
  "jackass",
  "scumbag",
  "douchebag", "douche",
  "jerk",
  "bimbo",
  "skank",
  "tramp",
  "pervert", "perv",
  "creep",
  "rape", "rapist",
  "kill yourself", "kys",

  // ── German ───────────────────────────────────────────────────────────────
  "scheiße", "scheisse", "scheiß", "scheis",
  "scheisskopf", "scheißkopf",
  "arschloch", "arschlöcher",
  "arsch", "ärsche",
  "wichser", "wichser",
  "wichsen",
  "fick", "ficken", "gefickt", "ficker",
  "hurensohn", "hurensöhne",
  "hure", "huren",
  "nutte", "nutten",
  "schlampe", "schlampen",
  "miststück", "miststücke",
  "mistkerl",
  "drecksau", "dreckssau",
  "dreckskerl",
  "dreckig",
  "vollidioten", "vollidiot",
  "idiot", "idioten",
  "trottel",
  "depp", "deppert", "deppen",
  "blödmann", "blödmänner",
  "blöde", "blöd",
  "dummkopf", "dummköpfe",
  "dumm",
  "versager",
  "loser",
  "penner",
  "bastard",
  "wichsgesicht",
  "pisser",
  "pisse",
  "fotze", "fotzen",
  "schwanz",
  "sau",
  "schwein", "schweine",
  "dreckschwein",
  "hurenbock",
  "neger",
  "kanake", "kanaken",
  "ausländer",        // can be used as slur in context — flag for safety
  "zigeuner",
  "spast", "spasti", "spastisch",
  "behinderter", "behinderte",
  "schwuchtel", "schwuchteln",
  "homo",
  "lesbe",
  "vergewaltiger", "vergewaltigung",
  "töte dich", "bring dich um",
  "nazi", "nazis",
  "heil hitler",
  "judensau",
  "affengesicht",
];

/**
 * Build a single regex that matches any banned word, including:
 *  - word boundaries
 *  - leet-speak substitutions (a=@/4, e=3, i=1/!, o=0, s=$, etc.)
 *  - optional spaces between letters (w o r d)
 */
function leetVariants(word: string): string {
  return word
    .split("")
    .map((ch) => {
      switch (ch.toLowerCase()) {
        case "a": return "[aA@4]";
        case "e": return "[eE3]";
        case "i": return "[iI1!|]";
        case "o": return "[oO0]";
        case "s": return "[sS$5]";
        case "u": return "[uUüÜ]";
        case "c": return "[cCkK]";
        case "k": return "[kKcC]";
        default:  return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }
    })
    .join("[\\s_\\-]*");  // allow spaces/hyphens between letters
}

export function buildFilter(): RegExp {
  const patterns = BANNED_WORDS.map((w) => `\\b${leetVariants(w)}\\b`);
  return new RegExp(patterns.join("|"), "gi");
}

export function censorText(text: string, filter: RegExp): string {
  // Reset lastIndex each call (global flag)
  filter.lastIndex = 0;
  return text.replace(filter, (match) => "*".repeat(match.length));
}
