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
        <img class="portrait" src="/{{ author.avatar }}" alt="{{ author.name }}" data-zh-alt="姚瑶" width="98" height="98" itemprop="image">
        <div class="position">
          <span itemprop="jobTitle" data-zh="副教授">{{ author.bio }}</span>
          <a href="https://www.cqu.edu.cn/" target="_blank" rel="noopener" itemprop="affiliation" data-zh="重庆大学">{{ author.university }}</a>
        </div>
      </div>
      <h1 class="name" id="intro-title" itemprop="name" translate="no"><span data-zh="姚瑶">{{ author.name | split: ' (' | first }}</span> <span lang="zh-CN" class="seal" aria-label="姚瑶">姚<br>瑶</span><span class="roman-name" lang="en">Yao Yao</span></h1>
      <p class="statement"><span lang="en" translate="no">AI for Science.</span><br><em data-zh="韧性城市，科学决策。">Resilient cities, informed decisions.</em></p>
      <p class="intro-lead"><span class="en-only">I am an <span class="intro-role">Associate Professor</span> and master's supervisor at the </span><span class="zh-only">我于 2026 年 6 月加入</span><a target="_blank" rel="noopener" href="https://msre.cqu.edu.cn/" data-zh="重庆大学管理科学与房地产学院">School of Management Science and Real Estate, Chongqing University</a><span data-zh="，现任副教授、硕士生导师。">, where I joined in June 2026.</span></p>
      <div class="cover-actions">
        <a class="primary" href="/#-publications-categorized-by-research-area" data-zh="学术论文">Publications <svg aria-hidden="true"><use href="#right"/></svg></a>
        <a class="inline-link" data-contact href="mailto:{{ author.email }}"><svg aria-hidden="true"><use href="#mail"/></svg><span data-zh="邮箱">Email</span></a>
      </div>
    </div>
  </div>
  <button type="button" class="motion-toggle requires-js" title="Pause river animation" aria-label="Pause river animation">
    <svg class="playing" aria-hidden="true"><use href="#pause"/></svg><svg class="paused" aria-hidden="true"><use href="#play"/></svg>
  </button>
</section>
<nav class="connections" aria-label="Academic profiles" data-zh-aria-label="学术主页与相关链接">
  <div class="wrap link-row">
    <a href="{{ author.faculty_profile }}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#school"/></svg><span data-zh="重庆大学教师主页">CQU Faculty Profile</span><svg class="arrow" aria-hidden="true"><use href="#out"/></svg></a>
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
      <h2 id="research-title" class="section-title" data-zh="研究">Research <em data-zh="方向">focus</em></h2>
      <a class="archive-link research-archive" href="#publication-index" hidden><span></span><svg aria-hidden="true"><use href="#right"/></svg></a>
    </div>
    <div class="research-statement">
      <p class="research-question"><span data-zh="面对不断变化的灾害风险，">As disaster risks evolve, </span><span data-zh="人工智能究竟能为管理者">how much more room to act </span><span data-zh="争取多少行动空间？">can AI give decision-makers?</span></p>
      <p class="approach" data-zh="我结合物理建模、机器学习与深度学习，研究复杂城市系统。从城市洪涝预测出发，我评估不同干预措施所需的预警提前量，以及及时行动能避免多少损失。">I combine physical modeling, machine learning and deep learning to understand complex urban systems. Starting with urban flood forecasting, I study how much lead time each intervention requires and what losses it can avert.</p>
      <p class="method-terms zh-only" lang="en" translate="no">Physical modeling · Machine learning · Deep learning</p>
    </div>
  </div>
  <ol class="research-path" aria-label="Research approach" data-zh-aria-label="研究方法与技术路线">
    <li><span class="zh-only">风险评估</span><span lang="en" translate="no">Risk assessment</span></li>
    <li><span class="zh-only">过程模拟</span><span lang="en" translate="no">Process simulation</span></li>
    <li><span class="zh-only">情景评估</span><span lang="en" translate="no">Scenario evaluation</span></li>
    <li><span class="zh-only">设计优化</span><span lang="en" translate="no">Design optimization</span></li>
  </ol>
  <ol class="research-lines" aria-label="Current focus" data-zh-aria-label="研究方向">
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">01</span>
        <div class="study-object study-flood"></div>
      </div>
      <h3 data-zh="洪涝预测与应急决策">Flood forecasting &amp; response</h3>
      <p data-zh="依据洪涝预报，确定排涝泵车的调度时机与布点。">Using street-level flood forecasts to decide when and where to deploy mobile pumps.</p>
    </li>
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">02</span>
        <div class="study-object study-logistics"></div>
      </div>
      <h3 data-zh="供应链韧性">Supply chain resilience</h3>
      <p data-zh="评估运输中断时，改道配送能否避免物资短缺。">Testing whether alternative routes can prevent shortages when transport links fail.</p>
    </li>
    <li class="focus-item">
      <div class="focus-plate" aria-hidden="true">
        <span class="index">03</span>
        <div class="study-object study-renewal"></div>
      </div>
      <h3 data-zh="城市治理与更新">Urban governance &amp; renewal</h3>
      <p data-zh="优化基础设施更新次序，以有限预算降低社区风险。">Prioritizing infrastructure renewal to reduce risk across neighborhoods on a fixed budget.</p>
    </li>
  </ol>
</section>
