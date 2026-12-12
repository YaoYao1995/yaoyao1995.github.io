(() => {
  'use strict';
  const root = document.documentElement;
  const {bind, choose} = window.profileLocale;
  const nav = document.querySelector('#site-nav');
  const bar = document.querySelector('.topbar');
  const menu = document.querySelector('.menu-trigger');
  const more = nav.querySelector('details');
  const theme = document.querySelector('.theme-select');
  const pause = document.querySelector('.motion-toggle');
  const landscape = document.querySelector('.landscape');
  const canvas = document.querySelector('#river');
  const cover = document.querySelector('.cover');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 920px)');
  const store = (key, value) => {try {localStorage.setItem(key, value);} catch (_) {}};
  function setMenu(open) {
    nav.classList.toggle('menu-open',open);
    menu.setAttribute('aria-expanded',open);
    bind(menu, open ? 'Close navigation' : 'Open navigation', open ? '关闭导航' : '打开导航', 'aria-label');
    if (!open) more.open = false;
  }
  setMenu(false);
  menu.addEventListener('click', event => {
    const opening = !nav.classList.contains('menu-open');
    setMenu(opening);
    if (opening && event.detail === 0) nav.querySelector('a').focus();
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', event => {
    if (!bar.contains(event.target)) setMenu(false);
    else if (!more.contains(event.target)) more.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (more.open) {more.open = false;more.querySelector('summary').focus();}
    else if (nav.classList.contains('menu-open')) {setMenu(false);menu.focus();}
  });
  bar.addEventListener('focusout', event => {
    if (event.relatedTarget && !bar.contains(event.relatedTarget)) setMenu(false);
  });
  narrow.addEventListener('change',() => setMenu(false));

  // Keep actual mailto links for no-JS navigation and alternate-click behavior.
  const card = document.querySelector('#contact-card');
  if (card && typeof card.showModal === 'function') {
    const address = card.querySelector('#contact-address');
    const copy = card.querySelector('.copy-mail');
    const status = card.querySelector('.copy-status');
    const setCopied = value => {
      copy.querySelector('use').setAttribute('href', value ? '#check' : '#copy');
      bind(copy.querySelector('span'), value ? 'Copied' : 'Copy', value ? '已复制' : '复制');
      bind(copy, value ? 'Email address copied' : 'Copy email address', value ? '邮箱地址已复制' : '复制邮箱地址', 'aria-label');
    };
    let owner, restore;
    document.querySelectorAll('[data-contact]').forEach(trigger => {
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls',card.id);
      trigger.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        owner = trigger;
        setMenu(false);
        card.showModal();
      });
    });
    card.querySelector('.mail-close').addEventListener('click', () => card.close());
    card.addEventListener('click', event => {
      if (event.target === card) card.close();
    });
    card.addEventListener('close', () => {
      clearTimeout(restore);
      setCopied(false);
      status.textContent = '';
      if (owner) owner.focus({preventScroll:true});
    });
    copy.addEventListener('click', async () => {
      clearTimeout(restore);
      try {
        await navigator.clipboard.writeText(address.textContent.trim());
        if (!card.open) return;
        setCopied(true);
        status.textContent = choose('Email address copied.', '邮箱地址已复制。');
        restore = setTimeout(() => {setCopied(false);status.textContent = '';},2800);
      } catch (_) {
        // Select the real address if the browser disallows clipboard writes.
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(address);
        selection.removeAllRanges(); selection.addRange(range);
        status.textContent = choose('Address selected. Use Copy on your device.', '已选中邮箱地址，请使用设备的复制功能。');
      }
    });
  }

  const links = [...nav.querySelectorAll('[data-section]')];
  const sections = [...links.map(a => document.getElementById(a.dataset.section)), document.querySelector('#background')];
  let scrollFrame = 0;
  function updateNav() {
    scrollFrame = 0;
    bar.classList.toggle('scrolled',scrollY > 2);
    let current = 0;
    sections.forEach((section,i) => {
      if (section.getBoundingClientRect().top <= bar.offsetHeight + 68) current = i;
    });
    links.forEach((link,i) => {
      if (i === current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    more.classList.toggle('current',current === links.length);
  }
  function queueNav() {if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNav);}
  window.addEventListener('scroll',queueNav,{passive:true});
  window.addEventListener('resize',queueNav);
  window.addEventListener('profile-language',queueNav);
  window.addEventListener('catalog-ready',() => {
    queueNav();
    if (!location.hash || visited) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) requestAnimationFrame(() => target.scrollIntoView({behavior:'instant'}));
  });
  let visited = false;
  ['wheel','pointerdown','keydown','touchstart'].forEach(type => window.addEventListener(type,() => {visited = true;},{once:true,passive:true}));
  updateNav();

  function themeState() {
    const night = root.dataset.theme === 'night';
    const hint = 'Switch to ' + (night ? 'day' : 'night') + ' view';
    const zh = night ? '切换到日间模式' : '切换到夜间模式';
    bind(theme, hint, zh, 'aria-label');
    bind(theme, hint, zh, 'title');
    document.querySelector('meta[name="theme-color"]').content = night ? '#001029' : '#f6f0e9';
    root.classList.add(night ? 'night-loaded' : 'day-loaded');
  }
  function changeTheme() {
    root.dataset.theme = root.dataset.theme === 'night' ? 'day' : 'night';
    store('yy-theme',root.dataset.theme);
    themeState();
  }
  themeState();
  theme.addEventListener('click',changeTheme);
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('transitions')));

  if ('IntersectionObserver' in window && !reduced.matches && root.dataset.paused !== 'true') {
    const sketches = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('revealed');
        sketches.unobserve(entry.target);
      });
    },{rootMargin:'0px 0px 32px 0px'});
    document.querySelectorAll('.focus-item').forEach(el => sketches.observe(el));
  }

  /* Faint drifting flecks in the engraved current, with ripples at a pointer.
     Coordinates are relative to the 1923×818 print, not to the viewport. */
  const ctx = canvas.getContext('2d');
  if (!ctx) {pause.hidden = true;return;}
  const inkWidth = 1923, inkHeight = 818;
  let frame = 0, visible = true, last = 0, elapsed = 0, lastRipple = 0;
  const ripples = [];
  const flecks = [];
  const strokes = [
    [939,507,1202,579,1540,546], [1065,535,1226,578,1516,560],
    [921,611,1362,559,1583,535], [1098,630,1402,615,1800,501],
    [1072,673,1263,617,1687,595], [1213,699,1300,649,1551,633],
    [1407,698,1537,642,1736,630], [1632,555,1712,551,1810,527]
  ];
  let seed = 54321;
  function random() {seed=(seed*16807)%2147483647;return seed/2147483647;}
  for (let i=0;i<95;i++) {
    flecks.push({path:strokes[i%strokes.length],t:random(),offset:random()*18-9,
      rate:.009+random()*.014, length:2+random()*9,phase:random()*6.28});
  }
  function running() {
    return visible && !document.hidden && !reduced.matches && root.dataset.paused !== 'true';
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1.7,devicePixelRatio || 1);
    canvas.width = Math.max(1,Math.round(rect.width*ratio));
    canvas.height = Math.max(1,Math.round(rect.height*ratio));
    ctx.setTransform(canvas.width/inkWidth,0,0,canvas.height/inkHeight,0,0);
  }
  const along = (a,b,c,t) => (1-t)*(1-t)*a+2*t*(1-t)*b+t*t*c;
  function draw(time) {
    if (!running()) {frame=0;return;}
    frame=requestAnimationFrame(draw);
    if (time-last<40) return;
    elapsed += Math.min(70,time-last)*.001; last=time;
    ctx.clearRect(0,0,inkWidth,inkHeight);
    const night = root.dataset.theme === 'night';
    ctx.fillStyle = night ? '#9cd8ff' : '#fffaf2';
    flecks.forEach(s => {
      const t = (s.t + elapsed*s.rate)%1;
      const [ax,ay,bx,by,cx,cy] = s.path;
      const x=along(ax,bx,cx,t), y=along(ay,by,cy,t)+s.offset;
      const wave=0.5+0.5*Math.sin(elapsed*1.38+s.phase);
      ctx.globalAlpha = Math.sin(t*Math.PI)*(.08+wave*wave*.78);
      ctx.beginPath();ctx.ellipse(x,y,s.length*wave+1,.85,-.1,0,Math.PI*2);ctx.fill();
    });
    ctx.lineCap='round';
    ctx.strokeStyle=night?'#d7edff':'#fffdf8';
    for (let i=ripples.length-1;i>=0;i--) {
      const ring = ripples[i], age=(time-ring.time)/1550;
      if (age>1.3) {ripples.splice(i,1);continue;}
      for(let k=0;k<3;k++){
        const t=age-k*.12;
        if(t<0||t>1) continue;
        const radius=(1-(1-t)**2)*ring.radius;
        ctx.globalAlpha=(1-t)*.9;
        ctx.lineWidth=2.8-1.9*t;
        ctx.beginPath();ctx.ellipse(ring.x,ring.y,radius,.31*radius,-.095,0,Math.PI*2);ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  }
  function motionState() {
    const paused = root.dataset.paused === 'true';
    const hint = paused ? 'Play river animation' : 'Pause river animation';
    const zh = paused ? '播放江面动画' : '暂停江面动画';
    bind(pause, hint, zh, 'aria-label');
    bind(pause, hint, zh, 'title');
    if (running()) {
      if (!frame) {last = performance.now();frame=requestAnimationFrame(draw);}
    } else {
      cancelAnimationFrame(frame);frame=0;
      ripples.length=0;
      ctx.clearRect(0,0,inkWidth,inkHeight);
    }
  }
  pause.addEventListener('click',() => {
    root.dataset.paused = String(root.dataset.paused !== 'true');
    store('yy-motion',root.dataset.paused === 'true' ? 'paused' : 'playing');
    motionState();
  });
  function point(event) {
    const b=canvas.getBoundingClientRect();
    return {x:(event.clientX-b.left)*inkWidth/b.width,y:(event.clientY-b.top)*inkHeight/b.height};
  }
  function nearSun(p) {return Math.hypot(p.x-1742,p.y-80)<56;}
  function overWater(p) {
    return p.x>1030 && p.x<1700 && p.y>556 && p.y<665 ||
      p.x>840 && p.x<1020 && p.y>525 && p.y<616 ||
      p.x>1690 && p.x<1845 && p.y>485 && p.y<570;
  }
  function ripple(event,click) {
    const p=point(event);
    if (!click) cover.classList.toggle('over-sun',nearSun(p));
    if (event.target.closest('a, button, .identity')) return;
    if (click && nearSun(p)) {changeTheme();return;}
    if(!running() || !overWater(p))return;
    const time=performance.now();
    if (!click && time-lastRipple < 220) return;
    lastRipple=time;
    ripples.push({...p,time,radius:click?95:55});
    if(ripples.length>7)ripples.shift();
  }
  cover.addEventListener('pointermove',e => {if(e.pointerType !== 'touch')ripple(e,false);},{passive:true});
  cover.addEventListener('pointerleave',()=>cover.classList.remove('over-sun'));
  cover.addEventListener('click',e=>ripple(e,true));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;motionState();}).observe(landscape);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize',resize);
  resize(); motionState();
  reduced.addEventListener('change',motionState);
  document.addEventListener('visibilitychange',motionState);
})();
