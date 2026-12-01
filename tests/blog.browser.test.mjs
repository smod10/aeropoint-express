import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

test('blog publication, redirects, sanitisation and admin editor', async () => {
  const adminRoot = path.resolve('..', 'aeropoint-admin');
  const customer = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
  const admin = await createServer({ root: adminRoot, configFile: path.join(adminRoot, 'vite.config.ts'), logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
  let browser;
  try {
    await customer.listen();
    await admin.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext();
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${customer.httpServer.address().port}`;
    await page.goto(`${base}/blog`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Travel stories and practical guides' }).waitFor();
    const { oldSlug, newSlug, draftSlug, archivedTitle } = await page.evaluate(async () => {
      const store = await import('/src/services/blogStore.ts');
      const posts = store.loadBlogPosts(localStorage);
      const original = posts[0];
      store.saveBlogPost(localStorage, { ...original, slug: 'renamed-test-post', title: 'Published test article', publishDate: '2099-01-01', body: '<h2>Allowed heading</h2><p onclick="window.__blogXss=1">Safe <strong>bold</strong> <em>emphasis</em></p><script>window.__blogXss=1</script><img src="javascript:alert(1)" onerror="window.__blogXss=1"><a href="javascript:alert(1)">bad link</a><a href="https://example.com">safe link</a><blockquote>quote</blockquote><ul><li>item</li></ul>' });
      store.saveBlogPost(localStorage, { ...posts[1], status: 'Archived' });
      store.saveBlogPost(localStorage, { ...posts[2], id: 'test-draft', slug: 'test-draft', title: 'Invisible draft', status: 'Draft', publishedSlugs: [], isSeed: false });
      return { oldSlug: original.slug, newSlug: 'renamed-test-post', draftSlug: 'test-draft', archivedTitle: posts[1].title };
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Read Published test article' }).waitFor();
    assert.equal(await page.getByText('Invisible draft').count(), 0);
    assert.equal(await page.getByText(archivedTitle).count(), 0);
    assert.equal(await page.locator('article h2').first().innerText(), 'Published test article');
    await page.goto(`${base}/blog/${oldSlug}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Allowed heading' }).waitFor();
    assert.equal(new URL(page.url()).pathname, `/blog/${newSlug}`);
    assert.equal(await page.evaluate(() => window.__blogXss), undefined);
    assert.equal(await page.locator('article script, article [onclick], article [onerror]').count(), 0);
    assert.equal(await page.getByRole('link', { name: 'bad link' }).count(), 0);
    assert.equal(await page.locator('article a[href="https://example.com"]').count(), 1);
    assert.equal(await page.locator('article strong').innerText(), 'bold');
    assert.equal(await page.locator('article img[src^="javascript:"]').count(), 0);
    const malicious = await page.evaluate(async () => {
      const { sanitizeBlogBody } = await import('/src/utils/sanitizeBlog.ts');
      return sanitizeBlogBody('<svg onload="alert(1)"><script>alert(1)</script></svg><a href="&#x6a;avascript:alert(1)">x</a><img src="data:image/svg+xml;base64,PHN2Zz4=" onerror="alert(1)"><iframe src="https://example.com"></iframe><p>safe</p>');
    });
    assert.doesNotMatch(malicious, /svg|script|iframe|onerror|javascript|data:image/i);
    assert.match(malicious, /<p>safe<\/p>/);
    await page.goto(`${base}/blog/${draftSlug}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Article not found' }).waitFor();
    await page.goto(`${base}/blog/not-a-post`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Article not found' }).waitFor();
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Published test article' }).waitFor();
    assert.equal(await page.getByText('Invisible draft').count(), 0);

    const adminBase = `http://127.0.0.1:${admin.httpServer.address().port}`;
    await page.goto(`${adminBase}/blog/edit/new`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Create blog post' }).waitFor();
    await page.getByLabel('Title', { exact: true }).fill('Browser test article');
    await page.getByLabel('Status').selectOption('Published');
    await page.getByRole('button', { name: 'Save post' }).click();
    assert.match(await page.getByRole('alert').innerText(), /body/i);
    await page.getByLabel('Excerpt').fill('A short description');
    await page.getByLabel('Body (HTML)').fill('<p>Article body</p>');
    await page.getByLabel('Cover image alt text').fill('A test image');
    const upload = page.getByLabel('Cover image (JPG, PNG or WebP, max 5 MB)');
    await upload.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
    assert.match(await page.getByRole('alert').innerText(), /5MB limit/);
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 2;
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await upload.setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.getByRole('img', { name: 'A test image' }).waitFor();
    await page.evaluate(() => {
      window.__originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new DOMException('Full', 'QuotaExceededError'); };
    });
    await page.getByRole('button', { name: 'Save post' }).click();
    assert.match(await page.getByRole('alert').innerText(), /storage is full/i);
    assert.equal(await page.getByLabel('Title', { exact: true }).inputValue(), 'Browser test article');
    await page.evaluate(() => { Storage.prototype.setItem = window.__originalSetItem; });
    await page.getByRole('button', { name: 'Save post' }).click();
    await page.getByRole('heading', { name: 'Blog posts' }).waitFor();
    await page.getByRole('link', { name: 'Browser test article' }).waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: 'Browser test article' }).waitFor();
  } finally {
    await browser?.close();
    await customer.close();
    await admin.close();
  }
});
