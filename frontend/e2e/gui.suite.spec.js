import { test, expect } from '@playwright/test';

const MOCK_USERS = {
  RESEARCHER: {
    id: 'user-researcher-1',
    full_name: 'Dr. Ada Lovelace',
    email: 'ada@scholarsphere.edu',
    role: 'RESEARCHER',
    affiliation: 'Analytical Engine Lab',
    research_interests: ['Machine Learning', 'Distributed Systems'],
  },
  STUDENT: {
    id: 'user-student-1',
    full_name: 'Alan Student',
    email: 'alan@scholarsphere.edu',
    role: 'STUDENT',
    affiliation: 'University CS Dept',
    research_interests: ['Artificial Intelligence'],
  },
  SYSTEM_ADMIN: {
    id: 'user-admin-1',
    full_name: 'Grace Admin',
    email: 'grace@scholarsphere.edu',
    role: 'SYSTEM_ADMIN',
    affiliation: 'Platform Operations',
    research_interests: ['Systems'],
  },
};

const MOCK_PAPERS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Attention Is All You Need in Collaborative Science',
    authors: ['Ashish Vaswani', 'Noam Shazeer'],
    abstract:
      'We propose a novel transformer architecture for collaborative scientific literature synthesis and citation graph analysis.',
    arxiv_id: '1706.03762',
    visibility: 'PUBLIC',
    uploader_id: 'user-researcher-1',
    owner_name: 'Dr. Ada Lovelace',
    owner_email: 'ada@scholarsphere.edu',
    collaborator_count: 3,
    tag_count: 2,
    annotation_count: 1,
    uploaded_at: '2026-10-01T10:00:00.000Z',
    publication_date: '2026-09-15T00:00:00.000Z',
    is_owner: true,
    permissions: { canManage: true, canEdit: true, canAnnotate: true, canView: true },
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Graph Neural Networks for Citation Lineage',
    authors: ['Jure Leskovec'],
    abstract: 'Studying multi-hop citation influence across interdisciplinary research domains.',
    arxiv_id: '2401.00001',
    visibility: 'PRIVATE',
    uploader_id: 'user-researcher-1',
    owner_name: 'Dr. Ada Lovelace',
    collaborator_count: 1,
    tag_count: 1,
    annotation_count: 0,
    uploaded_at: '2026-10-12T10:00:00.000Z',
    is_owner: true,
    permissions: { canManage: true, canEdit: true, canAnnotate: true, canView: true },
  },
];

const MOCK_TAGS = [
  {
    id: 'tag-root-ai',
    name: 'Artificial Intelligence',
    slug: 'artificial-intelligence',
    canonicalPath: 'Artificial Intelligence',
    description: 'Core AI research domain',
    depth: 0,
    children: [
      {
        id: 'tag-nlp',
        name: 'Natural Language Processing',
        slug: 'natural-language-processing',
        canonicalPath: 'Artificial Intelligence / Natural Language Processing',
        description: 'Language models and text understanding',
        depth: 1,
        children: [],
      },
    ],
  },
];

const MOCK_POSTS = [
  {
    id: 'post-public-1',
    title: 'Multi-Perspective Paper Breakdown Notes',
    content: 'Structured findings from our weekly reading group on transformer interpretability.',
    author_name: 'Dr. Ada Lovelace',
    visibility: 'PUBLIC',
    access: 'OWNER',
    can_edit: true,
    can_manage: true,
    tags: ['machine-learning', 'interpretability'],
    like_count: 4,
    comment_count: 1,
    share_count: 0,
    created_at: '2026-11-01T12:00:00.000Z',
  },
];

async function setupApiMocks(page, role = null) {
  const user = role ? MOCK_USERS[role] : null;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();

    const json = (data, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });

    if (path === '/api/auth/me') {
      if (!user) return json({ error: 'Unauthorized' }, 401);
      return json({ user });
    }
    if (path === '/api/auth/sso/config') {
      return json({ enabled: false });
    }
    if (path === '/api/auth/logout') {
      return json({ ok: true });
    }
    if (path === '/api/auth/profile' && method === 'PUT') {
      return json({ user: { ...user, full_name: 'Dr. Ada Updated' } });
    }

    if (path === '/api/notifications') {
      return json({ notifications: [], unreadCount: 0 });
    }

    if (path === '/api/papers/my') {
      return json({
        papers: MOCK_PAPERS,
        total: MOCK_PAPERS.length,
        page: 1,
        totalPages: 1,
        stats: {
          total_papers: 2,
          public_papers: 1,
          private_papers: 1,
          total_collaborators: 4,
          pending_requests: 1,
        },
      });
    }
    if (path === '/api/papers') {
      return json({ papers: MOCK_PAPERS, total: MOCK_PAPERS.length, page: 1, totalPages: 1 });
    }
    if (/^\/api\/papers\/[^/]+$/.test(path)) {
      return json({ paper: MOCK_PAPERS[0] });
    }
    if (/^\/api\/papers\/[^/]+\/tags/.test(path)) {
      return json({ assignments: [], tags: [] });
    }
    if (/^\/api\/papers\/[^/]+\/annotations/.test(path)) {
      return json({ annotations: [] });
    }
    if (/^\/api\/papers\/[^/]+\/summary/.test(path)) {
      return json({
        summary: 'Executive summary of transformer architecture.',
        perspective: 'executive',
        cached: true,
      });
    }
    if (/^\/api\/papers\/[^/]+\/collaborators/.test(path)) {
      return json({ collaborators: [] });
    }
    if (/^\/api\/papers\/[^/]+\/citations/.test(path)) {
      return json({ nodes: [], links: [] });
    }

    if (path.startsWith('/api/tags/tree') || path === '/api/tags') {
      return json({ tree: MOCK_TAGS, tags: MOCK_TAGS });
    }
    if (path.startsWith('/api/tag-suggestions')) {
      return json({ suggestions: [] });
    }

    if (path === '/api/collaborations/invitations' || path === '/api/invitations') {
      return json({
        invitations: [
          {
            id: 'inv-1',
            paper_title: 'Collaborative Quantum Computing',
            role: 'EDITOR',
            inviter_name: 'Dr. Grace Hopper',
          },
        ],
      });
    }

    if (path.startsWith('/api/access-requests')) {
      return json({ requests: [], total: 0, page: 1, totalPages: 1 });
    }

    if (path.startsWith('/api/library') || path.startsWith('/api/bookmarks')) {
      return json({ bookmarks: [MOCK_PAPERS[0]], collections: [], queue: {} });
    }
    if (path.startsWith('/api/collections')) {
      return json({ collections: [{ id: 'col-1', name: 'NLP Core', description: 'Key papers', paper_count: 1 }] });
    }

    if (path === '/api/posts') {
      return json({ posts: MOCK_POSTS, total: MOCK_POSTS.length });
    }
    if (path === '/api/posts/workspace') {
      return json({ posts: MOCK_POSTS, total: MOCK_POSTS.length });
    }
    if (/^\/api\/posts\/workspace\/[^/]+/.test(path)) {
      return json({ post: MOCK_POSTS[0] });
    }
    if (/^\/api\/posts\/[^/]+\/comments/.test(path)) {
      return json({ comments: [] });
    }
    if (/^\/api\/posts\/[^/]+$/.test(path)) {
      return json({ post: MOCK_POSTS[0] });
    }

    if (path.startsWith('/api/researchers/search')) {
      return json({ researchers: [MOCK_USERS.RESEARCHER] });
    }
    if (/^\/api\/researchers\/[^/]+/.test(path)) {
      return json({
        researcher: {
          ...MOCK_USERS.RESEARCHER,
          verified_count: 2,
          uncertain_count: 0,
          platform_count: 2,
          external_count: 0,
          publications: [],
          publication_discovery: { complete: true, checked_at: '2026-11-01T00:00:00.000Z' },
        },
      });
    }

    if (path.startsWith('/api/admin/monitoring')) {
      return json({
        overview: { totalUsers: 12, totalPapers: 25, totalAnnotations: 40, uptimeSeconds: 3600 },
        storage: {
          totalBytes: 10485760,
          formattedTotal: '10 MB',
          paperCount: 25,
          topUploaders: [],
          recentPapers: [],
        },
        redis: { status: 'disconnected', connected: false, connection: { targetUrl: 'redis://localhost:6379' } },
        genai: {
          period: '7d',
          summary: { totalTokens: 1200, promptTokens: 800, completionTokens: 400, totalCostUsd: 0.0012, totalRequests: 3 },
          byModel: [],
          timeSeries: [],
          recentLogs: [],
        },
      });
    }

    return json({ ok: true });
  });
}

function attachHealthMonitors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('401 (Unauthorized)')) {
        errors.push(`console.error: ${text}`);
      }
    }
  });
  return errors;
}

async function assertHealthyLayout(page, errors) {
  await expect(page.getByText('Something went wrong in this section')).toHaveCount(0);
  await expect(page.getByText('ScholarSphere Application Error')).toHaveCount(0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
}

test.beforeEach(async ({ page }, testInfo) => {
  const theme = testInfo.project.name.endsWith('light') ? 'light' : 'dark';
  await page.addInitScript((t) => {
    localStorage.setItem('crpe_theme', t);
  }, theme);
});

test('1. Landing page, theme toggle, and 404 route render cleanly', async ({ page }) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, null);

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /Read, Analyze & Collaborate on/i }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Browse public posts/i })).toBeVisible();

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await assertHealthyLayout(page, errors);

  await page.goto('/nonexistent-route-gui-check');
  await expect(
    page.getByRole('heading', { name: /Lost in the Scientific Literature/i }),
  ).toBeVisible();
  await assertHealthyLayout(page, errors);
});

test('2. Auth pages: Login, Register, Forgot Password, Verify Email', async ({ page }) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, null);

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
  await page.getByLabel('Email Address').fill('ada@scholarsphere.edu');
  await page.getByLabel('Password').fill('Secret123!');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password')).toHaveAttribute('type', 'text');
  await assertHealthyLayout(page, errors);

  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Create an Account' })).toBeVisible();
  await page.getByPlaceholder('Type an interest and press Enter or Add').fill('Quantum ML');
  await page.getByRole('button', { name: '+ Add' }).click();
  await expect(page.getByText('Quantum ML')).toBeVisible();
  await assertHealthyLayout(page, errors);

  await page.goto('/forgot-password');
  await expect(page.getByRole('heading', { name: 'Forgot Password?' })).toBeVisible();
  await assertHealthyLayout(page, errors);

  await page.goto('/verify-email');
  await expect(page.getByRole('heading', { name: 'Email Verification' })).toBeVisible();
  await assertHealthyLayout(page, errors);
});

test('3. Public Feed and Post Detail interactive GUI', async ({ page }) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, null);

  await page.goto('/feed');
  await expect(page.getByRole('heading', { name: 'Public feed', exact: true })).toBeVisible();
  await expect(page.getByText('Multi-Perspective Paper Breakdown Notes')).toBeVisible();
  await assertHealthyLayout(page, errors);

  await page.getByRole('link', { name: /Read post: Multi-Perspective/i }).click();
  await expect(
    page.getByRole('heading', { name: 'Multi-Perspective Paper Breakdown Notes' }),
  ).toBeVisible();
  await assertHealthyLayout(page, errors);
});

test('4. Researcher Dashboard, Sidebar, Navbar & AI Summary Modal', async ({ page }, testInfo) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, 'RESEARCHER');

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /Dr\. Ada Lovelace/i })).toBeVisible();
  await expect(page.getByText('Recently Added Literature')).toBeVisible();
  await expect(page.getByText('Attention Is All You Need in Collaborative Science')).toBeVisible();

  if (!testInfo.project.name.startsWith('mobile')) {
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
  } else {
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
    await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
    await page.getByRole('button', { name: 'Close menu' }).click();
  }

  await page.getByRole('button', { name: 'User profile menu' }).click();
  await expect(page.getByRole('link', { name: 'My Profile' })).toBeVisible();
  await assertHealthyLayout(page, errors);
});

test('5. Explore Papers, Topic Explorer tab, and Paper Details tabs', async ({ page }) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, 'RESEARCHER');

  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: /Explore/i })).toBeVisible();
  await page.getByRole('button', { name: /Topic Explorer/i }).click();
  await expect(page.getByText('Taxonomy Topic Selector')).toBeVisible();
  await assertHealthyLayout(page, errors);

  await page.goto('/papers/11111111-1111-4111-8111-111111111111');
  await expect(
    page.getByRole('heading', { name: 'Attention Is All You Need in Collaborative Science' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Annotations/i }).click();
  await expect(page.getByText('Paper Annotations & Highlights')).toBeVisible();
  await page.getByRole('button', { name: /Discussions/i }).click();
  await expect(page.getByText('Collaborative Discussions')).toBeVisible();
  await page.getByRole('button', { name: /Citation/i }).click();
  await expect(page.getByText('Interactive Citation Graph')).toBeVisible();
  await assertHealthyLayout(page, errors);
});

test('6. My Papers, Access Requests, Library & Collections', async ({ page }) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, 'RESEARCHER');

  await page.goto('/my-papers');
  await expect(page.getByRole('heading', { name: 'My Papers' })).toBeVisible();
  await page.getByRole('button', { name: 'PRIVATE', exact: true }).click();
  await assertHealthyLayout(page, errors);

  await page.goto('/access-requests');
  await expect(page.getByRole('heading', { name: 'Access Requests' })).toBeVisible();
  await page.getByRole('button', { name: 'My Sent Requests' }).click();
  await assertHealthyLayout(page, errors);

  await page.goto('/library');
  await expect(page.getByRole('button', { name: /Reading Queue/i })).toBeVisible();
  await page.getByRole('button', { name: /Reading Queue/i }).click();
  await assertHealthyLayout(page, errors);

  await page.goto('/collections');
  await expect(page.getByRole('heading', { name: /Collections/i })).toBeVisible();
  await assertHealthyLayout(page, errors);
});

test('7. Taxonomy, Tagging, Collaborations, Discussions, Researchers, Posts, Profile & Settings', async ({
  page,
}) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, 'RESEARCHER');

  for (const route of [
    '/taxonomy',
    '/tagging',
    '/collaborations',
    '/discussions',
    '/researchers',
    '/posts',
    '/profile',
    '/settings',
  ]) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    await assertHealthyLayout(page, errors);
  }
});

test('8. RBAC Guards: Student blocked from Admin Monitoring, Admin accesses Monitoring Dashboard', async ({
  page,
}) => {
  const errors = attachHealthMonitors(page);
  await setupApiMocks(page, 'STUDENT');

  await page.goto('/admin/monitoring');
  await expect(page).toHaveURL(/\/dashboard$/);
  await assertHealthyLayout(page, errors);

  await setupApiMocks(page, 'SYSTEM_ADMIN');
  await page.goto('/admin/monitoring');
  await expect(
    page.getByRole('heading', { name: /System-Administrator Monitoring Dashboard/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Record Test Token Usage/i }).click();
  await expect(page.getByText('Record GenAI Token Usage')).toBeVisible();
  await assertHealthyLayout(page, errors);
});
