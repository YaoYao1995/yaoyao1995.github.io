/* One verified Scholar snapshot supplies news, recommendations and the archive. */
(() => {
  'use strict';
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
  const element = (type, cls, text) => {
    const el = document.createElement(type);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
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
  const label = p => p.kind === 'journal' ? 'Journal article' : 'Conference paper';
  function venue(paper) {
    const el = element('span', 'paper-venue', paper.venue_short || paper.venue);
    el.title = paper.venue;
    return el;
  }
  function metadata(paper) {
    const meta = element('p', 'paper-meta');
    meta.append(venue(paper), element('span', '', paper.year), element('span', '', label(paper)));
    return meta;
  }
  function safeLink(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && !/arxiv|ssrn|patents|biorxiv|medrxiv|researchsquare|techrxiv/i.test(u.hostname);
    } catch (_) { return false; }
  }
  function verifiedPapers(data) {
    if (data.scholar_id !== scholarId || data.catalog_schema !== 1 || !data.verified_publications) {
      throw new Error('Verified catalog unavailable');
    }
    const seen = new Set();
    const now = Date.now();
    return Object.values(data.verified_publications).filter(p => {
      if (!p || typeof p.title !== 'string' || !p.title.trim() || !p.venue ||
          !['journal','conference'].includes(p.kind) || !Number.isInteger(p.year) ||
          typeof p.url !== 'string' || !safeLink(p.url)) return false;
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
    return line;
  }
  const formatDate = new Intl.DateTimeFormat('en-GB', {
    day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Shanghai'
  });
  function renderNews(papers, checkedAt) {
    const sync = document.querySelector('.news-sync');
    const fetched = Date.parse(checkedAt);
    if (Number.isFinite(fetched)) {
      const stamp = sync.querySelector('time');
      stamp.dateTime = new Date(fetched).toISOString();
      stamp.textContent = formatDate.format(fetched);
      sync.hidden = false;
    }
    // Keep the original publication year for backfills. Older catalog entries have
    // no first-seen timestamp, so only the newest year can supply undated items.
    const updates = papers.filter(p => p.added || p.year === papers[0].year)
      .sort((a, b) => b.added - a.added).slice(0, NEWS_LIMIT);
    const fragment = document.createDocumentFragment();
    if (!updates.length) fragment.append(element('p','scholar-note','No verified publications to display yet.'));
    updates.forEach(p => {
      const item = element('article','news-item');
      const meta = metadata(p);
      if (p.added) {
        const date = element('time', '', formatDate.format(p.added));
        date.dateTime = new Date(p.added).toISOString();
        const stamp = element('span','news-date','Added ');
        stamp.append(date);
        meta.append(stamp);
      }
      const line = element('p','news-line');
      line.append(outbound(p, p.title, 'news-paper', false));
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
      title.append(outbound(p, p.title));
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
    meta.append(venue(p), element('span','kind', label(p)));
    const main = element('div', 'paper-main');
    const title = element('h3','paper-title');
    title.append(outbound(p,p.title,'',false));
    main.append(title, authors(p.authors));
    const open = outbound(p, 'Read paper', 'paper-read');
    open.setAttribute('aria-label', 'Read paper: ' + p.title);
    row.append(meta, main, open);
    return row;
  }
  const publicationCount = n => n + (n === 1 ? ' publication' : ' publications');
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
      const action = element('span','range-action');
      action.append(icon('down'), element('span','when-closed','Expand'), element('span','when-open','Collapse'));
      heading.append(element('span','range-label',label), action);
      ranges.append(range('paper-range',heading,() => paperList(entries.slice(start,end))));
    }
    return ranges;
  }
  function renderLibrary(papers) {
    let filter = 'all';
    const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
    const records = papers.map(p => ({
      p, keywords:normalize([p.title,p.authors,p.venue,p.venue_short,p.year].join(' '))
    }));
    const newest = papers[0].year, oldest = papers[papers.length - 1].year;
    const period = oldest === newest ? newest : oldest + '–' + newest;
    document.querySelector('.research-archive span').textContent = publicationCount(papers.length) + ' · ' + period;
    function clear() {
      filter = 'all';
      finder.value = '';
      apply();
    }
    document.querySelectorAll('.archive-link').forEach(link => {
      link.hidden = false;
      link.addEventListener('click', clear);
    });
    const empty = element('p','scholar-note','No matching publications.');
    const reset = element('button','reset-search','Clear filters');
    reset.type = 'button';
    empty.append(reset);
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
          const summary = element('summary','', 'Earlier years');
          summary.append(element('span','year-count', firstYear + '–' + year), icon('down'));
          earlier.append(summary);
          fragment.append(earlier);
        }
        const heading = element('summary','',year);
        heading.append(element('span','year-count',publicationCount(entries.length)),icon('down'));
        // Open the latest small list or its range picker. A mid-sized list
        // stays folded until requested, unless the visitor is searching.
        const open = index === 0 && (!!query || filter !== 'all' || entries.length <= AUTO_OPEN_LIMIT || entries.length > PAGE_SIZE);
        const panel = yearPanel('publication-year',heading,() => yearContent(entries),open);
        panel.dataset.year = year;
        (earlier || fragment).append(panel);
        index++;
      }
      if (!total) fragment.append(empty);
      library.replaceChildren(fragment);
      resultCount.textContent = total === papers.length ? publicationCount(total) : total + ' of ' + publicationCount(papers.length);
      allFilters.forEach(btn => btn.setAttribute('aria-pressed',String(filter === btn.dataset.filter)));
    }
    allFilters.forEach(btn => btn.addEventListener('click', () => {filter = btn.dataset.filter;apply();}));
    finder.addEventListener('input', apply);
    reset.addEventListener('click', () => {clear(); finder.focus();});
    tools.hidden = false;
    apply();
  }
  function render(data) {
    const papers = verifiedPapers(data);
    if (Number.isInteger(data.citedby) && data.citedby >= 0) {
      const badge = document.querySelector('#scholar-total');
      const citations = data.citedby.toLocaleString('en-US');
      badge.setAttribute('aria-label',citations + ' citations on Google Scholar');
      badge.title = 'Google Scholar citations across all works';
      const labelNode = badge.querySelector('.citation-label');
      labelNode.textContent = 'citations on Google Scholar';
      labelNode.before(element('span','citation-value',citations));
      const total = document.querySelector('.profile-citations');
      total.textContent = citations;
      total.parentElement.setAttribute('aria-label', 'Google Scholar, ' + citations + ' citations');
      total.title = 'Total citations on Google Scholar';
      total.hidden = false;
    }
    renderNews(papers,data.updated);
    if (papers.length) {
      renderLibrary(papers);
      renderSpotlight(papers);
    } else library.replaceChildren(element('p','scholar-note','No verified publications to display yet.'));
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
        const note = element('p','scholar-note','Publication data is temporarily unavailable. ');
        note.append(outbound({url:catalog.dataset.scholar},'View Google Scholar ↗','',false));
        root.replaceChildren(note);
      });
      window.dispatchEvent(new Event('catalog-ready'));
    }).finally(() => window.clearTimeout(timeout));
})();
