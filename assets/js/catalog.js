/* One verified Scholar snapshot supplies news, recommendations and the archive. */
(() => {
  'use strict';
  const catalog = document.querySelector('.catalog');
  const news = document.querySelector('#scholar-news');
  const library = document.querySelector('#formal-publications');
  const tools = catalog.querySelector('.library-tools');
  const allFilters = Array.from(tools.querySelectorAll('[data-filter]'));
  const finder = tools.querySelector('input');
  const expand = tools.querySelector('.expand');
  const scholarId = new URL(catalog.dataset.scholar).searchParams.get('user');
  const currentYear = Number(new Intl.DateTimeFormat('en', {year: 'numeric', timeZone: 'Asia/Shanghai'}).format(new Date()));
  const templates = [['🥳 Delighted to share our work: ','!'],['🎉 Excited to introduce ','!'],['✨ A research highlight to share: ','.'],['📚 From our research collection: ','.'],['🥳 Happy to put the spotlight on ','!'],['🔎 Take a closer look at ','.'],['🎊 Celebrating the work behind ','!'],['💡 Explore the ideas in ','.'],['📖 A contribution we are pleased to share: ','.'],['🙌 Proud to share ',' with you!'],['✨ In the research spotlight: ','.'],['🎉 Here is a piece of our research journey: ','!'],['🔬 Discover our work on ','.'],['🥳 A little research celebration for ','!'],['📚 On our reading list: ','.'],['💬 We would love to hear your thoughts on ','.'],['🌟 Highlighting a contribution from our team: ','.'],['🎊 A moment to celebrate ','!'],['💡 Curious about our research? Explore ','.'],['📖 For a closer look at our work, read ','.'],['🙌 Sharing a chapter of our research story: ','.'],['✨ An invitation to explore ','.'],['🔎 Behind this title is a research journey: ','.'],['🎉 Pleased to bring you ','!'],['🥳 Here is some research worth sharing: ','!']];
  const element = (type, cls, text) => {
    const el = document.createElement(type);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function outbound(paper, label, cls, arrow = true) {
    const link = element('a', cls, label);
    link.href = paper.url;
    link.target = '_blank';
    link.rel = 'noopener';
    if (arrow) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const use = document.createElementNS(svg.namespaceURI, 'use');
      use.setAttribute('href', '#out');
      svg.setAttribute('aria-hidden', 'true');
      svg.append(use);
      link.append(svg);
    }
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
    return Object.values(data.verified_publications).filter(p => {
      if (!p || !p.title || !p.venue || !['journal','conference'].includes(p.kind) ||
          !Number.isInteger(p.year) || !safeLink(p.url)) return false;
      const key = p.url.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
  }
  function authors(names) {
    const line = element('p', 'paper-authors');
    String(names || '').split(/(Yao Yao)/i).forEach(part => {
      line.append(part.toLowerCase() === 'yao yao' ? element('strong', '', part) : part);
    });
    return line;
  }
  function renderNews(papers) {
    const next = deck(templates);
    const fragment = document.createDocumentFragment();
    const latest = papers.filter(p => p.year === currentYear);
    if (!latest.length) fragment.append(element('p','scholar-note','No publication updates for ' + currentYear + ' yet.'));
    latest.forEach(p => {
      const item = element('article','news-item');
      const [start, end] = next();
      const line = element('p','news-line');
      const intro = element('span','news-intro', start.trim().replace(/^\S+\s+/,''));
      const title = outbound(p, p.title, 'news-paper', false);
      line.append(intro, '“', title, '”' + end);
      item.append(metadata(p), line);
      fragment.append(item);
    });
    news.replaceChildren(fragment);
  }
  // A decorative family of elevation contours, seeded by the paper URL.
  // These lines are original artwork, independent of the research data.
  function contourPlate(svg, url) {
    let hash = 7;
    for (const ch of url) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    const phase = (hash % 997) / 997 * Math.PI * 2;
    const ns = svg.namespaceURI;
    const curves = document.createElementNS(ns,'g');
    const cx = 407 + 27*Math.sin(phase), cy = 218 + 22*Math.cos(phase);
    for (let k=0;k<46;k++) {
      const r = 38 + k * 7.2;
      const commands = [];
      for (let step=0;step<=100;step++) {
        const a = step*Math.PI/50;
        const offset = .36 + Math.min(.64,k/24);
        const flow = a + phase * .52 + k*.013;
        const radius = r * (1 + offset*(.169*Math.cos(3*flow) + .056*Math.sin(5*a+phase) + .11*Math.cos(2*a+phase)));
        const x = cx + Math.cos(a) * radius * 1.2 + .36 * Math.sin(a) * radius;
        const y = cy + Math.sin(a) * radius * .76 - .36 * Math.cos(a) * radius;
        commands.push((step ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1));
      }
      const stroke = document.createElementNS(ns,'path');
      stroke.setAttribute('d',commands.join('')+'Z');
      stroke.setAttribute('opacity',String(k % 5 === 0 ? .85 : .51));
      curves.append(stroke);
    }
    const dot = document.createElementNS(ns,'circle');
    dot.setAttribute('cx',cx);dot.setAttribute('cy',cy);dot.setAttribute('r',17);
    dot.setAttribute('fill','#ff6331');dot.setAttribute('stroke','none');
    curves.append(dot);
    svg.replaceChildren(curves);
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
      contourPlate(panel.querySelector('.contours'),p.url);
    }
    if (!papers.length) return;
    button.hidden = papers.length < 2;
    button.addEventListener('click', show);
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
  function renderLibrary(papers) {
    let filter = 'all';
    const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
    const records = papers.map(p => ({
      p, keywords:normalize([p.title,p.authors,p.venue,p.venue_short,p.year].join(' ')), row:paperItem(p)
    }));
    const years = [...new Set(papers.map(p => p.year))];
    const groups = years.map((year, index) => {
      const details = element('details');
      details.open = index < 2;
      const summary = element('summary','',year);
      const count = element('span','year-count');
      summary.append(count);
      const list = element('ul','scholar-list');
      const entries = records.filter(e => e.p.year === year);
      list.append(...entries.map(e => e.row));
      details.append(summary,list);
      return {details, entries, count};
    });
    const empty = element('p','scholar-note','No matching publications.');
    const reset = element('button','reset-search','Clear filters');
    reset.type = 'button';
    empty.append(reset);
    const visible = () => groups.filter(g => !g.details.hidden);
    function updateToggle() {
      const shown = visible();
      expand.hidden = !shown.length;
      expand.textContent = shown.every(g => g.details.open) ? 'Collapse all' : 'Expand all';
    }
    function apply() {
      const query = normalize(finder.value);
      const searching = !!query || filter !== 'all';
      groups.forEach(({entries,details,count}, index) => {
        let n = 0;
        entries.forEach(({p,row,keywords}) => {
          row.hidden = (filter !== 'all' && p.kind !== filter) || !keywords.includes(query);
          if (!row.hidden) n++;
        });
        count.textContent = n + (n === 1 ? ' publication' : ' publications');
        details.hidden = !n;
        details.open = searching ? !!n : index < 2;
      });
      empty.hidden = !!visible().length;
      allFilters.forEach(btn => btn.setAttribute('aria-pressed',String(filter === btn.dataset.filter)));
      updateToggle();
    }
    expand.addEventListener('click', () => {
      const shown = visible();
      const open = !shown.every(g => g.details.open);
      shown.forEach(g => {g.details.open = open;});
      updateToggle();
    });
    groups.forEach(g => g.details.addEventListener('toggle',updateToggle));
    allFilters.forEach(btn => btn.addEventListener('click', () => {filter = btn.dataset.filter;apply();}));
    finder.addEventListener('input', apply);
    reset.addEventListener('click', () => {filter = 'all';finder.value = '';apply();finder.focus();});
    library.replaceChildren(...groups.map(g => g.details), empty);
    tools.hidden = false;
    apply();
  }
  function render(data) {
    const papers = verifiedPapers(data);
    if (Number.isInteger(data.citedby) && data.citedby >= 0) {
      const badge = document.querySelector('#scholar-total');
      badge.setAttribute('aria-label',data.citedby + ' citations on Google Scholar');
      badge.title = 'Google Scholar citations across all works';
      const labelNode = badge.querySelector('.citation-label');
      labelNode.textContent = 'citations on Google Scholar';
      labelNode.before(element('span','citation-value',data.citedby));
      const total = document.querySelector('.profile-citations');
      total.textContent = data.citedby.toLocaleString('en-US');
      total.parentElement.setAttribute('aria-label', 'Google Scholar, ' + data.citedby + ' citations');
      total.title = 'Total citations on Google Scholar';
      total.hidden = false;
    }
    renderNews(papers);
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
