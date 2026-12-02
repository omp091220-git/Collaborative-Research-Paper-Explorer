import pool from '../config/database.js';
import {
  calculateJaroWinkler,
  calculateTokenSortRatio,
} from '../utils/stringSimilarity.js';

export const DUPLICATE_CLASSIFICATION = Object.freeze({
  CONFIRMED_DUPLICATE: 'CONFIRMED_DUPLICATE',
  PROBABLE_DUPLICATE: 'PROBABLE_DUPLICATE',
  POSSIBLE_DUPLICATE: 'POSSIBLE_DUPLICATE',
  NOT_DUPLICATE: 'NOT_DUPLICATE',
});

/**
 * Normalizes a DOI string or URL (e.g. https://doi.org/10.1000/XYZ.) -> 10.1000/xyz
 */
export const normalizeDoi = (rawDoi) => {
  if (typeof rawDoi !== 'string') return null;
  let cleaned = rawDoi.trim();
  if (!cleaned) return null;

  cleaned = cleaned
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim()
    .replace(/[.,;)\]]+$/, '')
    .toLowerCase();

  return cleaned || null;
};

/**
 * Normalizes an arXiv identifier or URL into { baseId, version, fullId }.
 * Examples:
 *   "https://arxiv.org/abs/2301.00001v2" -> { baseId: "2301.00001", version: "v2", fullId: "2301.00001v2" }
 *   "arXiv:2301.00001" -> { baseId: "2301.00001", version: null, fullId: "2301.00001" }
 */
export const normalizeArxivId = (rawArxiv) => {
  if (typeof rawArxiv !== 'string') return null;
  let cleaned = rawArxiv.trim();
  if (!cleaned) return null;

  cleaned = cleaned
    .replace(/^https?:\/\/arxiv\.org\/(abs|pdf)\//i, '')
    .replace(/^arxiv:\s*/i, '')
    .replace(/\.pdf$/i, '')
    .trim()
    .replace(/[.,;)\]]+$/, '')
    .toLowerCase();

  if (!cleaned) return null;

  const match = cleaned.match(/^([a-z0-9.\-/]+?)(v\d+)?$/i);
  if (!match) return { baseId: cleaned, version: null, fullId: cleaned };

  return {
    baseId: match[1],
    version: match[2] || null,
    fullId: cleaned,
  };
};

export const normalizeTitle = (title) => {
  if (typeof title !== 'string') return '';
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const extractAuthorLastNames = (authors) => {
  let list = [];
  if (Array.isArray(authors)) {
    list = authors.filter((a) => typeof a === 'string');
  } else if (typeof authors === 'string') {
    list = authors.split(/[,;]+/);
  }

  const lastNames = new Set();
  for (const raw of list) {
    const tokens = raw
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length > 0) {
      lastNames.add(tokens[tokens.length - 1]);
    }
  }
  return lastNames;
};

/**
 * Classifies a candidate publication against an existing stored record.
 * Never mutates or deletes either record.
 */
export const classifyPublicationPair = (candidate, existing) => {
  const evidence = {
    identifier_match: null,
    title_similarity: 0,
    author_match: false,
    year_match: null,
    reasons: [],
  };

  // 1. Reliable Identifier Matching: DOI
  const candDoi = normalizeDoi(candidate?.doi);
  const extDoi = normalizeDoi(existing?.doi);

  if (candDoi && extDoi) {
    if (candDoi === extDoi) {
      evidence.identifier_match = { type: 'DOI', value: candDoi };
      evidence.reasons.push(`Exact normalized DOI match (${candDoi})`);
      return {
        classification: DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE,
        confidence: 1.0,
        evidence,
      };
    } else {
      evidence.reasons.push('Conflicting DOI identifiers');
      return {
        classification: DUPLICATE_CLASSIFICATION.NOT_DUPLICATE,
        confidence: 0.0,
        evidence,
      };
    }
  }

  // 2. Reliable Identifier Matching: arXiv ID
  const candArxiv = normalizeArxivId(candidate?.arxiv_id || candidate?.arxivId);
  const extArxiv = normalizeArxivId(existing?.arxiv_id || existing?.arxivId || (existing?.source === 'arxiv' ? existing?.external_id : null));

  if (candArxiv && extArxiv) {
    if (candArxiv.fullId === extArxiv.fullId) {
      evidence.identifier_match = { type: 'ARXIV_ID', value: candArxiv.fullId };
      evidence.reasons.push(`Exact normalized arXiv ID match (${candArxiv.fullId})`);
      return {
        classification: DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE,
        confidence: 0.99,
        evidence,
      };
    }
    if (candArxiv.baseId === extArxiv.baseId) {
      if (!candArxiv.version || !extArxiv.version) {
        evidence.identifier_match = { type: 'ARXIV_ID', value: candArxiv.baseId };
        evidence.reasons.push(`Matching arXiv base ID (${candArxiv.baseId})`);
        return {
          classification: DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE,
          confidence: 0.96,
          evidence,
        };
      }
      // Different explicit versions (e.g. v1 vs v2) -> Probable duplicate, preserve version distinction
      evidence.identifier_match = { type: 'ARXIV_BASE_VERSION_DIFF', value: `${candArxiv.fullId} vs ${extArxiv.fullId}` };
      evidence.reasons.push(`Same arXiv paper with different versions (${candArxiv.fullId} vs ${extArxiv.fullId})`);
      return {
        classification: DUPLICATE_CLASSIFICATION.PROBABLE_DUPLICATE,
        confidence: 0.88,
        evidence,
      };
    } else {
      evidence.reasons.push('Conflicting arXiv identifiers');
      return {
        classification: DUPLICATE_CLASSIFICATION.NOT_DUPLICATE,
        confidence: 0.0,
        evidence,
      };
    }
  }

  // 3. Bibliographic Metadata Matching (Title + Authors + Year)
  const normTitle1 = normalizeTitle(candidate?.title);
  const normTitle2 = normalizeTitle(existing?.title);
  if (!normTitle1 || !normTitle2) {
    return {
      classification: DUPLICATE_CLASSIFICATION.NOT_DUPLICATE,
      confidence: 0.0,
      evidence,
    };
  }

  const tokenSim = calculateTokenSortRatio(normTitle1, normTitle2);
  const jwSim = calculateJaroWinkler(normTitle1, normTitle2);
  const titleSim = Number(Math.max(tokenSim, jwSim).toFixed(3));
  evidence.title_similarity = titleSim;

  if (titleSim < 0.78) {
    return {
      classification: DUPLICATE_CLASSIFICATION.NOT_DUPLICATE,
      confidence: 0.1,
      evidence,
    };
  }

  const candAuthors = extractAuthorLastNames(candidate?.authors);
  const extAuthors = extractAuthorLastNames(existing?.authors);
  let sharedAuthors = 0;
  for (const a of candAuthors) {
    if (extAuthors.has(a)) sharedAuthors++;
  }
  const hasBothAuthors = candAuthors.size > 0 && extAuthors.size > 0;
  const authorOverlap = hasBothAuthors && sharedAuthors > 0;
  evidence.author_match = authorOverlap;

  const candYear = candidate?.publication_year ? Number(candidate.publication_year) : null;
  const extYear = existing?.publication_year ? Number(existing.publication_year) : null;
  const hasBothYears = Boolean(candYear && extYear);
  const yearMatch = hasBothYears ? candYear === extYear : null;
  evidence.year_match = yearMatch;

  // Different authors when both have authors -> NOT a duplicate
  if (hasBothAuthors && !authorOverlap) {
    evidence.reasons.push('Similar title but different authors');
    return {
      classification: DUPLICATE_CLASSIFICATION.NOT_DUPLICATE,
      confidence: 0.2,
      evidence,
    };
  }

  // Conflicting publication years -> Possible/uncertain at most, never Confirmed/Probable
  if (yearMatch === false) {
    evidence.reasons.push(`Similar title (${Math.round(titleSim * 100)}%) but conflicting publication years (${candYear} vs ${extYear})`);
    return {
      classification: DUPLICATE_CLASSIFICATION.POSSIBLE_DUPLICATE,
      confidence: 0.45,
      evidence,
    };
  }

  // Strong title + supporting author + compatible year -> Probable Duplicate
  if (titleSim >= 0.88 && authorOverlap && (yearMatch === true || !hasBothYears)) {
    evidence.reasons.push(`High title similarity (${Math.round(titleSim * 100)}%) with matching author${yearMatch ? ' and year' : ''}`);
    return {
      classification: DUPLICATE_CLASSIFICATION.PROBABLE_DUPLICATE,
      confidence: Number((0.75 + titleSim * 0.15).toFixed(3)),
      evidence,
    };
  }

  // Similar title with incomplete author/year metadata -> Possible Duplicate
  evidence.reasons.push(`Similar title (${Math.round(titleSim * 100)}%) with incomplete bibliographic metadata`);
  return {
    classification: DUPLICATE_CLASSIFICATION.POSSIBLE_DUPLICATE,
    confidence: Number((0.4 + titleSim * 0.2).toFixed(3)),
    evidence,
  };
};

const defaultRepo = {
  async findAccessiblePlatformPapers(userId) {
    const res = await pool.query(
      `SELECT id, title, authors, doi, arxiv_id, publication_year, visibility, uploader_id, 'platform' AS source
       FROM papers
       WHERE visibility = 'PUBLIC' OR uploader_id = $1
       ORDER BY uploaded_at DESC
       LIMIT 500`,
      [userId || null]
    );
    return res.rows;
  },

  async findUserExternalPublications(userId) {
    if (!userId) return [];
    try {
      const res = await pool.query(
        `SELECT id, title, authors, doi, external_id, source, publication_year
         FROM external_publications
         WHERE user_id = $1
         ORDER BY discovered_at DESC
         LIMIT 500`,
        [userId]
      );
      return res.rows;
    } catch {
      return [];
    }
  },
};

let activeRepo = { ...defaultRepo };

export const _setDedupRepoForTesting = (overrides) => {
  activeRepo = { ...defaultRepo, ...overrides };
};

export const _resetDedupRepoForTesting = () => {
  activeRepo = { ...defaultRepo };
};

/**
 * Checks a candidate publication against accessible platform papers and
 * the user's external publications without modifying or deleting any records.
 */
export const checkPublicationDuplicates = async ({
  doi = null,
  arxiv_id = null,
  arxivId = null,
  title = '',
  authors = [],
  publication_year = null,
  publicationYear = null,
  userId = null,
}) => {
  const candidate = {
    doi,
    arxiv_id: arxiv_id || arxivId || null,
    title,
    authors,
    publication_year: publication_year || publicationYear || null,
  };

  const [platformPapers, externalPubs] = await Promise.all([
    activeRepo.findAccessiblePlatformPapers(userId),
    activeRepo.findUserExternalPublications(userId),
  ]);

  const allExisting = [...platformPapers, ...externalPubs];
  const matches = [];

  for (const existing of allExisting) {
    const result = classifyPublicationPair(candidate, existing);
    if (result.classification !== DUPLICATE_CLASSIFICATION.NOT_DUPLICATE) {
      matches.push({
        existing_id: existing.id,
        source: existing.source || 'platform',
        title: existing.title,
        authors: existing.authors,
        publication_year: existing.publication_year || null,
        doi: existing.doi || null,
        arxiv_id: existing.arxiv_id || (existing.source === 'arxiv' ? existing.external_id : null),
        classification: result.classification,
        confidence: result.confidence,
        evidence: result.evidence,
      });
    }
  }

  matches.sort((a, b) => b.confidence - a.confidence);

  const hasConfirmed = matches.some(
    (m) => m.classification === DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE
  );
  const hasProbable = matches.some(
    (m) => m.classification === DUPLICATE_CLASSIFICATION.PROBABLE_DUPLICATE
  );

  let overallClassification = DUPLICATE_CLASSIFICATION.NOT_DUPLICATE;
  if (hasConfirmed) overallClassification = DUPLICATE_CLASSIFICATION.CONFIRMED_DUPLICATE;
  else if (hasProbable) overallClassification = DUPLICATE_CLASSIFICATION.PROBABLE_DUPLICATE;
  else if (matches.length > 0) overallClassification = DUPLICATE_CLASSIFICATION.POSSIBLE_DUPLICATE;

  return {
    classification: overallClassification,
    has_confirmed_duplicate: hasConfirmed,
    has_probable_duplicate: hasProbable,
    matches,
  };
};
