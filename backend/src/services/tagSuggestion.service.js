import * as tagSuggestionRepo from '../repositories/tagSuggestion.repository.js';
import * as assignmentRepo from '../repositories/paperTagAssignment.repository.js';
import * as tagRepo from '../repositories/tag.repository.js';
import { suggestTagsForPaper, defaultRepo as aiTagRepo } from './aiTagSuggestion.service.js';
import { TagError } from './tag.service.js';

/**
 * Generate semantic taxonomy tag suggestions for a paper and persist them
 * in paper_tag_suggestions without duplicating pending/accepted/rejected entries.
 */
export const generateSuggestionsForPaper = async (paperId, paperTitle, createdBy, client = null) => {
  const dbClient = client || undefined;
  const paper = await aiTagRepo.findPaperById(paperId);
  if (!paper) {
    throw new TagError('Paper not found.', 404);
  }

  const effectivePaper = paperTitle && !paper.title ? { ...paper, title: paperTitle } : paper;

  const [matchResult, existingSuggestions, assignedTagIds] = await Promise.all([
    suggestTagsForPaper({
      paperId,
      paper: effectivePaper,
      userId: createdBy || null,
      useAi: true,
    }),
    tagSuggestionRepo.listSuggestions(paperId, null, dbClient),
    aiTagRepo.findAssignedTagIds(paperId),
  ]);

  const assignedSet = new Set(assignedTagIds);
  const existingTagIds = new Set(
    existingSuggestions
      .map((s) => s.matched_tag_id)
      .filter(Boolean)
  );
  const existingSlugs = new Set(
    existingSuggestions.map((s) => (s.suggested_slug || '').toLowerCase()).filter(Boolean)
  );

  const created = [];
  for (const match of matchResult.suggestions || []) {
    if (assignedSet.has(match.tag_id)) continue;
    if (existingTagIds.has(match.tag_id)) continue;
    if (match.slug && existingSlugs.has(match.slug.toLowerCase())) continue;

    const reasoning =
      match.reason ||
      `Matched existing taxonomy "${match.hierarchy_path}" (${Math.round(match.relevance_score * 100)}% semantic match)`;

    const suggestion = await tagSuggestionRepo.createSuggestion({
      paperId,
      suggestedName: match.name,
      suggestedSlug: match.slug,
      suggestedParentId: match.parent_id || null,
      isNewTag: false,
      visibilityPreference: 'GLOBAL',
      confidence: match.relevance_score,
      reasoning,
      duplicateCheckStatus: 'CLEAN',
      matchedTagId: match.tag_id,
      similarityScore: match.relevance_score,
    }, dbClient);

    existingTagIds.add(match.tag_id);
    if (match.slug) existingSlugs.add(match.slug.toLowerCase());
    created.push(suggestion);
  }

  return created;
};

/**
 * Accept a suggestion – assigns the matched existing taxonomy tag to the paper
 * (or creates a new tag when is_new_tag is true and assigns it).
 */
export const acceptSuggestion = async (suggestionId, reviewerId, visibility = 'PRIVATE', client = null) => {
  const dbClient = client || undefined;
  const suggestion = await tagSuggestionRepo.findSuggestionById(suggestionId, dbClient);
  if (!suggestion) {
    throw new TagError('Suggestion not found.', 404);
  }
  if (suggestion.status !== 'PENDING') {
    throw new TagError('Suggestion is not pending.', 400);
  }

  let targetTag = null;

  if (suggestion.matched_tag_id) {
    const existing = await tagRepo.findTagById(suggestion.matched_tag_id);
    if (!existing) {
      throw new TagError('Matched taxonomy tag no longer exists.', 404);
    }
    targetTag = existing;
  } else {
    const { createTag } = await import('./tag.service.js');
    targetTag = await createTag({
      name: suggestion.suggested_name,
      slug: suggestion.suggested_slug,
      parentId: suggestion.suggested_parent_id,
      description: suggestion.reasoning,
      createdBy: visibility === 'PRIVATE' ? reviewerId : null,
      isPrivate: visibility === 'PRIVATE',
    });
  }

  // Assign the tag to the paper (idempotent: ignore if already assigned)
  const existingAssignment = await assignmentRepo.findDuplicateAssignment({
    paperId: suggestion.paper_id,
    tagId: targetTag.id,
    annotationId: null,
  });
  if (!existingAssignment) {
    await assignmentRepo.createAssignment({
      paperId: suggestion.paper_id,
      annotationId: null,
      tagId: targetTag.id,
      assignedBy: reviewerId,
    });
  }

  // Mark suggestion as accepted
  await tagSuggestionRepo.updateSuggestion(suggestionId, {
    status: 'ACCEPTED',
    reviewed_by: reviewerId,
    reviewed_at: new Date().toISOString(),
  }, dbClient);

  return targetTag;
};

/**
 * Reject a suggestion.
 */
export const rejectSuggestion = async (suggestionId, reviewerId, _reason = null, client = null) => {
  const dbClient = client || undefined;
  const suggestion = await tagSuggestionRepo.findSuggestionById(suggestionId, dbClient);
  if (!suggestion) {
    throw new TagError('Suggestion not found.', 404);
  }
  await tagSuggestionRepo.updateSuggestion(suggestionId, {
    status: 'REJECTED',
    reviewed_by: reviewerId,
    reviewed_at: new Date().toISOString(),
  }, dbClient);
  return true;
};
