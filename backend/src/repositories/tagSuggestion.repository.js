import pool from '../config/database.js';

/**
 * Insert a new tag suggestion.
 */
export const createSuggestion = async ({
  paperId,
  suggestedName,
  suggestedSlug,
  suggestedParentId = null,
  isNewTag = true,
  visibilityPreference = 'PRIVATE',
  confidence = 0.5,
  reasoning = null,
  duplicateCheckStatus = 'CLEAN',
  matchedTagId = null,
  similarityScore = null,
}, client = pool) => {
  const result = await client.query(
    `INSERT INTO paper_tag_suggestions (
       paper_id, suggested_name, suggested_slug, suggested_parent_id,
       is_new_tag, visibility_preference, confidence, reasoning,
       duplicate_check_status, matched_tag_id, similarity_score
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      paperId,
      suggestedName,
      suggestedSlug,
      suggestedParentId,
      isNewTag,
      visibilityPreference,
      confidence,
      reasoning,
      duplicateCheckStatus,
      matchedTagId,
      similarityScore,
    ]
  );
  return result.rows[0];
};

/**
 * Find a suggestion by its id.
 */
export const findSuggestionById = async (id, client = pool) => {
  const result = await client.query(
    `SELECT * FROM paper_tag_suggestions WHERE id = $1`,
    [id]
  );
  return result.rows[0] || null;
};

/**
 * List suggestions for a paper, optionally filtering by status.
 */
export const listSuggestions = async (paperId, status = null, client = pool) => {
  let query = `SELECT * FROM paper_tag_suggestions WHERE paper_id = $1`;
  const params = [paperId];
  if (status) {
    query += ` AND status = $2`;
    params.push(status);
  }
  query += ` ORDER BY confidence DESC NULLS LAST, created_at DESC`;
  const result = await client.query(query, params);
  return result.rows;
};

/**
 * Update a suggestion (e.g., accept/reject, add description).
 */
export const updateSuggestion = async (id, updates, client = pool) => {
  const fields = [];
  const params = [];
  let idx = 1;
  for (const [key, value] of Object.entries(updates)) {
    fields.push(`${key} = $${idx}`);
    params.push(value);
    idx++;
  }
  params.push(id);
  const query = `UPDATE paper_tag_suggestions SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${idx} RETURNING *`;
  const result = await client.query(query, params);
  return result.rows[0] || null;
};
