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
        url:'https://example.org/' + id, citations:i, verification_version:2,
        evidence:{record_type:i % 2 ? 'journal-article' : 'proceedings-article', date_parts:[year], pages:'10-18'},
        catalog_added_at:new Date(Date.UTC(year, 0, i)).toISOString()
      };
    }
  }
  // Defensive checks on malformed or stale payloads. These must never enter
  // News, recommendations, searches or the Research count.
  const sample = Object.values(publications)[0];
  const bad = [
    {venue:'CVPR Workshops'}, {venue:'EGU26'}, {venue:'Annual Meeting Abstracts'},
    {url:'https://doi.org/10.48550/arXiv.2202.08502'}, {venue:'arXiv preprint'},
    {scholar_citation:'ICML Workshop'}, {verification_version:1}, {evidence:null},
  ];
  bad.forEach((fields, i) => {
    publications['invalid-' + i] = {...sample, title:'Invalid record ' + i,
      url:'https://example.org/rejected-' + i, ...fields};
  });
  return {scholar_id:'hNO0NdEAAAAJ', catalog_schema:1, catalog_policy:2,
    citedby:3210, verified_publications:publications};
}

async function check(browser, count, years, width) {
  const dataset = snapshot(count, years);
  const latest = 2026 + years;
  // Include Chinese and English scholarship in the same page, in both locales.
  const chinese = dataset.verified_publications[latest + '-1'];
  Object.assign(chinese, {title:'城市洪涝预测与应急决策', venue:'水利学报', authors:'姚瑶, Ana García'});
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
  const language = find('.language-select');
  const sourceText = () => find('.paper-title a,.paper-authors,.paper-venue,.news-paper,.featured-title a').allTextContents();
  const before = await sourceText();
  const oldLinks = await visiblePapers();
  assert.equal(await find('.paper-citations').last().innerText(), '1 citation');
  const featured = await links('.featured-title a');
  assert.ok(before.includes(chinese.title) && before.includes(chinese.venue));
  await language.press('Enter');
  assert.equal(await find('html').getAttribute('lang'), 'zh-CN');
  assert.equal(await find('#publications-heading').innerText(), '学术论文');
  assert.equal(await find('.paper-citations').last().innerText(), '被引 1 次');
  assert.equal(await year.locator('.year-count').innerText(), count + ' 篇论文');
  assert.deepEqual(await visiblePapers(), oldLinks);
  assert.deepEqual(await links('.featured-title a'), featured);
  assert.deepEqual(await sourceText(), before);
  assert.deepEqual(await links('.news-paper'), expected.slice(0, 5));
  assert.ok(await find('.paper-title a,.paper-venue,.paper-authors').evaluateAll(els => els.every(e => !e.translate)));
  for (const name of ['杜博文','肖喜','夏树涛','肖皪','申作军','曹小䶮']) {
    assert.ok((await find('.story').innerText()).includes(name));
  }
  await search.fill('城市洪涝');
  assert.deepEqual(await visiblePapers(), [chinese.url]);
  await language.click();
  assert.equal(await search.inputValue(), '城市洪涝');
  assert.equal(await find('.paper-title').innerText(), chinese.title);
  assert.equal(await find('.scholar-list .paper-venue').innerText(), chinese.venue);
  assert.equal(await find('.paper-authors').innerText(), chinese.authors);
  await search.fill('Simulation 2027-' + count);
  assert.deepEqual(await visiblePapers(), ['https://example.org/2027-' + count]);
  await search.fill('garcia');
  assert.equal(await find('.result-count').innerText(), count * years + ' publications');
  await find('[data-filter="conference"]').click();
  const matches = Math.floor(count/2) * years;
  assert.equal(await find('.result-count').innerText(), matches + ' of ' + (count*years) + ' publications');
  assert.ok(await find('.paper-title').count() <= 20);
  await language.click();
  assert.equal(await search.inputValue(), 'garcia');
  assert.equal(await find('[data-filter="conference"]').getAttribute('aria-pressed'), 'true');
  await search.fill('no such author');
  assert.equal(await find('.reset-search').innerText(), '清除筛选');
  await find('.reset-search').click();
  await language.click();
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
