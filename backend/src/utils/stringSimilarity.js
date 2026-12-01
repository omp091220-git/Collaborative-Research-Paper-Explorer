
/**
 * String similarity and lexical distance algorithms
 * for Tag Intelligence (FR-12 Fast-Path).
 */

/**
 * Calculates Levenshtein edit distance between two strings.
 */
export const calculateLevenshtein = (a, b) => {
  const m = a.length;
  const n = b.length;

  if (m === 0) return n;
  if (n === 0) return m;

  const d = Array.from(
    { length: m + 1 },
    () => new Int32Array(n + 1)
  );

  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost
      );
    }
  }

  return d[m][n];
};

/**
 * Calculates Jaro-Winkler similarity (0 to 1).
 */
export const calculateJaroWinkler = (s1, s2) => {
  if (s1 === s2) return 1.0;

  const len1 = s1.length;
  const len2 = s2.length;

  if (!len1 || !len2) return 0.0;

  const matchDistance = Math.max(
    0,
    Math.floor(Math.max(len1, len2) / 2) - 1
  );

  const s1Matches = new Array(len1).fill(false);
  const s2Matches = new Array(len2).fill(false);

  let matches = 0;

  for (let i = 0; i < len1; i++) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, len2);

    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;

      s1Matches[i] = true;
      s2Matches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0.0;

  let k = 0;
  let transpositions = 0;

  for (let i = 0; i < len1; i++) {
    if (!s1Matches[i]) continue;

    while (k < len2 && !s2Matches[k]) k++;

    if (k < len2 && s1[i] !== s2[k]) {
      transpositions++;
    }

    k++;
  }

  const jaro = (
    matches / len1 +
    matches / len2 +
    (matches - transpositions / 2) / matches
  ) / 3;

  let prefix = 0;

  for (let i = 0; i < Math.min(4, len1, len2); i++) {
    if (s1[i] === s2[i]) prefix++;
    else break;
  }

  return jaro + prefix * 0.1 * (1 - jaro);
};

/**
 * Normalizes text for comparison.
 */
const normalize = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ');

/**
 * Token sort ratio.
 */
export const calculateTokenSortRatio = (s1, s2) => {
  const norm1 = normalize(s1).split(' ').filter(Boolean).sort().join(' ');
  const norm2 = normalize(s2).split(' ').filter(Boolean).sort().join(' ');

  return calculateJaroWinkler(norm1, norm2);
};

/**
 * Common scientific domain abbreviations and synonyms.
 *
 * IMPORTANT:
 * Use a plain object with arrays so existing FR-22 code
 * can safely iterate using DOMAIN_SYNONYMS[token].
 */
export const DOMAIN_SYNONYMS = {
  nlp: ['natural language processing'],
  ml: ['machine learning'],
  ai: ['artificial intelligence'],
  cv: ['computer vision'],
  dl: ['deep learning'],
  rl: ['reinforcement learning'],
  llm: ['large language model', 'large language models'],
  llms: ['large language model', 'large language models'],
  pv: ['photovoltaics', 'solar photovoltaics'],
  'solar pv': ['solar photovoltaics', 'photovoltaics'],
  ann: ['artificial neural network', 'artificial neural networks'],
  cnn: ['convolutional neural network', 'convolutional neural networks'],
  rnn: ['recurrent neural network', 'recurrent neural networks'],
  iot: ['internet of things'],
  hci: ['human computer interaction'],
  crypto: ['cryptography'],
  db: ['database', 'databases']
};

/**
 * Computes deterministic lexical similarity between
 * a proposed tag and an existing candidate.
 */
export const computeLexicalScore = (
  proposedName,
  candidateName,
  proposedSlug,
  candidateSlug
) => {
  const pNorm = normalize(proposedName);
  const cNorm = normalize(candidateName);

  const pSlug = normalize(proposedSlug).replace(/\s/g, '_');
  const cSlug = normalize(candidateSlug).replace(/\s/g, '_');

  // 1. Exact match
  if (pNorm === cNorm || (pSlug && pSlug === cSlug)) {
    return { score: 1.0, type: 'EXACT_MATCH' };
  }

  // 2. Domain synonym lookup
  const pSynonyms = [
    ...(DOMAIN_SYNONYMS[pNorm] || []),
    ...(DOMAIN_SYNONYMS[pSlug.replace(/_/g, ' ')] || [])
  ].map(normalize);

  const cSynonyms = [
    ...(DOMAIN_SYNONYMS[cNorm] || []),
    ...(DOMAIN_SYNONYMS[cSlug.replace(/_/g, ' ')] || [])
  ].map(normalize);

  if (
    pSynonyms.includes(cNorm) ||
    pSynonyms.includes(cSlug.replace(/_/g, ' ')) ||
    cSynonyms.includes(pNorm) ||
    cSynonyms.includes(pSlug.replace(/_/g, ' ')) ||
    pSynonyms.some((s) => cSynonyms.includes(s))
  ) {
    return { score: 0.96, type: 'DOMAIN_SYNONYM' };
  }

  // 3. Simple plural/singular stemming
  const stripSuffix = (s) => s.replace(/(ies|es|s|ing|ed)$/, '');

  if (stripSuffix(pNorm) === stripSuffix(cNorm)) {
    return { score: 0.94, type: 'STEM_EQUIVALENCE' };
  }

  // 4. Token-sort and Jaro-Winkler
  const jw = calculateJaroWinkler(pNorm, cNorm);
  const tokenSort = calculateTokenSortRatio(pNorm, cNorm);

  const maxLexical = Math.max(jw, tokenSort);

  // 5. Levenshtein similarity
  const lev = calculateLevenshtein(pNorm, cNorm);
  const maxLen = Math.max(pNorm.length, cNorm.length);

  const levScore = maxLen === 0 ? 1 : 1 - lev / maxLen;

  const combinedScore =
    maxLexical * 0.7 + levScore * 0.3;

  return {
    score: Math.min(1.0, combinedScore),
    type: 'LEXICAL_SIMILARITY'
  };
};