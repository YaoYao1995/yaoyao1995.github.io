/* One verified Scholar snapshot supplies news, recommendations and the archive. */
(() => {
  'use strict';
  const {bind} = window.profileLocale;
  const catalog = document.querySelector('.catalog');
  const news = document.querySelector('#scholar-news');
  const library = document.querySelector('#formal-publications');
  const tools = catalog.querySelector('.library-tools');
  const allFilters = Array.from(tools.querySelectorAll('[data-filter]'));
  const finder = tools.querySelector('input');
  const resultCount = tools.querySelector('.result-count');
  const NEWS_LIMIT = 5;
  const RECENT_YEARS = 5;
  const AUTO_OPEN_LIMIT = 5;
  const PAGE_SIZE = 20;
  const titles = new Intl.Collator('en', {numeric:true});
  const scholarId = new URL(catalog.dataset.scholar).searchParams.get('user');
  const element = (type, cls, text, zh) => {
    const el = document.createElement(type);
    if (cls) el.className = cls;
    if (zh !== undefined) bind(el, text, zh);
    else if (text !== undefined) el.textContent = text;
    return el;
  };
  // Bibliographic data is immutable across locales, including Chinese-language works.
  const hasHan = text => /\p{Script=Han}/u.test(text);
  function original(el) {
    el.translate = false;
    el.lang = hasHan(el.textContent) ? 'zh-CN' : 'en';
    return el;
  }
  function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', '#' + id);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }
  function outbound(paper, label, cls, arrow = true) {
    const link = element('a', cls, label);
    link.href = paper.url;
    link.target = '_blank';
    link.rel = 'noopener';
    if (arrow) link.append(icon('out'));
    return link;
  }
  function shuffled(list) {
    const order = list.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  function deck(list) {
    let cards = [], last;
    return () => {
      if (!cards.length) {
        cards = shuffled(list);
        const n = cards.length - 1;
        if (n && cards[n] === last) [cards[0], cards[n]] = [cards[n], cards[0]];
      }
      last = cards.pop();
      return last;
    };
  }
  const kindLabel = p => p.kind === 'journal'
    ? element('span','kind','Journal article','期刊论文')
    : element('span','kind','Conference paper','会议论文');
  function venue(paper) {
    const name = hasHan(paper.venue) ? paper.venue : (paper.venue_short || paper.venue);
    const el = original(element('span', 'paper-venue', name));
    el.title = paper.venue;
    return el;
  }
  function metadata(paper) {
    const meta = element('p', 'paper-meta');
    meta.append(venue(paper), element('span', '', paper.year), kindLabel(paper));
    return meta;
  }
  function safeLink(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' &&
        !/arxiv|ssrn|patents|biorxiv|medrxiv|researchsquare|techrxiv|egusphere|zenodo|preprints\.org/i.test(u.hostname) &&
        !/^\/10\.(?:48550\/arxiv\.|1101\/|2139\/ssrn|21203\/rs\.|5194\/egusphere|36227\/techrxiv)/i.test(u.pathname);
    } catch (_) { return false; }
  }
  function verifiedPapers(data) {
    if (data.scholar_id !== scholarId || data.catalog_schema !== 1 || !data.verified_publications) {
      throw new Error('Verified catalog unavailable');
    }
    // Consume only the publisher-approved set, never raw Scholar results.
    // Older snapshots may lack evidence while the first policy refresh runs.
    const excluded = /\b(?:work[\s-]?shops?|companion|abstracts?|pre[\s-]?prints?|arxiv|posters?|short papers?|demos?|patents?|egu\d{2,4})\b|预印[本版]|工作坊|会议摘要|摘要集|专利/i;
    const seen = new Set();
    const now = Date.now();
    return Object.values(data.verified_publications).filter(p => {
      if (!p || typeof p.title !== 'string' || !p.title.trim() || !p.venue ||
          !['journal','conference'].includes(p.kind) || !Number.isInteger(p.year) ||
          typeof p.url !== 'string' || !safeLink(p.url)) return false;
      if (data.catalog_policy && (p.verification_version !== data.catalog_policy ||
          !p.evidence?.record_type || !p.evidence.date_parts?.length ||
          !(p.evidence.pages || p.evidence.article_number || p.evidence.version === 'vor'))) return false;
      const source = data.publications?.[p.scholar_id]?.bib?.citation;
      if (excluded.test([p.venue,p.venue_short,p.scholar_citation,source].join(' '))) return false;
      const key = p.url.trim().replace(/\/+$/, '').toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map(p => {
      const date = Date.parse(p.catalog_added_at);
      return {...p, added: date > 0 && date <= now ? date : 0};
    }).sort((a, b) => b.year - a.year || b.added - a.added ||
      titles.compare(a.title, b.title) || titles.compare(a.url, b.url));
  }
  function authors(names) {
    const line = element('p', 'paper-authors');
    String(names || '').split(/(Yao Yao)/i).forEach(part => {
      line.append(part.toLowerCase() === 'yao yao' ? element('strong', '', part) : part);
    });
    return original(line);
  }
  const dateFormat = locale => new Intl.DateTimeFormat(locale, {
    day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Shanghai'
  });
  const englishDate = dateFormat('en-GB'), chineseDate = dateFormat('zh-CN');
  function setDate(el, stamp) {
    el.dateTime = new Date(stamp).toISOString();
    return bind(el, englishDate.format(stamp), chineseDate.format(stamp));
  }
  const noPapers = () => element('p','scholar-note','No verified publications to display yet.','暂无已核验的论文。');
  function renderNews(papers, checkedAt) {
    const sync = document.querySelector('.news-sync');
    const fetched = Date.parse(checkedAt);
    if (Number.isFinite(fetched)) {
      setDate(sync.querySelector('time'), fetched);
      sync.hidden = false;
    }
    // Keep the original publication year for backfills. Older catalog entries have
    // no first-seen timestamp, so only the newest year can supply undated items.
    const updates = papers.filter(p => p.added || p.year === papers[0].year)
      .sort((a, b) => b.added - a.added).slice(0, NEWS_LIMIT);
    const fragment = document.createDocumentFragment();
    if (!updates.length) fragment.append(noPapers());
    updates.forEach(p => {
      const item = element('article','news-item');
      const meta = metadata(p);
      if (p.added) {
        const date = setDate(element('time'), p.added);
        const stamp = element('span','news-date','Added ','收录于 ');
        stamp.append(date);
        meta.append(stamp);
      }
      const line = element('p','news-line');
      line.append(original(outbound(p, p.title, 'news-paper', false)));
      item.append(meta, line);
      fragment.append(item);
    });
    news.replaceChildren(fragment);
  }

  // The illustration is decorative. Its colour and orientation are stable for each paper.
  function orientOrbit(panel, url) {
    let seed = 17;
    for (const c of url) seed = (seed * 31 + c.codePointAt(0)) >>> 0;
    panel.style.setProperty('--hue', (seed % 54 - 27) + 'deg');
    panel.style.setProperty('--lean', ((seed >>> 6) % 15 - 7) + 'deg');
    panel.style.setProperty('--orbit-y', (40 + (seed >>> 12) % 22) + '%');
  }
  function renderSpotlight(papers) {
    const panel = catalog.querySelector('.spotlight');
    const story = panel.querySelector('#spotlight-story');
    const button = panel.querySelector('.shuffle');
    const next = deck(papers);
    function show() {
      const p = next();
      const title = element('h4','featured-title');
      title.append(original(outbound(p, p.title)));
      const piece = element('div','story-change');
      piece.append(title, metadata(p));
      story.replaceChildren(piece);
      orientOrbit(panel,p.url);
      const beam = panel.querySelector('.scan-beam');
      beam.classList.remove('sweep');
      // Restart a single short light pass when the paper changes.
      requestAnimationFrame(() => requestAnimationFrame(() => beam.classList.add('sweep')));
    }
    if (!papers.length) return;
    button.hidden = papers.length < 2;
    button.addEventListener('click', show);
    panel.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || document.documentElement.dataset.paused === 'true' ||
          matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const rect = panel.getBoundingClientRect();
      panel.style.setProperty('--spark-x', 100 * (event.clientX - rect.left) / rect.width + '%');
      panel.style.setProperty('--spark-y', 100 * (event.clientY - rect.top) / rect.height + '%');
    }, {passive:true});
    show();
    panel.hidden = false;
  }
  function paperItem(p) {
    const row = element('li');
    const meta = element('div','venue-block');
    meta.append(venue(p), kindLabel(p));
    if (Number.isSafeInteger(p.citations) && p.citations >= 0) {
      const count = p.citations.toLocaleString('en-US');
      meta.append(element('span','paper-citations',
        count + (p.citations === 1 ? ' citation' : ' citations'), '被引 ' + count + ' 次'));
    }
    const main = element('div', 'paper-main');
    const title = element('h3','paper-title');
    title.append(original(outbound(p,p.title,'',false)));
    main.append(title, authors(p.authors));
    const open = outbound(p, 'Read paper', 'paper-read');
    bind(open, 'Read paper', '阅读原文');
    bind(open, 'Read paper: ' + p.title, '阅读原文《' + p.title + '》', 'aria-label');
    row.append(meta, main, open);
    return row;
  }
  const publicationCount = n => n + (n === 1 ? ' publication' : ' publications');
  const zhCount = n => n + ' 篇论文';
  function paperList(papers) {
    const list = element('ul','scholar-list');
    list.append(...papers.map(paperItem));
    return list;
  }
  // Use native disclosures for keyboard and screen-reader support. Only the
  // active panel owns its contents, including when switching to an older year.
  function accordion() {
    let active;
    return (cls, summary, content, initiallyOpen = false) => {
      const details = element('details', cls);
      details.append(summary);
      function show() {
        if (active) {
          active.open = false;
          active.lastElementChild.remove();
        }
        active = details;
        details.append(content());
      }
      if (initiallyOpen) {
        details.open = true;
        show();
      }
      details.addEventListener('toggle', () => {
        if (!details.isConnected) return;
        if (!details.open) {
          if (active === details) {
            active = null;
            // Leave the focused summary in place for keyboard users.
            summary.nextElementSibling.remove();
          }
          return;
        }
        if (active === details) return;
        show();
        // Closing a long list above can move the new heading behind the navbar.
        const rect = summary.getBoundingClientRect();
        if (rect.top < document.querySelector('.topbar').offsetHeight || rect.bottom > innerHeight - 90) {
          summary.scrollIntoView({behavior:'instant',block:'start'});
        }
      });
      return details;
    };
  }
  function yearContent(entries) {
    if (entries.length <= PAGE_SIZE) return paperList(entries);
    const ranges = element('div','paper-ranges');
    const range = accordion();
    for (let start = 0; start < entries.length; start += PAGE_SIZE) {
      const end = Math.min(start + PAGE_SIZE, entries.length);
      const heading = element('summary');
      const label = end === start + 1 ? 'Paper ' + end : 'Papers ' + (start + 1) + '–' + end;
      const zh = '第 ' + (end === start + 1 ? end : (start + 1) + '–' + end) + ' 篇';
      const action = element('span','range-action');
      action.append(icon('down'), element('span','when-closed','Expand','展开'), element('span','when-open','Collapse','收起'));
      heading.append(element('span','range-label',label,zh), action);
      ranges.append(range('paper-range',heading,() => paperList(entries.slice(start,end))));
    }
    return ranges;
  }
  function renderLibrary(papers) {
    let filter = 'all';
    const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
    const records = papers.map(p => ({
      p, keywords:normalize([p.title,p.scholar_title,p.authors,p.venue,p.venue_short,p.year].join(' '))
    }));
    const newest = papers[0].year, oldest = papers[papers.length - 1].year;
    const period = oldest === newest ? newest : oldest + '–' + newest;
    bind(document.querySelector('.research-archive span'), publicationCount(papers.length) + ' · ' + period,
      zhCount(papers.length) + ' · ' + period);
    function clear() {
      filter = 'all';
      finder.value = '';
      apply();
    }
    document.querySelectorAll('.archive-link').forEach(link => {
      link.hidden = false;
      link.addEventListener('click', clear);
    });
    function noMatches() {
      const empty = element('p','scholar-note','No matching publications.','没有匹配的论文。');
      const reset = element('button','reset-search','Clear filters','清除筛选');
      reset.type = 'button';
      reset.addEventListener('click', () => {clear(); finder.focus();});
      empty.append(reset);
      return empty;
    }
    function apply() {
      const query = normalize(finder.value);
      const years = new Map();
      let total = 0;
      for (const {p,keywords} of records) {
        if ((filter !== 'all' && p.kind !== filter) || !keywords.includes(query)) continue;
        if (!years.has(p.year)) years.set(p.year, []);
        years.get(p.year).push(p);
        total++;
      }
      const fragment = document.createDocumentFragment();
      const firstYear = Array.from(years.keys()).pop();
      const yearPanel = accordion();
      let earlier, index = 0;
      for (const [year,entries] of years) {
        if (index === RECENT_YEARS && years.size > RECENT_YEARS + 1) {
          earlier = element('details','earlier-years');
          const summary = element('summary','', 'Earlier years','更早年份');
          summary.append(element('span','year-count', firstYear + '–' + year), icon('down'));
          earlier.append(summary);
          fragment.append(earlier);
        }
        const heading = element('summary','',year);
        heading.append(element('span','year-count',publicationCount(entries.length),zhCount(entries.length)),icon('down'));
        // Open the latest small list or its range picker. A mid-sized list
        // stays folded until requested, unless the visitor is searching.
        const open = index === 0 && (!!query || filter !== 'all' || entries.length <= AUTO_OPEN_LIMIT || entries.length > PAGE_SIZE);
        const panel = yearPanel('publication-year',heading,() => yearContent(entries),open);
        panel.dataset.year = year;
        (earlier || fragment).append(panel);
        index++;
      }
      if (!total) fragment.append(noMatches());
      library.replaceChildren(fragment);
      bind(resultCount,
        total === papers.length ? publicationCount(total) : total + ' of ' + publicationCount(papers.length),
        total === papers.length ? zhCount(total) : '匹配 ' + total + ' / ' + papers.length + ' 篇');
      allFilters.forEach(btn => btn.setAttribute('aria-pressed',String(filter === btn.dataset.filter)));
    }
    allFilters.forEach(btn => btn.addEventListener('click', () => {filter = btn.dataset.filter;apply();}));
    finder.addEventListener('input', apply);
    tools.hidden = false;
    apply();
  }
  function render(data) {
    const papers = verifiedPapers(data);
    if (Number.isInteger(data.citedby) && data.citedby >= 0) {
      const badge = document.querySelector('#scholar-total');
      const citations = data.citedby.toLocaleString('en-US');
      const zhLabel = 'Google Scholar 引用 ' + citations + ' 次';
      bind(badge, citations + ' citations on Google Scholar', zhLabel, 'aria-label');
      bind(badge, 'Google Scholar citations across all works', 'Google Scholar 全部成果的引用总数', 'title');
      const labelNode = badge.querySelector('.citation-label');
      bind(labelNode, 'citations on Google Scholar', '次引用 · Google Scholar');
      labelNode.before(element('span','citation-value',citations));
      const total = document.querySelector('.profile-citations');
      total.textContent = citations;
      bind(total.parentElement, 'Google Scholar, ' + citations + ' citations', zhLabel, 'aria-label');
      bind(total, 'Total citations on Google Scholar', 'Google Scholar 引用总数', 'title');
      total.hidden = false;
    }
    renderNews(papers,data.updated);
    if (papers.length) {
      renderLibrary(papers);
      renderSpotlight(papers);
    } else library.replaceChildren(noPapers());
    catalog.classList.add('catalog-ready');
    window.dispatchEvent(new Event('catalog-ready'));
  }
  const ctrl = new AbortController();
  const timeout = window.setTimeout(() => ctrl.abort(), 20000);
  fetch(catalog.dataset.source, {cache:'no-store',signal:ctrl.signal})
    .then(res => {if (!res.ok) throw new Error('Data unavailable');return res.json();})
    .then(render)
    .catch(() => {
      [library,news].forEach(root => {
        const note = element('p','scholar-note','Publication data is temporarily unavailable. ','论文数据暂时无法加载。');
        const link = outbound({url:catalog.dataset.scholar},'View Google Scholar ↗','',false);
        note.append(bind(link,'View Google Scholar ↗','前往 Google Scholar ↗'));
        root.replaceChildren(note);
      });
      window.dispatchEvent(new Event('catalog-ready'));
    }).finally(() => window.clearTimeout(timeout));
})();
