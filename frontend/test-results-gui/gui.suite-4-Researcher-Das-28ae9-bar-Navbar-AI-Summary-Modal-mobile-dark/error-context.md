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

Locator: getByRole('link', { name: 'Dashboard' })
Expected: visible
Error: strict mode violation: getByRole('link', { name: 'Dashboard' }) resolved to 3 elements:
    1) <a href="/dashboard" data-discover="true" aria-label="ScholarSphere dashboard" class="flex items-center gap-2 font-bold text-theme-main group min-w-0">…</a> aka getByRole('link', { name: 'ScholarSphere dashboard' })
    2) <a href="/dashboard" aria-current="page" data-discover="true" class="relative flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-xl transition-all duration-200 group bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-600/30">…</a> aka getByRole('complementary').getByRole('link', { name: 'Dashboard' })
    3) <a href="/dashboard" aria-current="page" data-discover="true" class="flex flex-col items-center justify-center min-h-12 py-1.5 px-1 flex-1 min-w-0 text-[10px] sm:text-[11px] font-medium transition-colors text-violet-400 font-bold">…</a> aka getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Dashboard' })

Call log:
  - Expect "toBeVisible" getByRole('link', { name: 'Dashboard' }) with timeout 10000ms
  - waiting for getByRole('link', { name: 'Dashboard' })

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e6]:
        - button "Toggle navigation menu" [ref=e7] [cursor=pointer]
        - link "ScholarSphere dashboard" [ref=e9] [cursor=pointer]:
          - /url: /dashboard
          - generic [ref=e13]:
            - generic [ref=e14]: ScholarSphere
            - generic [ref=e15]: Research Explorer
      - generic [ref=e16]:
        - button "Search papers" [ref=e17] [cursor=pointer]
        - button "Toggle theme" [ref=e21] [cursor=pointer]
        - button "Upload Paper" [ref=e28] [cursor=pointer]
        - button "View notifications" [ref=e34] [cursor=pointer]: 🔔
        - button "User profile menu" [ref=e36] [cursor=pointer]:
          - generic [ref=e37]: D
  - generic [ref=e38]:
    - complementary [ref=e39]:
      - generic [ref=e40]:
        - link "ScholarSphere" [ref=e41] [cursor=pointer]:
          - /url: /dashboard
        - button "Close menu" [ref=e47] [cursor=pointer]
      - generic [ref=e51]:
        - generic [ref=e52]:
          - generic [ref=e53]: Workspace
          - navigation [ref=e54]:
            - link "Dashboard" [ref=e55] [cursor=pointer]:
              - /url: /dashboard
            - link "My & Shared Posts" [ref=e63] [cursor=pointer]:
              - /url: /posts
            - link "Explore Papers" [ref=e69] [cursor=pointer]:
              - /url: /explore
            - link "Public Feed" [ref=e75] [cursor=pointer]:
              - /url: /feed
            - link "My Papers" [ref=e81] [cursor=pointer]:
              - /url: /my-papers
            - link "Access Requests" [ref=e87] [cursor=pointer]:
              - /url: /access-requests
            - link "Library & Bookmarks" [ref=e93] [cursor=pointer]:
              - /url: /library
            - link "Collections 1" [ref=e98] [cursor=pointer]:
              - /url: /collections
              - generic [ref=e99]: Collections
              - generic [ref=e103]: "1"
            - link "Collaborations" [ref=e104] [cursor=pointer]:
              - /url: /collaborations
            - link "Discussions" [ref=e111] [cursor=pointer]:
              - /url: /discussions
            - link "Researchers" [ref=e116] [cursor=pointer]:
              - /url: /researchers
            - link "Topic Taxonomy" [ref=e122] [cursor=pointer]:
              - /url: /taxonomy
            - link "Paper Tagging" [ref=e130] [cursor=pointer]:
              - /url: /tagging
        - generic [ref=e136]:
          - generic [ref=e137]: AI Multi-Perspective
          - paragraph [ref=e142]: Synthesize Layman, Executive, or Deep Technical breakdowns for any paper.
      - generic [ref=e144]:
        - link "D Dr. Ada Lovelace RESEARCHER" [ref=e145] [cursor=pointer]:
          - /url: /profile
          - generic [ref=e146]: D
          - generic [ref=e147]:
            - paragraph [ref=e148]: Dr. Ada Lovelace
            - generic [ref=e149]: RESEARCHER
        - link "Settings" [ref=e152] [cursor=pointer]:
          - /url: /settings
    - main [ref=e156]:
      - generic [ref=e158]:
        - generic [ref=e159]:
          - generic [ref=e160]:
            - generic [ref=e161]:
              - generic [ref=e162]: Welcome back
              - generic [ref=e163]: Researcher
            - heading "Dr. Dr. Ada Lovelace" [level=1] [ref=e165]
            - paragraph [ref=e166]: Collaborative analysis, hierarchical taxonomy, and multi-perspective AI syntheses.
          - generic [ref=e167]:
            - link [ref=e168] [cursor=pointer]:
              - /url: /explore
              - button "Explore Papers" [ref=e169]
            - button "Refresh dashboard" [ref=e175] [cursor=pointer]
        - generic [ref=e182]:
          - link [ref=e183] [cursor=pointer]:
            - /url: /explore
            - generic [ref=e185]:
              - paragraph [ref=e186]: Repository Papers
              - paragraph [ref=e187]: "2"
          - link [ref=e191] [cursor=pointer]:
            - /url: /library
            - generic [ref=e193]:
              - paragraph [ref=e194]: Saved Bookmarks
              - paragraph [ref=e195]: "0"
          - link [ref=e199] [cursor=pointer]:
            - /url: /collections
            - generic [ref=e201]:
              - paragraph [ref=e202]: Active Collections
              - paragraph [ref=e203]: "1"
          - link [ref=e207] [cursor=pointer]:
            - /url: /collaborations
            - generic [ref=e209]:
              - paragraph [ref=e210]: Pending Invites
              - paragraph [ref=e211]: "0"
        - generic [ref=e218]:
          - generic [ref=e219]: AI Multi-Perspective Summaries
          - heading "Accelerate Your Scientific Comprehension" [level=2] [ref=e224]
          - paragraph [ref=e225]: Synthesize Layman analogies, executive summaries, or deep architectural breakdowns for any paper in seconds.
          - generic [ref=e226]:
            - link [ref=e227] [cursor=pointer]:
              - /url: /explore
              - button "Explore Repository" [ref=e228]
            - link [ref=e233] [cursor=pointer]:
              - /url: /taxonomy
              - button "Taxonomy Explorer" [ref=e234]
        - generic [ref=e241]:
          - generic [ref=e242]:
            - generic [ref=e243]:
              - heading "Recently Added Literature" [level=2] [ref=e244]
              - paragraph [ref=e245]: Latest preprints and publications uploaded to ScholarSphere
            - link "View All" [ref=e246] [cursor=pointer]:
              - /url: /explore
          - generic [ref=e250]:
            - generic [ref=e252] [cursor=pointer]:
              - generic [ref=e253]:
                - generic [ref=e254]:
                  - generic [ref=e255]:
                    - generic [ref=e256]: PUBLIC
                    - link "arXiv:1706.03762" [ref=e261]:
                      - /url: https://arxiv.org/abs/1706.03762
                  - generic [ref=e267]:
                    - button "Generate AI Summary" [ref=e268]
                    - button "Save to library" [ref=e272]
                - link [ref=e275]:
                  - /url: /papers/11111111-1111-4111-8111-111111111111
                  - heading "Attention Is All You Need in Collaborative Science" [level=3] [ref=e276]
                - generic [ref=e277]:
                  - generic [ref=e281]: "Owner:"
                  - generic [ref=e282]: Dr. Ada Lovelace
                - paragraph [ref=e283]: Ashish Vaswani, Noam Shazeer
                - paragraph [ref=e284]: We propose a novel transformer architecture for collaborative scientific literature synthesis and citation graph analysis.
              - generic [ref=e285]:
                - generic [ref=e286]:
                  - generic "Uploaded date" [ref=e287]: Oct 1, 2026
                  - generic "Collaborators" [ref=e291]: "3"
                - link "Explore & Read" [ref=e299]:
                  - /url: /papers/11111111-1111-4111-8111-111111111111
            - generic [ref=e305] [cursor=pointer]:
              - generic [ref=e306]:
                - generic [ref=e307]:
                  - generic [ref=e308]:
                    - generic [ref=e309]: PRIVATE
                    - link "arXiv:2401.00001" [ref=e314]:
                      - /url: https://arxiv.org/abs/2401.00001
                  - generic [ref=e320]:
                    - button "Generate AI Summary" [ref=e321]
                    - button "Save to library" [ref=e325]
                - link [ref=e328]:
                  - /url: /papers/22222222-2222-4222-8222-222222222222
                  - heading "Graph Neural Networks for Citation Lineage" [level=3] [ref=e329]
                - generic [ref=e330]:
                  - generic [ref=e334]: "Owner:"
                  - generic [ref=e335]: Dr. Ada Lovelace
                - paragraph [ref=e336]: Jure Leskovec
                - paragraph [ref=e337]: Studying multi-hop citation influence across interdisciplinary research domains.
              - generic [ref=e338]:
                - generic [ref=e339]:
                  - generic "Uploaded date" [ref=e340]: Oct 12, 2026
                  - generic "Collaborators" [ref=e344]: "1"
                - link "Explore & Read" [ref=e352]:
                  - /url: /papers/22222222-2222-4222-8222-222222222222
          - generic [ref=e357]: You've reached the end of the collection.
  - navigation "Mobile navigation" [ref=e359]:
    - generic [ref=e360]:
      - link "Dashboard" [ref=e361] [cursor=pointer]:
        - /url: /dashboard
      - link "Explore" [ref=e368] [cursor=pointer]:
        - /url: /explore
      - link "Feed" [ref=e373] [cursor=pointer]:
        - /url: /feed
      - link "Library" [ref=e378] [cursor=pointer]:
        - /url: /library
      - link "Collections" [ref=e382] [cursor=pointer]:
        - /url: /collections
      - link "Profile" [ref=e386] [cursor=pointer]:
        - /url: /profile
```

# Test source

```ts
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
> 381 |     await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
      |                                                                 ^ Error: expect(locator).toBeVisible() failed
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