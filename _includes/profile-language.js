/* Localize interface copy in place. Keep the paper data and live controls intact. */
(() => {
  'use strict';
  const root = document.documentElement;
  const toggle = document.querySelector('.language-select');
  const choose = (en, zh) => root.lang === 'zh-CN' ? zh : en;
  const labels = new WeakMap();

  function paint(el, attribute, pair) {
    const value = choose(...pair);
    if (attribute) el.setAttribute(attribute, value);
    // A text label may be followed by an SVG, time or other live content.
    else if (el.firstChild?.nodeType === Node.TEXT_NODE) el.firstChild.data = value;
    else el.prepend(document.createTextNode(value));
  }
  function bind(el, en, zh, attribute = '') {
    if (!labels.has(el)) {
      labels.set(el, new Map());
      el.setAttribute('data-localized', '');
    }
    const pair = [en, zh];
    labels.get(el).set(attribute, pair);
    paint(el, attribute, pair);
    return el;
  }
  window.profileLocale = {choose, bind};

  // Store translations only on marked nodes. Detached archive rows can be
  // garbage-collected, and switching language never changes a title or DOI.
  for (const attr of ['', 'aria-label', 'alt', 'placeholder', 'title']) {
    const key = attr ? 'data-zh-' + attr : 'data-zh';
    for (const el of document.querySelectorAll('[' + key + ']')) {
      bind(el, attr ? el.getAttribute(attr) : el.firstChild?.data || '', el.getAttribute(key), attr);
    }
  }
  bind(document.querySelector('title'), document.title, '姚瑶 · 重庆大学 | 个人主页');
  const description = document.querySelector('meta[name="description"]');
  bind(description, description.content, '姚瑶，重庆大学管理科学与房地产学院副教授。研究方向包括城市洪涝预测与应急决策、供应链韧性、城市治理与基础设施更新。', 'content');
  const explicit = new URLSearchParams(location.search).has('lang');
  if (explicit) {
    for (const a of document.querySelectorAll('a[href^="/#"]')) a.setAttribute('href', a.hash);
    document.querySelector('.topbar .wordmark').setAttribute('href', '#about-me');
  }
  function viewportAnchor() {
    const y = document.querySelector('.topbar').offsetHeight + 12;
    const landmarks = document.querySelectorAll(
      'main section[id], .focus-item, .news-item, .library-tools, #formal-publications summary, .scholar-list li, .story p, footer'
    );
    let anchor;
    for (const el of landmarks) {
      const rect = el.getBoundingClientRect();
      if (rect.height && rect.top <= y && rect.bottom > y) anchor = el;
    }
    return anchor;
  }
  toggle.addEventListener('click', () => {
    const anchor = viewportAnchor();
    const top = anchor?.getBoundingClientRect().top;
    const language = choose('zh', 'en');
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    try { localStorage.setItem('yy-language', language); } catch (_) {}
    if (explicit) {
      const url = new URL(location.href);
      url.searchParams.set('lang', language);
      history.replaceState(history.state, '', url);
    }
    for (const el of document.querySelectorAll('[data-localized]')) {
      labels.get(el)?.forEach((pair, attr) => paint(el, attr, pair));
    }
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      const offset = Math.max(top, -rect.height + 80);
      window.scrollBy({top:rect.top - offset, behavior:'instant'});
    }
    window.dispatchEvent(new Event('profile-language'));
  });
})();
