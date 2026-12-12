<section class="news" id="-news" aria-labelledby="news-heading">
  <div class="wrap news-grid">
    <div class="news-header">
      <h2 id="news-heading" class="section-title" data-zh="学术动态">News</h2>
      <p data-zh="近期收录的论文">Latest additions to the publication list</p>
      <p class="news-sync" hidden><svg aria-hidden="true"><use href="#scholar"/></svg> <span data-zh="Scholar 更新于 ">Scholar updated <time></time></span></p>
      <a class="archive-link news-archive" href="#publication-index" hidden data-zh="查看全部论文">View all publications <svg aria-hidden="true"><use href="#right"/></svg></a>
    </div>
    <div id="scholar-news" aria-live="polite"><p class="scholar-note" data-zh="正在加载学术动态…">Loading publication updates…</p></div>
  </div>
</section>
<section class="wrap catalog paper-section" id="-publications-categorized-by-research-area" aria-labelledby="publications-heading" data-source="{% if site.scholar_source %}{{ site.scholar_source }}{% else %}https://raw.githubusercontent.com/{{ site.repository }}/google-scholar-stats/gs_data.json{% endif %}" data-scholar="{{ site.author.googlescholar }}">
  <div class="catalog-heading">
    <div>
      <h2 class="section-title" id="publications-heading" data-zh="学术论文">Publications</h2>
      <p class="subline" data-zh="正式发表的期刊与会议论文">Published journal articles &amp; conference papers</p>
    </div>
    <a id="scholar-total" class="citation-badge" href="{{ site.author.googlescholar }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#scholar"/></svg><span class="citation-label">Google Scholar</span><svg aria-hidden="true"><use href="#out"/></svg></a>
  </div>
  <section class="spotlight" aria-labelledby="recommendation" hidden>
    <div class="orbital-field" aria-hidden="true"><div class="orbital-light"></div><div class="scan-beam"></div></div>
    <div class="spotlight-tools"><h3 class="eyebrow" id="recommendation"><span aria-hidden="true" class="signal-mark"></span><span data-zh="论文推荐">In the spotlight</span></h3><button class="shuffle" type="button"><svg aria-hidden="true"><use href="#shuffle"/></svg><span data-zh="换一篇">Another paper</span></button></div>
    <div id="spotlight-story" aria-live="polite"></div>
  </section>
  <div class="library-tools" id="publication-index" tabindex="-1" hidden>
    <div role="group" class="filters" aria-label="Publication type" data-zh-aria-label="论文类型">
      <button data-filter="all" type="button" aria-pressed="true" data-zh="全部">All</button>
      <button data-filter="journal" type="button" aria-pressed="false" data-zh="期刊">Journals</button>
      <button data-filter="conference" type="button" aria-pressed="false" data-zh="会议">Conferences</button>
    </div>
    <label class="finder"><svg aria-hidden="true"><use href="#search"/></svg><input type="search" placeholder="Search publications" data-zh-placeholder="搜索论文" aria-label="Search by title, author, venue or year" data-zh-aria-label="按题名、作者、期刊、会议或年份搜索"></label>
    <span class="result-count" role="status" aria-atomic="true"></span>
  </div>
  <div id="formal-publications"><p class="scholar-note" data-zh="正在加载论文…">Loading publications…</p></div>
  <noscript><p>View my publications on <a href="{{ site.author.googlescholar }}">Google Scholar</a>.</p></noscript>
</section>
