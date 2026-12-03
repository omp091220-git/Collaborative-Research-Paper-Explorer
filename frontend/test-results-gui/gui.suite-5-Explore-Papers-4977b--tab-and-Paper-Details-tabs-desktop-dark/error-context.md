# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: gui.suite.spec.js >> 5. Explore Papers, Topic Explorer tab, and Paper Details tabs
- Location: e2e\gui.suite.spec.js:391:1

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "console.error: EventSource's response has a MIME type (\"application/json\") that is not \"text/event-stream\". Aborting the connection.",
+ ]
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - button "Search papers, topics, authors... /" [ref=e7] [cursor=pointer]:
        - generic [ref=e8]: Search papers, topics, authors...
        - generic [ref=e13]: /
      - generic [ref=e14]:
        - link [ref=e15] [cursor=pointer]:
          - /url: /explore
          - button "Explore" [ref=e16]
        - button "Toggle theme" [ref=e22] [cursor=pointer]
        - button "Upload Paper" [ref=e30] [cursor=pointer]
        - button "View notifications" [ref=e38] [cursor=pointer]: 🔔
        - button "User profile menu" [ref=e40] [cursor=pointer]:
          - generic [ref=e41]: D
          - generic [ref=e42]:
            - generic [ref=e43]: Dr. Ada Lovelace
            - generic [ref=e44]: Researcher
  - generic [ref=e45]:
    - complementary [ref=e46]:
      - generic [ref=e47]:
        - link "ScholarSphere" [ref=e48] [cursor=pointer]:
          - /url: /dashboard
        - button "Collapse sidebar" [ref=e54] [cursor=pointer]
      - generic [ref=e57]:
        - generic [ref=e58]:
          - generic [ref=e59]: Workspace
          - navigation [ref=e60]:
            - link "Dashboard" [ref=e61] [cursor=pointer]:
              - /url: /dashboard
            - link "My & Shared Posts" [ref=e69] [cursor=pointer]:
              - /url: /posts
            - link "Explore Papers" [ref=e75] [cursor=pointer]:
              - /url: /explore
            - link "Public Feed" [ref=e81] [cursor=pointer]:
              - /url: /feed
            - link "My Papers" [ref=e87] [cursor=pointer]:
              - /url: /my-papers
            - link "Access Requests" [ref=e93] [cursor=pointer]:
              - /url: /access-requests
            - link "Library & Bookmarks" [ref=e99] [cursor=pointer]:
              - /url: /library
            - link "Collections 1" [ref=e104] [cursor=pointer]:
              - /url: /collections
              - generic [ref=e105]: Collections
              - generic [ref=e109]: "1"
            - link "Collaborations" [ref=e110] [cursor=pointer]:
              - /url: /collaborations
            - link "Discussions" [ref=e117] [cursor=pointer]:
              - /url: /discussions
            - link "Researchers" [ref=e122] [cursor=pointer]:
              - /url: /researchers
            - link "Topic Taxonomy" [ref=e128] [cursor=pointer]:
              - /url: /taxonomy
            - link "Paper Tagging" [ref=e136] [cursor=pointer]:
              - /url: /tagging
        - generic [ref=e142]:
          - generic [ref=e143]: AI Multi-Perspective
          - paragraph [ref=e148]: Synthesize Layman, Executive, or Deep Technical breakdowns for any paper.
      - generic [ref=e150]:
        - link "D Dr. Ada Lovelace RESEARCHER" [ref=e151] [cursor=pointer]:
          - /url: /profile
          - generic [ref=e152]: D
          - generic [ref=e153]:
            - paragraph [ref=e154]: Dr. Ada Lovelace
            - generic [ref=e155]: RESEARCHER
        - link "Settings" [ref=e158] [cursor=pointer]:
          - /url: /settings
    - main [ref=e162]:
      - generic [ref=e164]:
        - generic [ref=e166]:
          - generic [ref=e167]:
            - heading "ScholarSphere Research Explorer" [level=1] [ref=e169]
            - paragraph [ref=e170]: Explore research papers, browse hierarchical scientific topics, and discover granular paragraph insights across preprints.
          - button "Upload Research Paper" [ref=e172] [cursor=pointer]
        - navigation "Explorer Tabs" [ref=e179]:
          - button "Papers Explorer 2" [ref=e180] [cursor=pointer]:
            - generic [ref=e183]: Papers Explorer
            - generic [ref=e184]: "2"
          - button "Topic Explorer 2 Topics" [active] [ref=e185] [cursor=pointer]:
            - generic [ref=e191]: Topic Explorer
            - generic [ref=e192]: 2 Topics
        - generic [ref=e193]:
          - generic [ref=e194]:
            - generic [ref=e195]:
              - heading "Taxonomy Topic Selector" [level=3] [ref=e196]
              - paragraph [ref=e203]: Select a topic to explore its research papers and child subtopics
            - generic [ref=e204]:
              - generic [ref=e205] [cursor=pointer]:
                - generic [ref=e206]:
                  - generic [ref=e207]: Artificial Intelligence
                  - generic [ref=e208]: Active
                - paragraph [ref=e209]: Artificial Intelligence
                - paragraph [ref=e210]: Core AI research domain
              - generic [ref=e211] [cursor=pointer]:
                - generic [ref=e212]: Natural Language Processing
                - paragraph [ref=e214]: Artificial Intelligence > Natural Language Processing
                - paragraph [ref=e215]: Language models and text understanding
          - generic [ref=e216]:
            - generic [ref=e217]:
              - generic [ref=e218]:
                - generic [ref=e219]: Topic Hierarchy Path
                - generic [ref=e220]: artificial-intelligence
              - heading "Artificial Intelligence" [level=2] [ref=e222]
              - paragraph [ref=e223]: Core AI research domain
              - generic [ref=e224]: 2 Research Papers Categorized
            - generic [ref=e226]:
              - generic [ref=e228] [cursor=pointer]:
                - generic [ref=e229]:
                  - generic [ref=e230]:
                    - generic [ref=e231]:
                      - generic [ref=e232]: PUBLIC
                      - link "arXiv:1706.03762" [ref=e237]:
                        - /url: https://arxiv.org/abs/1706.03762
                    - generic [ref=e243]:
                      - button "Generate AI Summary" [ref=e244]
                      - button "Save to library" [ref=e248]
                  - link [ref=e251]:
                    - /url: /papers/11111111-1111-4111-8111-111111111111
                    - heading "Attention Is All You Need in Collaborative Science" [level=3] [ref=e252]
                  - generic [ref=e253]:
                    - generic [ref=e257]: "Owner:"
                    - generic [ref=e258]: Dr. Ada Lovelace
                  - paragraph [ref=e259]: Ashish Vaswani, Noam Shazeer
                  - paragraph [ref=e260]: We propose a novel transformer architecture for collaborative scientific literature synthesis and citation graph analysis.
                - generic [ref=e261]:
                  - generic [ref=e262]:
                    - generic "Uploaded date" [ref=e263]: Oct 1, 2026
                    - generic "Collaborators" [ref=e267]: "3"
                  - link "Explore & Read" [ref=e275]:
                    - /url: /papers/11111111-1111-4111-8111-111111111111
              - generic [ref=e281] [cursor=pointer]:
                - generic [ref=e282]:
                  - generic [ref=e283]:
                    - generic [ref=e284]:
                      - generic [ref=e285]: PRIVATE
                      - link "arXiv:2401.00001" [ref=e290]:
                        - /url: https://arxiv.org/abs/2401.00001
                    - generic [ref=e296]:
                      - button "Generate AI Summary" [ref=e297]
                      - button "Save to library" [ref=e301]
                  - link [ref=e304]:
                    - /url: /papers/22222222-2222-4222-8222-222222222222
                    - heading "Graph Neural Networks for Citation Lineage" [level=3] [ref=e305]
                  - generic [ref=e306]:
                    - generic [ref=e310]: "Owner:"
                    - generic [ref=e311]: Dr. Ada Lovelace
                  - paragraph [ref=e312]: Jure Leskovec
                  - paragraph [ref=e313]: Studying multi-hop citation influence across interdisciplinary research domains.
                - generic [ref=e314]:
                  - generic [ref=e315]:
                    - generic "Uploaded date" [ref=e316]: Oct 12, 2026
                    - generic "Collaborators" [ref=e320]: "1"
                  - link "Explore & Read" [ref=e328]:
                    - /url: /papers/22222222-2222-4222-8222-222222222222
```

# Test source

```ts
  193 |           {
  194 |             id: 'inv-1',
  195 |             paper_title: 'Collaborative Quantum Computing',
  196 |             role: 'EDITOR',
  197 |             inviter_name: 'Dr. Grace Hopper',
  198 |           },
  199 |         ],
  200 |       });
  201 |     }
  202 | 
  203 |     if (path.startsWith('/api/access-requests')) {
  204 |       return json({ requests: [], total: 0, page: 1, totalPages: 1 });
  205 |     }
  206 | 
  207 |     if (path.startsWith('/api/library') || path.startsWith('/api/bookmarks')) {
  208 |       return json({ bookmarks: [MOCK_PAPERS[0]], collections: [], queue: {} });
  209 |     }
  210 |     if (path.startsWith('/api/collections')) {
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
> 293 |   expect(errors).toEqual([]);
      |                  ^ Error: expect(received).toEqual(expected) // deep equality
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
  311 |   await expect(page.getByRole('link', { name: /Browse public posts/i })).toBeVisible();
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
```