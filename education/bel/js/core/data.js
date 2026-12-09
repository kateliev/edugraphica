/*! edugraphica.org — BEL game · data loading and word-bank indexes · PolyForm Noncommercial 1.0.0 */
// data/*.json is written by tools/build.py. makeLex() is pure so that Node tests can use it.

export async function loadData(base = './data/') {
  const [curr, lex] = await Promise.all(['curriculum', 'lexicon'].map((n) =>
    fetch(`${base}${n}.json`).then((r) => { if (!r.ok) throw new Error(`${n}.json: ${r.status}`); return r.json(); })));
  return { curriculum: curr, lex: makeLex(lex) };
}

export function makeLex(raw) {
  const words = raw.words;
  const byWord = new Map(words.map((e) => [e.word, e]));
  const formOf = new Map();
  for (const e of words) {
    formOf.set(e.word, e.word);
    for (const part of ['noun', 'adjective']) {
      for (const v of Object.values(e[part] || {})) if (v && v.w && !formOf.has(v.w)) formOf.set(v.w, e.word);
    }
    for (const v of e.verb?.present || []) if (!formOf.has(v.w)) formOf.set(v.w, e.word);
  }
  const groupsOf = (key) => {
    const seen = new Set(), out = [];
    for (const e of words) {
      if (!e[key]?.length) continue;
      const g = [e.word, ...e[key]].filter((w, i, a) => a.indexOf(w) === i).sort();
      const id = g.join(',');
      if (!seen.has(id)) { seen.add(id); out.push({ words: g, root: e.root || null }); }
    }
    // keep the biggest group per member set (family lists can differ a little per entry)
    return out.filter((g) => !out.some((h) => h !== g && h.words.length > g.words.length && g.words.every((w) => h.words.includes(w))));
  };
  const common = words.filter((e) => e.pos === 'noun' && e.noun.kind === 'common');
  return {
    raw,
    draft: !!raw.meta?.draft,
    words,
    byWord,
    formOf,
    nouns: common,
    proper: words.filter((e) => e.pos === 'noun' && e.noun.kind === 'proper'),
    verbs: words.filter((e) => e.pos === 'verb'),
    adjectives: words.filter((e) => e.pos === 'adjective'),
    checks: words.flatMap((e) => (e.check_forms || []).map((c) => ({ entry: e, ...c }))),
    families: groupsOf('family'),
    synonyms: groupsOf('synonyms'),
    prefixed: words.filter((e) => e.prefix),
    sentences: raw.sentences.filter((s) => s.type !== 'meaning'),
    meanings: raw.sentences.filter((s) => s.type === 'meaning'),
    closed: raw.closed || {},
    situations: raw.situations || [],
  };
}

/** Article form for f/n nouns ("водата", "кучето"); m nouns use the short article from the bank. */
export function articled(e) {
  const g = e.noun.gender;
  if (g === 'f') return e.word + 'та';
  if (g === 'n') return e.word + 'то';
  return e.noun.article_short?.w || null;
}
