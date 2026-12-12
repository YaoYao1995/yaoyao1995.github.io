<section class="news" id="-news" aria-labelledby="news-heading">
  <div class="wrap news-grid">
    <div class="news-header">
      <h2 id="news-heading" class="section-title">News</h2>
      <p>Latest additions to the publication list</p>
      <p class="news-sync" hidden><svg aria-hidden="true"><use href="#scholar"/></svg> <span>Scholar updated <time></time></span></p>
      <a class="archive-link news-archive" href="#publication-index" hidden>View all publications <svg aria-hidden="true"><use href="#right"/></svg></a>
    </div>
    <div id="scholar-news" aria-live="polite"><p class="scholar-note">Loading publication updates…</p></div>
  </div>
</section>
<section class="wrap catalog paper-section" id="-publications-categorized-by-research-area" aria-labelledby="publications-heading" data-source="{% if site.scholar_source %}{{ site.scholar_source }}{% else %}https://raw.githubusercontent.com/{{ site.repository }}/google-scholar-stats/gs_data.json{% endif %}" data-scholar="{{ site.author.googlescholar }}">
  <div class="catalog-heading">
    <div>
      <h2 class="section-title" id="publications-heading">Publications</h2>
      <p class="subline">Journal articles &amp; selected conference papers</p>
    </div>
    <a id="scholar-total" class="citation-badge" href="{{ site.author.googlescholar }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#scholar"/></svg><span class="citation-label">Google Scholar</span><svg aria-hidden="true"><use href="#out"/></svg></a>
  </div>
  <section class="spotlight" aria-labelledby="recommendation" hidden>
    <div class="orbital-field" aria-hidden="true"><div class="orbital-light"></div><div class="scan-beam"></div></div>
    <div class="spotlight-tools"><h3 class="eyebrow" id="recommendation"><span aria-hidden="true" class="signal-mark"></span>In the spotlight</h3><button class="shuffle" type="button"><svg aria-hidden="true"><use href="#shuffle"/></svg> Another paper</button></div>
    <div id="spotlight-story" aria-live="polite"></div>
  </section>
  <div class="library-tools" id="publication-index" tabindex="-1" hidden>
    <div role="group" class="filters" aria-label="Publication type">
      <button data-filter="all" type="button" aria-pressed="true">All</button>
      <button data-filter="journal" type="button" aria-pressed="false">Journals</button>
      <button data-filter="conference" type="button" aria-pressed="false">Conferences</button>
    </div>
    <label class="finder"><svg aria-hidden="true"><use href="#search"/></svg><input type="search" placeholder="Search publications" aria-label="Search by title, author, venue or year"></label>
    <span class="result-count" role="status" aria-atomic="true"></span>
  </div>
  <div id="formal-publications"><p class="scholar-note">Loading publications…</p></div>
  <noscript><p>View my publications on <a href="{{ site.author.googlescholar }}">Google Scholar</a>.</p></noscript>
</section>
