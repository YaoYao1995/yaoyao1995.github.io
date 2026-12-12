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
      <p class="eyebrow">Research approach</p>
      <h2 id="research-title" class="section-title">Research <em>focus</em></h2>
      <a class="archive-link research-archive" href="#publication-index" hidden><span></span><svg aria-hidden="true"><use href="#right"/></svg></a>
    </div>
    <p class="approach">I combine physical modeling, machine learning and deep learning to understand complex urban systems. My research connects risk assessment and process simulation with scenario evaluation and design optimization, supporting practical decisions for resilient infrastructure.</p>
  </div>
  <ol class="research-lines" aria-label="Current focus">
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">01</span>
        <div class="study-object study-flood"></div>
      </div>
      <h3>Urban flood prediction</h3>
      <p>High-resolution nowcasting and coupled surface–drainage modeling.</p>
    </li>
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">02</span>
        <div class="study-object study-infrastructure"></div>
      </div>
      <h3>Resilient infrastructure</h3>
      <p>Drainage-network optimization and blue-green infrastructure.</p>
    </li>
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">03</span>
        <div class="study-object study-renewal"></div>
      </div>
      <h3>Urban renewal &amp; decision-making</h3>
      <p>Building and community renewal, risk reduction and design optimization.</p>
    </li>
  </ol>
</section>
