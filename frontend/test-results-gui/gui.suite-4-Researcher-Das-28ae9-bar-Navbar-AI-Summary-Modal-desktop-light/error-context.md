# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: gui.suite.spec.js >> 4. Researcher Dashboard, Sidebar, Navbar & AI Summary Modal
- Location: e2e\gui.suite.spec.js:367:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('link', { name: 'My Profile' })
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('link', { name: 'My Profile' }) with timeout 10000ms
  - waiting for getByRole('link', { name: 'My Profile' })

```

```yaml
- banner:
  - button "Search papers, topics, authors... /"
  - link "Explore":
    - /url: /explore
    - button "Explore"
  - button "Toggle theme"
  - button "Upload Paper"
  - button "View notifications": 🔔
  - button "User profile menu" [expanded]: D Dr. Ada Lovelace Researcher
  - menu:
    - paragraph: Dr. Ada Lovelace
    - paragraph: ada@scholarsphere.edu
    - text: Researcher
    - menuitem "My Profile"
    - menuitem "Settings & Preferences"
    - menuitem "Sign Out"
- complementary:
  - link "ScholarSphere":
    - /url: /dashboard
  - button "Collapse sidebar"
  - text: Workspace
  - navigation:
    - link "Dashboard":
      - /url: /dashboard
    - link "My & Shared Posts":
      - /url: /posts
    - link "Explore Papers":
      - /url: /explore
    - link "Public Feed":
      - /url: /feed
    - link "My Papers":
      - /url: /my-papers
    - link "Access Requests":
      - /url: /access-requests
    - link "Library & Bookmarks":
      - /url: /library
    - link "Collections 1":
      - /url: /collections
    - link "Collaborations":
      - /url: /collaborations
    - link "Discussions":
      - /url: /discussions
    - link "Researchers":
      - /url: /researchers
    - link "Topic Taxonomy":
      - /url: /taxonomy
    - link "Paper Tagging":
      - /url: /tagging
  - text: AI Multi-Perspective
  - paragraph: Synthesize Layman, Executive, or Deep Technical breakdowns for any paper.
  - link "D Dr. Ada Lovelace RESEARCHER":
    - /url: /profile
    - text: D
    - paragraph: Dr. Ada Lovelace
    - text: RESEARCHER
  - link "Settings":
    - /url: /settings
- main:
  - text: Welcome back Researcher
  - heading "Dr. Dr. Ada Lovelace" [level=1]
  - paragraph: Collaborative analysis, hierarchical taxonomy, and multi-perspective AI syntheses.
  - link "Explore Papers":
    - /url: /explore
    - button "Explore Papers"
  - button "Refresh dashboard"
  - link "Repository Papers 2":
    - /url: /explore
    - paragraph: Repository Papers
    - paragraph: "2"
  - link "Saved Bookmarks 0":
    - /url: /library
    - paragraph: Saved Bookmarks
    - paragraph: "0"
  - link "Active Collections 1":
    - /url: /collections
    - paragraph: Active Collections
    - paragraph: "1"
  - link "Pending Invites 0":
    - /url: /collaborations
    - paragraph: Pending Invites
    - paragraph: "0"
  - text: AI Multi-Perspective Summaries
  - heading "Accelerate Your Scientific Comprehension" [level=2]
  - paragraph: Synthesize Layman analogies, executive summaries, or deep architectural breakdowns for any paper in seconds.
  - link "Explore Repository":
    - /url: /explore
    - button "Explore Repository"
  - link "Taxonomy Explorer":
    - /url: /taxonomy
    - button "Taxonomy Explorer"
  - heading "Recently Added Literature" [level=2]
  - paragraph: Latest preprints and publications uploaded to ScholarSphere
  - link "View All":
    - /url: /explore
  - text: PUBLIC
  - link "arXiv:1706.03762":
    - /url: https://arxiv.org/abs/1706.03762
  - button "Generate AI Summary"
  - button "Save to library"
  - link "Attention Is All You Need in Collaborative Science":
    - /url: /papers/11111111-1111-4111-8111-111111111111
    - heading "Attention Is All You Need in Collaborative Science" [level=3]
  - text: "Owner: Dr. Ada Lovelace"
  - paragraph: Ashish Vaswani, Noam Shazeer
  - paragraph: We propose a novel transformer architecture for collaborative scientific literature synthesis and citation graph analysis.
  - text: Oct 1, 2026 3
  - link "Explore & Read":
    - /url: /papers/11111111-1111-4111-8111-111111111111
  - text: PRIVATE
  - link "arXiv:2401.00001":
    - /url: https://arxiv.org/abs/2401.00001
  - button "Generate AI Summary"
  - button "Save to library"
  - link "Graph Neural Networks for Citation Lineage":
    - /url: /papers/22222222-2222-4222-8222-222222222222
    - heading "Graph Neural Networks for Citation Lineage" [level=3]
  - text: "Owner: Dr. Ada Lovelace"
  - paragraph: Jure Leskovec
  - paragraph: Studying multi-hop citation influence across interdisciplinary research domains.
  - text: Oct 12, 2026 1
  - link "Explore & Read":
    - /url: /papers/22222222-2222-4222-8222-222222222222
  - text: You've reached the end of the collection.
```

# Test source

```ts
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
> 387 |   await expect(page.getByRole('link', { name: 'My Profile' })).toBeVisible();
      |                                                                ^ Error: expect(locator).toBeVisible() failed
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
  430 |   await page.getByRole('button', { name: /Reading Queue/i }).click();
  431 |   await assertHealthyLayout(page, errors);
  432 | 
  433 |   await page.goto('/collections');
  434 |   await expect(page.getByRole('heading', { name: /Collections/i })).toBeVisible();
  435 |   await assertHealthyLayout(page, errors);
  436 | });
  437 | 
  438 | test('7. Taxonomy, Tagging, Collaborations, Discussions, Researchers, Posts, Profile & Settings', async ({
  439 |   page,
  440 | }) => {
  441 |   const errors = attachHealthMonitors(page);
  442 |   await setupApiMocks(page, 'RESEARCHER');
  443 | 
  444 |   for (const route of [
  445 |     '/taxonomy',
  446 |     '/tagging',
  447 |     '/collaborations',
  448 |     '/discussions',
  449 |     '/researchers',
  450 |     '/posts',
  451 |     '/profile',
  452 |     '/settings',
  453 |   ]) {
  454 |     await page.goto(route);
  455 |     await page.waitForLoadState('networkidle');
  456 |     await assertHealthyLayout(page, errors);
  457 |   }
  458 | });
  459 | 
  460 | test('8. RBAC Guards: Student blocked from Admin Monitoring, Admin accesses Monitoring Dashboard', async ({
  461 |   page,
  462 | }) => {
  463 |   const errors = attachHealthMonitors(page);
  464 |   await setupApiMocks(page, 'STUDENT');
  465 | 
  466 |   await page.goto('/admin/monitoring');
  467 |   await expect(page).toHaveURL(/\/dashboard$/);
  468 |   await assertHealthyLayout(page, errors);
  469 | 
  470 |   await setupApiMocks(page, 'SYSTEM_ADMIN');
  471 |   await page.goto('/admin/monitoring');
  472 |   await expect(
  473 |     page.getByRole('heading', { name: /System-Administrator Monitoring Dashboard/i }),
  474 |   ).toBeVisible();
  475 |   await page.getByRole('button', { name: /Record Test Token Usage/i }).click();
  476 |   await expect(page.getByText('Record GenAI Token Usage')).toBeVisible();
  477 |   await assertHealthyLayout(page, errors);
  478 | });
  479 | 
```