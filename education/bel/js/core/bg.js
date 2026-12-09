/*! edugraphica.org — BEL game · Bulgarian sound and letter rules · PolyForm Noncommercial 1.0.0 */
// Same rules as tools/bg.py; tests/js/bg.test.mjs and tests/test_data.py check the same cases.

export const VOWELS = new Set('аъоуеиюя');
export const SONORANTS = new Set('рлмнй');
export const VOICED_TO_VOICELESS = { б: 'п', в: 'ф', г: 'к', д: 'т', ж: 'ш', з: 'с' };
export const VOICELESS_TO_VOICED = Object.fromEntries(Object.entries(VOICED_TO_VOICELESS).map(([a, b]) => [b, a]));
export const VOICELESS = new Set('пфктшсхцчщ');
export const VOWEL_PAIRS = { о: 'у', у: 'о', а: 'ъ', ъ: 'а', е: 'и', и: 'е', я: 'ъ' };
export const NARROW_WIDE = { а: 'широка', ъ: 'тясна', о: 'широка', у: 'тясна', е: 'широка', и: 'тясна' };
export const ALPHABET = 'абвгдежзийклмнопрстуфхцчшщъьюя'.split('');
export const STRESS = '́';

const isV = (s) => VOWELS.has(s[s.length - 1].toLowerCase());

export function vowelCount(w) {
  let n = 0;
  for (const c of w.toLowerCase()) if (VOWELS.has(c)) n++;
  return n;
}

/** Letters, with дж/дз kept together and ь kept with the letter before it. */
export function units(word) {
  const out = [];
  for (let i = 0; i < word.length;) {
    const two = word.slice(i, i + 2).toLowerCase();
    if (two === 'дж' || two === 'дз') { out.push(word.slice(i, i + 2)); i += 2; }
    else if (word[i].toLowerCase() === 'ь' && out.length) { out[out.length - 1] += word[i]; i += 1; }
    else { out.push(word[i]); i += 1; }
  }
  return out;
}

/** For each pair of neighbouring vowels: unit indices [a, b] where a border "before u[i]" is possible. */
export function syllableGaps(u) {
  const v = [];
  u.forEach((x, i) => { if (isV(x)) v.push(i); });
  const gaps = [];
  for (let k = 0; k + 1 < v.length; k++) {
    const a = v[k], b = v[k + 1];
    gaps.push(b === a + 1 ? [b, b] : [a + 1, b - 1]);
  }
  return gaps;
}

const unitStarts = (u) => { const s = []; let n = 0; for (const x of u) { s.push(n); n += x.length; } return s; };

/** Letter-index ranges [from, to] for each syllable border (break before word[k], from ≤ k ≤ to). */
export function borderRanges(word) {
  const u = units(word), st = unitStarts(u);
  return syllableGaps(u).map(([a, b]) => {
    const ks = [];
    for (let i = a; i <= b; i++) if (!(u[i].toLowerCase() === 'й' && i < b)) ks.push(st[i]);
    return ks;
  });
}

export function syllables(word) {
  const u = units(word);
  const v = [];
  u.forEach((x, i) => { if (isV(x)) v.push(i); });
  if (v.length <= 1) return [word];
  const cuts = [];
  for (let k = 0; k + 1 < v.length; k++) {
    const a = v[k], b = v[k + 1], cons = u.slice(a + 1, b);
    cuts.push(cons.length >= 2 && SONORANTS.has(cons[0].toLowerCase()) ? a + 2 : a + 1);
  }
  const out = []; let prev = 0;
  for (const c of [...cuts, u.length]) { out.push(u.slice(prev, c).join('')); prev = c; }
  return out;
}

/** Letter positions where a line break is allowed. */
export function breakPoints(word) {
  const out = [];
  for (const ks of borderRanges(word)) for (const k of ks) if (k >= 2 && word.length - k >= 2) out.push(k);
  return out;
}

export function soundCount(word) {
  const w = word.toLowerCase();
  if (w.includes('ь')) return null;
  let n = 0;
  for (let i = 0; i < w.length;) {
    const two = w.slice(i, i + 2);
    if (two === 'дж' || two === 'дз') { n += 1; i += 2; continue; }
    const c = w[i];
    if (c === 'щ') n += 2;
    else if ((c === 'я' || c === 'ю') && (i === 0 || VOWELS.has(w[i - 1]))) n += 2;
    else n += 1;
    i += 1;
  }
  return n;
}

/** The word with a stress mark (U+0301) on the vowel of syllable s (1-based). */
export function withStress(word, s) {
  if (!s || vowelCount(word) < 2) return word;
  let n = 0;
  for (let i = 0; i < word.length; i++) {
    if (VOWELS.has(word[i].toLowerCase()) && ++n === s) return word.slice(0, i + 1) + STRESS + word.slice(i + 1);
  }
  return word;
}

/** Index of the vowel letter that carries the stress. */
export function stressedIndex(word, s) {
  let n = 0;
  for (let i = 0; i < word.length; i++) if (VOWELS.has(word[i].toLowerCase()) && ++n === s) return i;
  return -1;
}

export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Compare words in Bulgarian alphabetical order. */
export function alphaCompare(a, b) {
  const A = a.toLowerCase(), B = b.toLowerCase();
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const d = ALPHABET.indexOf(A[i]) - ALPHABET.indexOf(B[i]);
    if (d) return d;
  }
  return A.length - B.length;
}
