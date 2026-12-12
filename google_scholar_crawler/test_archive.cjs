/* Offline browser regression. Build Jekyll, then with Playwright and Chrome installed:
 * node google_scholar_crawler/test_archive.cjs _site
 * All requests are routed to local files or synthetic data, including Scholar.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || '_site');
const origin = 'https://archive.test';

function snapshot(count, years) {
  const publications = {};
  for (let year = 2027; year < 2027 + years; ++year) {
    for (let i = 1; i <= count; ++i) {
      const id = year + '-' + i;
      publications[id] = {
        year, title:'Simulation ' + id, authors:'Yao Yao, Ana García',
        kind:i % 2 ? 'journal' : 'conference', venue:i % 2 ? 'Journal' : 'Conference',
        url:'https://example.org/' + id,
        catalog_added_at:new Date(Date.UTC(year, 0, i)).toISOString()
      };
    }
  }
  return {scholar_id:'hNO0NdEAAAAJ', catalog_schema:1, citedby:3210, verified_publications:publications};
}

async function check(browser, count, years, width) {
  const dataset = snapshot(count, years);
  const latest = 2026 + years;
  const page = await browser.newPage({
    viewport:{width, height:900}, isMobile:width < 600, hasTouch:width < 600,
    reducedMotion:'reduce', serviceWorkers:'block'
  });
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date(Date.UTC(latest, 11, 31)));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let requests = 0;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/gs_data.json')) {
      requests++;
      return route.fulfill({json:dataset, headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if (url.origin !== origin) return route.abort();
    const file = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname);
    return fs.existsSync(file) ? route.fulfill({path:file}) : route.abort();
  });
  await page.goto(origin);
  await page.locator('.catalog-ready').waitFor();
  const find = selector => page.locator(selector);
  const links = selector => find(selector).evaluateAll(list => list.map(a => a.href));
  const visiblePapers = () => links('.paper-title a');
  const year = find('.publication-year').first();
  const ranges = year.locator('.paper-range');
  const search = find('.finder input');
  const expected = Array.from({length:count}, (_, i) => 'https://example.org/' + latest + '-' + (count-i));
  assert.deepEqual(await links('.news-paper'), expected.slice(0, 5));
  assert.equal(await find('.publication-year').count(), years);
  assert.equal(await find('.publication-year:visible').count(), Math.min(5, years));
  assert.equal(await year.getAttribute('data-year'), String(latest));
  assert.equal(await year.locator('.year-count').innerText(), count + ' publications');
  assert.equal(await find('.research-archive span').innerText(), count * years + ' publications · ' +
    (years === 1 ? latest : '2027–' + latest));
  const seen = [];
  if (count <= 20) {
    if (!(await year.evaluate(el => el.open))) await year.locator('summary').click();
    await year.locator('.paper-title').first().waitFor();
    seen.push(...await visiblePapers());
  } else {
    assert.equal(await ranges.count(), Math.ceil(count / 20));
    assert.equal(await find('.paper-title').count(), 0);
    for (let i = 0; i < Math.ceil(count / 20); i++) {
      const group = ranges.nth(i);
      const heading = group.locator('summary');
      if (width < 600) await heading.tap();
      else await heading.press(i % 2 ? 'Space' : 'Enter');
      await group.locator('.paper-title').first().waitFor();
      assert.equal(await find('.paper-range[open]').count(), 1);
      const current = await visiblePapers();
      assert.deepEqual(current, expected.slice(20*i, 20*(i+1)));
      seen.push(...current);
    }
  }
  assert.deepEqual(seen, expected);
  await search.fill('Simulation 2027-' + count);
  assert.deepEqual(await visiblePapers(), ['https://example.org/2027-' + count]);
  await search.fill('garcia');
  assert.equal(await find('.result-count').innerText(), count * years + ' publications');
  await find('[data-filter="conference"]').click();
  const matches = Math.floor(count/2) * years;
  assert.equal(await find('.result-count').innerText(), matches + ' of ' + (count*years) + ' publications');
  assert.ok(await find('.paper-title').count() <= 20);
  await search.fill('no such author');
  await find('.reset-search').click();
  assert.equal(await search.inputValue(), '');
  assert.equal(await find('.citation-value').innerText(), '3,210');
  assert.equal(await find('.profile-citations').innerText(), '3,210');
  assert.deepEqual(await links('.news-paper'), expected.slice(0,5));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.equal(requests, 1);
  assert.deepEqual(errors, []);
  console.log('PASS', width + 'px', count, 'papers/year ×', years, 'year(s)');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const args of [[20,1,1440], [21,1,320], [50,1,390], [100,1,768], [100,10,1440]]) {
      await check(browser, ...args);
    }
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
