import { WORD_TOKEN } from './alignment.ts';

/**
 * Respellings for words the voice reads wrongly. Each replaces one spoken word with one word (a hyphen keeps
 * it one token), so word n of what is sent is word n of the script and timings map back one to one.
 * Found in playback review: "cosine" read as "co-zeen".
 */
const RESPELL: Array<[RegExp, string]> = [
  [/^cosine$/i, 'co-sign'],
  [/^cosines$/i, 'co-signs'],
];

/** A lone capital letter used as a symbol (U, G, C), not the article "A" or the pronoun "I". */
const LETTER_SYMBOL = /^[B-HJ-Z]$/;

/**
 * The text the voice should read for one beat. A standalone "A" in a beat that also uses capital letters as
 * symbols ("A pairs with U, and G pairs with C") is a symbol too and is spelled as it is said ("Ay"), because
 * the voice otherwise reads it as the article.
 */
export function speechText(text: string): string {
  const words = [...text.matchAll(WORD_TOKEN)].map(m => m[0]);
  const lettersAreSymbols = words.some(w => LETTER_SYMBOL.test(w));
  return text.replace(WORD_TOKEN, word => {
    for (const [pattern, said] of RESPELL) if (pattern.test(word)) return matchCase(word, said);
    if (word === 'A' && lettersAreSymbols) return 'Ay';
    return word;
  });
}

function matchCase(original: string, said: string): string {
  return /^\p{Lu}/u.test(original) ? said[0]!.toUpperCase() + said.slice(1) : said;
}
