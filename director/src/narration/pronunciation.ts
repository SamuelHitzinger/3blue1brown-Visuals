import { WORD_TOKEN } from './alignment.ts';

/**
 * Respellings for words the voice reads wrongly. Each replaces one spoken word with one word (a hyphen keeps
 * it one token), so word n of what is sent is word n of the script and timings map back one to one.
 * Found in playback review: "cosine" read as "co-zeen"; "alanine" as "al-uh-nine", "guanine" as "gwa-nee-nuh",
 * "adenine" as "ad-nine" (each is said "-neen").
 */
const RESPELL: Array<[RegExp, string]> = [
  // The stem of a word: also "cosine’s", "cosine-squared".
  [/^cosine(?=$|s$|['’]s$|-)/i, 'co-sign'],
  [/^alanine(?=$|s$|['’]s$)/i, 'alla-neen'],
  [/^guanine(?=$|s$|['’]s$)/i, 'gwah-neen'],
  [/^adenine(?=$|s$|['’]s$)/i, 'adda-neen'],
];

/** A lone capital letter used as a symbol (U, G, C, P), not the article "A" or the pronoun "I". */
const LETTER = /^[B-HJ-Z]$/;
/** Letters of nucleic-acid bases: among them a lone "A" is the base adenine. */
const BASE_LETTER = /^[UGCT]$/;
/** Words that join two symbols: "A and B", "A to B". */
const JOIN = new Set(['and', 'or', 'to', 'through', 'versus', 'vs']);

/**
 * The text the voice should read for one beat. A standalone "A" that is a symbol is spelled as it is said ("Ay"),
 * because the voice otherwise reads it as the article. Mid-sentence the article is written "a", so a capital "A"
 * there is a symbol ("the base A", "from A to B"). Opening a sentence it is a symbol only when joined to another
 * letter ("A and B meet") or when the beat reads base pairs (base letters only, and two of them or a word like
 * "pairs": "A pairs with U, and G pairs with C"); "A line connects P to Q" and "A T cell" keep the article.
 */
export function speechText(text: string): string {
  const matches = [...text.matchAll(WORD_TOKEN)];
  const words = matches.map(m => m[0]);
  const letters = words.filter(w => LETTER.test(w));
  const bases = letters.length > 0 && letters.every(w => BASE_LETTER.test(w))
    && (new Set(letters).size >= 2 || /\b(pairs?|paired|pairing|bases?|codons?|nucleotides?|complementary)\b/i.test(text));
  let n = -1;
  return text.replace(WORD_TOKEN, word => {
    n++;
    for (const [pattern, said] of RESPELL) if (pattern.test(word)) return word.replace(pattern, stem => matchCase(stem, said));
    if (word !== 'A') return word;
    const opensSentence = n === 0 || /[.!?…:]["'”’)\]]*\s*["'“‘(\[]*$/.test(text.slice(0, matches[n]!.index));
    const after = words[n + 1], second = words[n + 2];
    const joined = after !== undefined && JOIN.has(after.toLowerCase()) && second !== undefined && LETTER.test(second);
    return !opensSentence || joined || bases ? 'Ay' : word;
  });
}

function matchCase(original: string, said: string): string {
  return /^\p{Lu}/u.test(original) ? said[0]!.toUpperCase() + said.slice(1) : said;
}
