{% assign author = site.author %}
<section id="about-me" class="cover" aria-labelledby="intro-title" itemscope itemtype="https://schema.org/Person">
  <div class="landscape" aria-hidden="true">
    <div class="plate day-plate"></div>
    <div class="plate night-plate"></div>
    <canvas id="river" aria-hidden="true"></canvas>
  </div>
  <div class="wrap cover-inner">
    <div class="identity">
      <div class="portrait-line">
        <img class="portrait" src="/{{ author.avatar }}" alt="{{ author.name }}" width="98" height="98" itemprop="image">
        <div class="position">
          <span itemprop="jobTitle">{{ author.bio }}</span>
          <a href="https://www.cqu.edu.cn/" target="_blank" rel="noopener" itemprop="affiliation">{{ author.university }}</a>
        </div>
      </div>
      <h1 class="name" id="intro-title" itemprop="name">{{ author.name | split: ' (' | first }} <span lang="zh-CN" class="seal" aria-label="姚瑶">姚<br>瑶</span></h1>
      <p class="statement"><span>AI for Science.</span><br><em>Resilient cities, informed decisions.</em></p>
      <p class="intro-lead">I am an <span class="intro-role">Associate Professor</span> and master's supervisor at the <a target="_blank" rel="noopener" href="https://msre.cqu.edu.cn/">School of Management Science and Real Estate, Chongqing University</a>, where I joined in June 2026.</p>
      <div class="cover-actions">
        <a class="primary" href="/#-publications-categorized-by-research-area">Publications <svg aria-hidden="true"><use href="#right"/></svg></a>
        <a class="inline-link" data-contact href="mailto:{{ author.email }}"><svg aria-hidden="true"><use href="#mail"/></svg> Email</a>
      </div>
    </div>
  </div>
  <button type="button" class="motion-toggle requires-js" title="Pause river animation" aria-label="Pause river animation">
    <svg class="playing" aria-hidden="true"><use href="#pause"/></svg><svg class="paused" aria-hidden="true"><use href="#play"/></svg>
  </button>
</section>
<nav class="connections" aria-label="Academic profiles">
  <div class="wrap link-row">
    <a href="{{ author.faculty_profile }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#school"/></svg><span>CQU Faculty Profile</span><svg class="arrow" aria-hidden="true"><use href="#out"/></svg></a>
    <a href="{{ author.googlescholar }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#scholar"/></svg><span>Google Scholar</span><span class="profile-citations" hidden></span><svg class="arrow" aria-hidden="true"><use href="#out"/></svg></a>
    <a href="{{ author.orcid }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#orcid"/></svg><span>ORCID</span><svg class="arrow" aria-hidden="true"><use href="#out"/></svg></a>
    <a href="{{ author.dblp }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#dblp"/></svg><span>DBLP</span><svg class="arrow" aria-hidden="true"><use href="#out"/></svg></a>
    <a href="https://github.com/{{ author.github }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#github"/></svg><span>GitHub</span><svg class="arrow" aria-hidden="true"><use href="#out"/></svg></a>
    <a href="https://www.linkedin.com/in/{{ author.linkedin }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#linkedin"/></svg><span>LinkedIn</span><svg class="arrow" aria-hidden="true"><use href="#out"/></svg></a>
  </div>
</nav>
<section class="wrap research paper-section" id="research" aria-labelledby="research-title">
  <div class="research-intro">
    <div>
      <h2 id="research-title" class="section-title">Research <em>focus</em></h2>
      <a class="archive-link research-archive" href="#publication-index" hidden><span></span><svg aria-hidden="true"><use href="#right"/></svg></a>
    </div>
    <div class="research-statement">
      <p class="research-question">As disaster risks evolve, how much more room to act can AI give decision-makers?</p>
      <p class="approach">Starting with urban flood forecasting, I study how much lead time different responses require and how much disruption they can prevent.</p>
    </div>
  </div>
  <ol class="research-lines" aria-label="Current focus">
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">01</span>
        <div class="study-object study-flood"></div>
      </div>
      <h3>Flood forecasting &amp; response</h3>
      <p>Coupling flood models with AI to decide when and where to deploy emergency pumps.</p>
    </li>
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">02</span>
        <div class="study-object study-infrastructure"></div>
      </div>
      <h3>Supply chain resilience</h3>
      <p>Assessing when rerouting shipments can prevent shortages during transport disruptions.</p>
    </li>
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">03</span>
        <div class="study-object study-renewal"></div>
      </div>
      <h3>Urban governance &amp; renewal</h3>
      <p>Prioritizing infrastructure upgrades to reduce risk across neighborhoods within a fixed budget.</p>
    </li>
  </ol>
</section>
