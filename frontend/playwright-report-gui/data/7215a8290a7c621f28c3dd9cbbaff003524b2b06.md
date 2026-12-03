# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: gui.suite.spec.js >> 2. Auth pages: Login, Register, Forgot Password, Verify Email
- Location: e2e\gui.suite.spec.js:323:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByLabel('Email Address')

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - link "ScholarSphere Research Explorer" [ref=e5] [cursor=pointer]:
      - /url: /
      - generic [ref=e9]:
        - generic [ref=e10]: ScholarSphere
        - generic [ref=e11]: Research Explorer
    - generic [ref=e12]:
      - link "Back to home" [ref=e13] [cursor=pointer]:
        - /url: /
      - button "Toggle light and dark theme" [ref=e17] [cursor=pointer]
  - main [ref=e20]:
    - generic [ref=e22]:
      - generic [ref=e23]:
        - heading "Welcome Back" [level=1] [ref=e24]
        - paragraph [ref=e25]: Sign in to collaborate, discover preprints, and annotate research papers.
      - generic [ref=e26]:
        - generic [ref=e27]:
          - generic [ref=e28]: Institutional / Account Email*
          - textbox "Institutional / Account Email" [ref=e31]:
            - /placeholder: name@university.edu or researcher@lab.org
        - generic [ref=e32]:
          - generic [ref=e33]: Password*
          - generic [ref=e35]:
            - textbox "Password" [ref=e36]:
              - /placeholder: ••••••••••••
            - button "Show password" [ref=e38] [cursor=pointer]
        - generic [ref=e42]:
          - generic [ref=e43] [cursor=pointer]:
            - checkbox "Remember email" [ref=e44]
            - generic [ref=e45]: Remember email
          - link "Forgot password?" [ref=e46] [cursor=pointer]:
            - /url: /forgot-password
        - button "Sign In" [ref=e47] [cursor=pointer]
      - generic [ref=e53]:
        - paragraph [ref=e54]:
          - text: Don't have an account yet?
          - link "Create one" [ref=e55] [cursor=pointer]:
            - /url: /register
        - paragraph [ref=e59]:
          - text: Need to confirm your email address?
          - link "Verify here" [ref=e60] [cursor=pointer]:
            - /url: /verify-email
  - contentinfo [ref=e61]:
    - paragraph [ref=e62]: © 2026 ScholarSphere. Secure academic collaboration & preprint discovery.
```

# Test source

```ts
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
> 329 |   await page.getByLabel('Email Address').fill('ada@scholarsphere.edu');
      |                                          ^ Error: locator.fill: Test timeout of 30000ms exceeded.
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
  412 | });
  413 | 
  414 | test('6. My Papers, Access Requests, Library & Collections', async ({ page }) => {
  415 |   const errors = attachHealthMonitors(page);
  416 |   await setupApiMocks(page, 'RESEARCHER');
  417 | 
  418 |   await page.goto('/my-papers');
  419 |   await expect(page.getByRole('heading', { name: 'My Papers' })).toBeVisible();
  420 |   await page.getByRole('button', { name: 'PRIVATE', exact: true }).click();
  421 |   await assertHealthyLayout(page, errors);
  422 | 
  423 |   await page.goto('/access-requests');
  424 |   await expect(page.getByRole('heading', { name: 'Access Requests' })).toBeVisible();
  425 |   await page.getByRole('button', { name: 'My Sent Requests' }).click();
  426 |   await assertHealthyLayout(page, errors);
  427 | 
  428 |   await page.goto('/library');
  429 |   await expect(page.getByRole('button', { name: /Reading Queue/i })).toBeVisible();
```