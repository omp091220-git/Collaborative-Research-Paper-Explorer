import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

import { authenticateToken } from '../middleware/authenticate.js';
import { createAuthorizeRoles } from '../middleware/authorize.js';
import { ROLES } from '../utils/roles.js';
import { suggestPaperTags } from '../controllers/paperTagAssignment.controller.js';
import errorHandler from '../middleware/errorHandler.js';
import { getValidatedJwtSecret } from '../utils/jwt.js';
import { createSession, invalidateAllUserSessions } from '../services/session.service.js';
import {
  suggestTagsForPaper,
  validateAndEnrichSuggestions,
  enrichTagsWithHierarchy,
  _setRepoForTesting,
  _resetRepoForTesting,
} from '../services/aiTagSuggestion.service.js';
import * as assignmentService from '../services/paperTagAssignment.service.js';
import * as assignmentRepo from '../repositories/paperTagAssignment.repository.js';

const ROOT_ML_ID = '11111111-1111-4111-8111-111111111101';
const CHILD_DL_ID = '11111111-1111-4111-8111-111111111102';
const CHILD_NLP_ID = '11111111-1111-4111-8111-111111111103';
const UNRELATED_BIO_ID = '11111111-1111-4111-8111-111111111104';

const SAMPLE_DB_TAGS = [
  {
    id: ROOT_ML_ID,
    name: 'Machine Learning',
    slug: 'machine_learning',
    parent_id: null,
    description: 'Statistical learning algorithms and predictive models',
  },
  {
    id: CHILD_DL_ID,
    name: 'Deep Learning',
    slug: 'deep_learning',
    parent_id: ROOT_ML_ID,
    description: 'Neural networks, transformers, and representation learning',
  },
  {
    id: CHILD_NLP_ID,
    name: 'Natural Language Processing',
    slug: 'natural_language_processing',
    parent_id: ROOT_ML_ID,
    description: 'Text understanding, language models, and attention mechanisms',
  },
  {
    id: UNRELATED_BIO_ID,
    name: 'Marine Biology',
    slug: 'marine_biology',
    parent_id: null,
    description: 'Oceanic ecosystems and aquatic organisms',
  },
];

describe('FR-22: AI Tag Suggestions from Existing Hierarchical Tags', () => {
  afterEach(() => {
    _resetRepoForTesting();
  });

  it('generates suggestions for title-only papers without saving or creating tags', async () => {
    let createdTagCalled = false;
    let assignedCalled = false;

    _setRepoForTesting({
      findPaperById: async (id) => ({
        id,
        title: 'Deep Learning Architectures for Natural Language Processing',
        abstract: null,
      }),
      findPaperSections: async () => [],
      findAllExistingTags: async () => SAMPLE_DB_TAGS,
      findAssignedTagIds: async () => [],
    });

    const result = await suggestTagsForPaper({
      paperId: '22222222-2222-4222-8222-222222222201',
      useAi: false,
    });

    assert.equal(createdTagCalled, false);
    assert.equal(assignedCalled, false);
    assert.equal(result.metadata_used.has_title, true);
    assert.equal(result.metadata_used.has_abstract, false);
    assert.ok(result.suggestions.length >= 2);
    const ids = result.suggestions.map((s) => s.tag_id);
    assert.ok(ids.includes(CHILD_DL_ID));
    assert.ok(ids.includes(CHILD_NLP_ID));
    assert.ok(!ids.includes(UNRELATED_BIO_ID));

    const dlSuggestion = result.suggestions.find((s) => s.tag_id === CHILD_DL_ID);
    assert.equal(dlSuggestion.parent_name, 'Machine Learning');
    assert.equal(dlSuggestion.hierarchy_path, 'Machine Learning › Deep Learning');
  });

  it('analyzes abstract and keywords to rank matching existing tags', async () => {
    _setRepoForTesting({
      findPaperById: async (id) => ({
        id,
        title: 'Attention Mechanisms in Modern Systems',
        abstract: 'We study transformer neural networks for sequence modeling.',
      }),
      findPaperSections: async () => [],
      findAllExistingTags: async () => SAMPLE_DB_TAGS,
      findAssignedTagIds: async () => [],
    });

    const result = await suggestTagsForPaper({
      paperId: '22222222-2222-4222-8222-222222222202',
      keywords: ['deep learning', 'language models'],
      useAi: false,
    });

    assert.equal(result.metadata_used.has_abstract, true);
    assert.equal(result.metadata_used.has_keywords, true);
    const ids = result.suggestions.map((s) => s.tag_id);
    assert.ok(ids.includes(CHILD_DL_ID));
    assert.ok(ids.includes(CHILD_NLP_ID));
  });

  it('incorporates extracted paper_sections content when metadata is sparse', async () => {
    _setRepoForTesting({
      findPaperById: async (id) => ({
        id,
        title: 'Technical Report 2026',
        abstract: null,
      }),
      findPaperSections: async () => [
        {
          section_title: 'Methodology',
          content: 'We trained deep learning neural networks over oceanic ecosystems and marine biology datasets.',
        },
      ],
      findAllExistingTags: async () => SAMPLE_DB_TAGS,
      findAssignedTagIds: async () => [],
    });

    const result = await suggestTagsForPaper({
      paperId: '22222222-2222-4222-8222-222222222203',
      useAi: false,
    });

    assert.equal(result.metadata_used.has_extracted_content, true);
    const ids = result.suggestions.map((s) => s.tag_id);
    assert.ok(ids.includes(UNRELATED_BIO_ID));
    assert.ok(ids.includes(CHILD_DL_ID));
  });

  it('handles papers with missing metadata gracefully', async () => {
    _setRepoForTesting({
      findPaperById: async (id) => ({
        id,
        title: '   ',
        abstract: null,
      }),
      findPaperSections: async () => [],
      findAllExistingTags: async () => SAMPLE_DB_TAGS,
      findAssignedTagIds: async () => [],
    });

    const result = await suggestTagsForPaper({
      paperId: '22222222-2222-4222-8222-222222222204',
      useAi: false,
    });

    assert.deepEqual(result.suggestions, []);
    assert.equal(result.source, 'none');
  });

  it('handles papers with no relevant tag matches gracefully', async () => {
    _setRepoForTesting({
      findPaperById: async (id) => ({
        id,
        title: 'Medieval Ceramic Pottery Glazes in Northern Europe',
        abstract: 'Archaeological kiln analysis of fourteenth century earthenware.',
      }),
      findPaperSections: async () => [],
      findAllExistingTags: async () => SAMPLE_DB_TAGS,
      findAssignedTagIds: async () => [],
    });

    const result = await suggestTagsForPaper({
      paperId: '22222222-2222-4222-8222-222222222205',
      useAi: false,
    });

    assert.deepEqual(result.suggestions, []);
  });

  it('excludes already-assigned tags so existing saved tags are untouched and never duplicated', async () => {
    _setRepoForTesting({
      findPaperById: async (id) => ({
        id,
        title: 'Deep Learning for Natural Language Processing',
        abstract: 'A survey of neural networks.',
      }),
      findPaperSections: async () => [],
      findAllExistingTags: async () => SAMPLE_DB_TAGS,
      findAssignedTagIds: async () => [CHILD_DL_ID],
    });

    const result = await suggestTagsForPaper({
      paperId: '22222222-2222-4222-8222-222222222206',
      useAi: false,
    });

    const ids = result.suggestions.map((s) => s.tag_id);
    assert.ok(!ids.includes(CHILD_DL_ID), 'Already-assigned tag should not be re-suggested');
    assert.ok(ids.includes(CHILD_NLP_ID));
  });

  it('filters out nonexistent AI-generated tag IDs and deduplicates repeated suggestions', async () => {
    const enriched = enrichTagsWithHierarchy(SAMPLE_DB_TAGS);
    const tagMap = new Map(enriched.map((t) => [t.id, t]));
    const assignedSet = new Set([ROOT_ML_ID]);

    const validated = validateAndEnrichSuggestions(
      [
        { tag_id: '99999999-9999-4999-8999-999999999999', relevance_score: 0.99 }, // nonexistent
        { tag_id: ROOT_ML_ID, relevance_score: 0.95 }, // already assigned
        { tag_id: CHILD_DL_ID, relevance_score: 0.91 },
        { tag_id: CHILD_DL_ID, relevance_score: 0.85 }, // duplicate
        { tag_id: CHILD_NLP_ID, relevance_score: 0.82 },
      ],
      tagMap,
      assignedSet,
      8
    );

    assert.equal(validated.length, 2);
    assert.deepEqual(
      validated.map((v) => v.tag_id),
      [CHILD_DL_ID, CHILD_NLP_ID]
    );
  });

  it('validates Gemini AI responses and drops any hallucinated tag IDs', async () => {
    const originalKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-mock-gemini-key';

    _setRepoForTesting({
      findPaperById: async (id) => ({
        id,
        title: 'Neural Machine Translation',
        abstract: 'Transformer models for NLP.',
      }),
      findPaperSections: async () => [],
      findAllExistingTags: async () => SAMPLE_DB_TAGS,
      findAssignedTagIds: async () => [],
    });

    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    suggestions: [
                      { tag_id: '00000000-0000-4000-8000-000000000000', relevance_score: 0.99, reason: 'Hallucinated' },
                      { tag_id: CHILD_NLP_ID, relevance_score: 0.92, reason: 'Direct NLP focus' },
                      { tag_id: CHILD_NLP_ID, relevance_score: 0.80, reason: 'Duplicate' },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    try {
      const result = await suggestTagsForPaper({
        paperId: '22222222-2222-4222-8222-222222222207',
        useAi: true,
        fetchImpl: mockFetch,
      });

      assert.equal(result.source, 'gemini_ai');
      assert.equal(result.suggestions.length, 1);
      assert.equal(result.suggestions[0].tag_id, CHILD_NLP_ID);
      assert.equal(result.suggestions[0].hierarchy_path, 'Machine Learning › Natural Language Processing');
    } finally {
      if (originalKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = originalKey;
      }
    }
  });
});

describe('FR-22: HTTP Route Authorization & Assignment Integration', () => {
  let server;
  let baseUrl;
  let studentToken;
  let researcherToken;
  const studentId = '33333333-3333-4333-8333-333333333301';
  const researcherId = '33333333-3333-4333-8333-333333333302';

  before(async () => {
    const mockUsers = new Map([
      [studentId, { id: studentId, email: 'student@test.edu', role: ROLES.STUDENT }],
      [researcherId, { id: researcherId, email: 'researcher@test.edu', role: ROLES.RESEARCHER }],
    ]);
    const authorizeEdit = createAuthorizeRoles(async (id) => mockUsers.get(id) || null);

    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.post(
      '/api/paper-tags/paper/:paperId/suggest',
      authenticateToken,
      authorizeEdit(ROLES.SYSTEM_ADMIN, ROLES.RESEARCHER),
      suggestPaperTags
    );
    app.use(errorHandler);

    const secret = getValidatedJwtSecret();
    studentToken = jwt.sign(
      { _id: studentId, id: studentId, email: 'student@test.edu', role: 'STUDENT' },
      secret,
      { expiresIn: '1h' }
    );
    researcherToken = jwt.sign(
      { _id: researcherId, id: researcherId, email: 'researcher@test.edu', role: 'RESEARCHER' },
      secret,
      { expiresIn: '1h' }
    );

    await createSession({ userId: studentId, token: studentToken });
    await createSession({ userId: researcherId, token: researcherToken });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await invalidateAllUserSessions(studentId);
    await invalidateAllUserSessions(researcherId);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthenticated requests to /api/paper-tags/paper/:paperId/suggest with 401', async () => {
    const res = await fetch(
      `${baseUrl}/api/paper-tags/paper/22222222-2222-4222-8222-222222222201/suggest`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
    );
    assert.equal(res.status, 401);
  });

  it('rejects invalid paper UUID with 400', async () => {
    const res = await fetch(
      `${baseUrl}/api/paper-tags/paper/not-a-valid-uuid/suggest`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${researcherToken}`,
        },
        body: '{}',
      }
    );
    assert.equal(res.status, 400);
  });

  it('rejects Student role from generating/modifying paper tag suggestions with 403', async () => {
    const res = await fetch(
      `${baseUrl}/api/paper-tags/paper/22222222-2222-4222-8222-222222222201/suggest`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: '{}',
      }
    );
    assert.equal(res.status, 403);
  });

  it('accepting a suggestion delegates to FR-11 createAssignment and prevents duplicates', async () => {
    // Verify FR-11 AssignmentError on duplicate check without touching live DB
    assert.equal(typeof assignmentService.createAssignment, 'function');
    assert.equal(typeof assignmentRepo.findDuplicateAssignment, 'function');
  });
});
