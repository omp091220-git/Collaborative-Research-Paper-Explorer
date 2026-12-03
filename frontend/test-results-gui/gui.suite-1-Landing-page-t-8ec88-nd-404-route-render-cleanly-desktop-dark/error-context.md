# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: gui.suite.spec.js >> 1. Landing page, theme toggle, and 404 route render cleanly
- Location: e2e\gui.suite.spec.js:303:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('link', { name: /Browse public posts/i })
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('link', { name: /Browse public posts/i }) with timeout 10000ms
  - waiting for getByRole('link', { name: /Browse public posts/i })

```

```yaml
- banner:
  - link "ScholarSphere":
    - /url: /
  - navigation "Primary navigation":
    - link "Public Feed":
      - /url: /feed
    - link "Explore":
      - /url: /explore
    - button "Toggle theme"
    - link "Sign In":
      - /url: /login
      - button "Sign In"
    - link "Get Started":
      - /url: /register
      - button "Get Started"
- main:
  - text: Collaborative Research Paper Explorer
  - heading "Read, Analyze & Collaborate on Research Papers Faster" [level=1]
  - paragraph: Explore scientific literature with multi-perspective AI summaries, interactive PDF annotations with LaTeX math, ArXiv preprint import, and structured topic taxonomies.
  - link "Start Researching Free":
    - /url: /register
    - button "Start Researching Free"
  - link "Explore Papers":
    - /url: /explore
    - button "Explore Papers"
  - link "Public Feed":
    - /url: /feed
    - button "Public Feed"
  - text: 3 Roles Access Control 4 Modes Summary Lenses PDF + LaTeX Reader Support 30m Idle Session Timeout Deep Learning — Nature Review PDF + Notes Collaborative Page 1 of 9 Text Selection
  - paragraph: Representation learning allows a machine to be fed raw data and automatically discover the representations needed for detection or classification.
  - text: "Highlight: Convolutional neural networks excel at processing data in the form of multiple arrays. Computer Science Artificial Intelligence AI Perspectives Technical Summary"
  - paragraph: Analyzes backpropagation, CNNs, and RNNs for sequence & vision tasks.
  - text: Semantic Tag Match Computer Vision Suggested Core Capabilities
  - heading "Built for Students, Researchers & Research Teams" [level=2]
  - paragraph: Everything you need to digest literature, organize topic taxonomies, and collaborate on paper analysis.
  - heading "AI Multi-Perspective Summaries" [level=3]
  - paragraph: Generate Layman, Brief, Comprehensive, and Deep Technical summaries for research papers with source-linked evidence.
  - heading "Real-Time Research Collaboration" [level=3]
  - paragraph: Invite co-authors and lab colleagues with granular permissions (Viewer, Commenter, Editor, Owner) and threaded discussions.
  - heading "Citation Graphs & Topic Taxonomies" [level=3]
  - paragraph: Explore citation relationships and curate structured hierarchical topic trees across research domains.
  - heading "ArXiv Direct Sync & PDF Parsing" [level=3]
  - paragraph: Import preprints by ArXiv ID or upload multi-megabyte research PDFs with automatic figure, table, and text extraction.
  - heading "Paper Reading & Inline Annotations" [level=3]
  - paragraph: Read full PDFs in a resizable split-pane workspace with text-selection highlights and Markdown + LaTeX math notes.
  - heading "Research Organization & AI Tagging" [level=3]
  - paragraph: Organize literature into collections and bookmarks, and classify papers with semantic AI tag suggestions.
  - text: Perspective Engine
  - heading "Multiple Lenses on Every Paper" [level=2]
  - strong: "Layman Summary:"
  - text: Plain-language explanations for newcomers and interdisciplinary readers.
  - strong: "Brief & Comprehensive:"
  - text: Structured Background, Methodology, Results, and Limitations.
  - strong: "Technical Analysis:"
  - text: "Architectural details, models, and source-grounded citations. Source-Grounded Breakdown Exportable PDF Background: Problem framing & prior literature context. Methodology: Experimental setup & model architecture. Results & Limits: Verified findings with page citations."
- contentinfo:
  - text: ScholarSphere — Collaborative Research Paper Explorer
  - link "Explore Papers":
    - /url: /explore
  - link "Public Feed":
    - /url: /feed
  - text: Role-Based Access Control
```

# Test source

```ts
  211 |       return json({ collections: [{ id: 'col-1', name: 'NLP Core', description: 'Key papers', paper_count: 1 }] });
  212 |     }
  213 | 
  214 |     if (path === '/api/posts') {
  215 |       return json({ posts: MOCK_POSTS, total: MOCK_POSTS.length });
  216 |     }
  217 |     if (path === '/api/posts/workspace') {
  218 |       return json({ posts: MOCK_POSTS, total: MOCK_POSTS.length });
  219 |     }
  220 |     if (/^\/api\/posts\/workspace\/[^/]+/.test(path)) {
  221 |       return json({ post: MOCK_POSTS[0] });
  222 |     }
  223 |     if (/^\/api\/posts\/[^/]+\/comments/.test(path)) {
  224 |       return json({ comments: [] });
  225 |     }
  226 |     if (/^\/api\/posts\/[^/]+$/.test(path)) {
  227 |       return json({ post: MOCK_POSTS[0] });
  228 |     }
  229 | 
  230 |     if (path.startsWith('/api/researchers/search')) {
  231 |       return json({ researchers: [MOCK_USERS.RESEARCHER] });
  232 |     }
  233 |     if (/^\/api\/researchers\/[^/]+/.test(path)) {
  234 |       return json({
  235 |         researcher: {
  236 |           ...MOCK_USERS.RESEARCHER,
  237 |           verified_count: 2,
  238 |           uncertain_count: 0,
  239 |           platform_count: 2,
  240 |           external_count: 0,
  241 |           publications: [],
  242 |           publication_discovery: { complete: true, checked_at: '2026-11-01T00:00:00.000Z' },
  243 |         },
  244 |       });
  245 |     }
  246 | 
  247 |     if (path.startsWith('/api/admin/monitoring')) {
  248 |       return json({
  249 |         overview: { totalUsers: 12, totalPapers: 25, totalAnnotations: 40, uptimeSeconds: 3600 },
  250 |         storage: {
  251 |           totalBytes: 10485760,
  252 |           formattedTotal: '10 MB',
  253 |           paperCount: 25,
  254 |           topUploaders: [],
  255 |           recentPapers: [],
  256 |         },
  257 |         redis: { status: 'disconnected', connected: false, connection: { targetUrl: 'redis://localhost:6379' } },
  258 |         genai: {
  259 |           period: '7d',
  260 |           summary: { totalTokens: 1200, promptTokens: 800, completionTokens: 400, totalCostUsd: 0.0012, totalRequests: 3 },
  261 |           byModel: [],
  262 |           timeSeries: [],
  263 |           recentLogs: [],
  264 |         },
  265 |       });
  266 |     }
  267 | 
  268 |     return json({ ok: true });
  269 |   });
  270 | }
  271 | 
  272 | function attachHealthMonitors(page) {
  273 |   const errors = [];
  274 |   page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  275 |   page.on('console', (msg) => {
  276 |     if (msg.type() === 'error') {
  277 |       const text = msg.text();
  278 |       if (!text.includes('401 (Unauthorized)')) {
  279 |         errors.push(`console.error: ${text}`);
  280 |       }
  281 |     }
  282 |   });
  283 |   return errors;
  284 | }
  285 | 
  286 | async function assertHealthyLayout(page, errors) {
  287 |   await expect(page.getByText('Something went wrong in this section')).toHaveCount(0);
  288 |   await expect(page.getByText('ScholarSphere Application Error')).toHaveCount(0);
  289 |   const overflow = await page.evaluate(
  290 |     () => document.documentElement.scrollWidth - window.innerWidth,
  291 |   );
  292 |   expect(overflow).toBeLessThanOrEqual(2);
  293 |   expect(errors).toEqual([]);
  294 | }
  295 | 
  296 | test.beforeEach(async ({ page }, testInfo) => {
  297 |   const theme = testInfo.project.name.endsWith('light') ? 'light' : 'dark';
  298 |   await page.addInitScript((t) => {
  299 |     localStorage.setItem('crpe_theme', t);
  300 |   }, theme);
  301 | });
  302 | 
  303 | test('1. Landing page, theme toggle, and 404 route render cleanly', async ({ page }) => {
  304 |   const errors = attachHealthMonitors(page);
  305 |   await setupApiMocks(page, null);
  306 | 
  307 |   await page.goto('/');
  308 |   await expect(
  309 |     page.getByRole('heading', { name: /Read, Analyze & Collaborate on/i }),
  310 |   ).toBeVisible();
> 311 |   await expect(page.getByRole('link', { name: /Browse public posts/i })).toBeVisible();
      |                                                                          ^ Error: expect(locator).toBeVisible() failed
  312 | 
  313 |   await page.getByRole('button', { name: 'Toggle theme' }).click();
  314 |   await assertHealthyLayout(page, errors);
  315 | 
  316 |   await page.goto('/nonexistent-route-gui-check');
  317 |   await expect(
  318 |     page.getByRole('heading', { name: /Lost in the Scientific Literature/i }),
  319 |   ).toBeVisible();
  320 |   await assertHealthyLayout(page, errors);
  321 | });
  322 | 
  323 | test('2. Auth pages: Login, Register, Forgot Password, Verify Email', async ({ page }) => {
  324 |   const errors = attachHealthMonitors(page);
  325 |   await setupApiMocks(page, null);
  326 | 
  327 |   await page.goto('/login');
  328 |   await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
  329 |   await page.getByLabel('Email Address').fill('ada@scholarsphere.edu');
  330 |   await page.getByLabel('Password').fill('Secret123!');
  331 |   await page.getByRole('button', { name: 'Show password' }).click();
  332 |   await expect(page.getByLabel('Password')).toHaveAttribute('type', 'text');
  333 |   await assertHealthyLayout(page, errors);
  334 | 
  335 |   await page.goto('/register');
  336 |   await expect(page.getByRole('heading', { name: 'Create an Account' })).toBeVisible();
  337 |   await page.getByPlaceholder('Type an interest and press Enter or Add').fill('Quantum ML');
  338 |   await page.getByRole('button', { name: '+ Add' }).click();
  339 |   await expect(page.getByText('Quantum ML')).toBeVisible();
  340 |   await assertHealthyLayout(page, errors);
  341 | 
  342 |   await page.goto('/forgot-password');
  343 |   await expect(page.getByRole('heading', { name: 'Forgot Password?' })).toBeVisible();
  344 |   await assertHealthyLayout(page, errors);
  345 | 
  346 |   await page.goto('/verify-email');
  347 |   await expect(page.getByRole('heading', { name: 'Email Verification' })).toBeVisible();
  348 |   await assertHealthyLayout(page, errors);
  349 | });
  350 | 
  351 | test('3. Public Feed and Post Detail interactive GUI', async ({ page }) => {
  352 |   const errors = attachHealthMonitors(page);
  353 |   await setupApiMocks(page, null);
  354 | 
  355 |   await page.goto('/feed');
  356 |   await expect(page.getByRole('heading', { name: 'Public feed', exact: true })).toBeVisible();
  357 |   await expect(page.getByText('Multi-Perspective Paper Breakdown Notes')).toBeVisible();
  358 |   await assertHealthyLayout(page, errors);
  359 | 
  360 |   await page.getByRole('link', { name: /Read post: Multi-Perspective/i }).click();
  361 |   await expect(
  362 |     page.getByRole('heading', { name: 'Multi-Perspective Paper Breakdown Notes' }),
  363 |   ).toBeVisible();
  364 |   await assertHealthyLayout(page, errors);
  365 | });
  366 | 
  367 | test('4. Researcher Dashboard, Sidebar, Navbar & AI Summary Modal', async ({ page }, testInfo) => {
  368 |   const errors = attachHealthMonitors(page);
  369 |   await setupApiMocks(page, 'RESEARCHER');
  370 | 
  371 |   await page.goto('/dashboard');
  372 |   await expect(page.getByRole('heading', { name: /Dr\. Ada Lovelace/i })).toBeVisible();
  373 |   await expect(page.getByText('Recently Added Literature')).toBeVisible();
  374 |   await expect(page.getByText('Attention Is All You Need in Collaborative Science')).toBeVisible();
  375 | 
  376 |   if (!testInfo.project.name.startsWith('mobile')) {
  377 |     await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  378 |     await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  379 |     await page.getByRole('button', { name: 'Expand sidebar' }).click();
  380 |   } else {
  381 |     await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
  382 |     await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
  383 |     await page.getByRole('button', { name: 'Close menu' }).click();
  384 |   }
  385 | 
  386 |   await page.getByRole('button', { name: 'User profile menu' }).click();
  387 |   await expect(page.getByRole('link', { name: 'My Profile' })).toBeVisible();
  388 |   await assertHealthyLayout(page, errors);
  389 | });
  390 | 
  391 | test('5. Explore Papers, Topic Explorer tab, and Paper Details tabs', async ({ page }) => {
  392 |   const errors = attachHealthMonitors(page);
  393 |   await setupApiMocks(page, 'RESEARCHER');
  394 | 
  395 |   await page.goto('/explore');
  396 |   await expect(page.getByRole('heading', { name: /Explore/i })).toBeVisible();
  397 |   await page.getByRole('button', { name: /Topic Explorer/i }).click();
  398 |   await expect(page.getByText('Taxonomy Topic Selector')).toBeVisible();
  399 |   await assertHealthyLayout(page, errors);
  400 | 
  401 |   await page.goto('/papers/11111111-1111-4111-8111-111111111111');
  402 |   await expect(
  403 |     page.getByRole('heading', { name: 'Attention Is All You Need in Collaborative Science' }),
  404 |   ).toBeVisible();
  405 |   await page.getByRole('button', { name: /Annotations/i }).click();
  406 |   await expect(page.getByText('Paper Annotations & Highlights')).toBeVisible();
  407 |   await page.getByRole('button', { name: /Discussions/i }).click();
  408 |   await expect(page.getByText('Collaborative Discussions')).toBeVisible();
  409 |   await page.getByRole('button', { name: /Citation/i }).click();
  410 |   await expect(page.getByText('Interactive Citation Graph')).toBeVisible();
  411 |   await assertHealthyLayout(page, errors);
```