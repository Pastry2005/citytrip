/** 应用入口：初始化高德代理配置、渲染顶部栏、哈希路由、语言切换 */
import * as amap from './amap.js';
import {
  brandMark, icon, closeModal, modeInfo
} from './ui.js';
import { renderHome } from './pages/home.js';
import { renderResults } from './pages/results.js';
import { renderDetail } from './pages/detail.js';
import { renderMethod } from './pages/method.js';
import { L, isEn, toggleLang, applyHtmlLang } from './i18n.js';
import { CITY } from './data/anchors.js';

const app = document.getElementById('app');
let viewEl = null;
let cleanupCurrent = null;
let currentRouteKey = '';

function renderShell() {
  const brandStrong = isEn() ? 'CityTrip' : '漫游志';
  const brandSmall = isEn() ? CITY.nameEn : 'CityTrip';
  app.innerHTML = `
  <header class="site-header">
    <div class="site-header-inner">
      <a class="brand" href="#/" aria-label="${L('漫游志 CityTrip 首页', 'CityTrip home')}">
        ${brandMark()}
        <span class="brand-text"><strong>${brandStrong}</strong><small>${brandSmall}</small></span>
      </a>
      <nav class="site-nav" aria-label="${L('主导航', 'Main navigation')}">
        <a class="nav-link" href="#/method/score" data-nav-method>${L('口径说明', 'How it works')}</a>
        <button type="button" class="lang-toggle" id="lang-toggle" aria-label="${L('切换到英文界面', 'Switch to Chinese')}">${isEn() ? '中文' : 'EN'}</button>
        <span class="header-status" id="header-status" role="status" aria-live="polite"><i></i><span></span></span>
      </nav>
    </div>
  </header>
  <div id="view"></div>`;
  viewEl = document.getElementById('view');
  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) langBtn.addEventListener('click', () => toggleLang());
  updateHeaderStatus();
}

function updateHeaderStatus() {
  const el = document.getElementById('header-status');
  if (!el) return;
  const info = modeInfo();
  el.className = 'header-status ' + (info.live ? 'live' : 'demo');
  el.innerHTML = `<i></i><span>${info.short}</span>`;
  el.setAttribute('title', info.label);
}

function parseHash() {
  const raw = String(location.hash || '').replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  const page = parts[0] || '';
  if (page === 'results') return { name: 'results', key: 'results' };
  if (page === 'detail') {
    const uid = decodeURIComponent(parts.slice(1).join('/') || '');
    return { name: 'detail', uid, key: 'detail/' + uid };
  }
  if (page === 'method') {
    const tab = parts[1] === 'time' ? 'time' : 'score';
    return { name: 'method', tab, key: 'method/' + tab };
  }
  return { name: 'home', key: 'home' };
}

function setTitle(name, extra) {
  if (isEn()) {
    if (name === 'results') document.title = 'Route options · CityTrip';
    else if (name === 'detail') document.title = 'Route details · CityTrip';
    else if (name === 'method') document.title = `${extra === 'time' ? 'How time is estimated' : 'How routes are scored'} · CityTrip`;
    else document.title = 'CityTrip · Xiamen loop planner';
    return;
  }
  const base = '漫游志 CityTrip';
  if (name === 'results') document.title = `方案候选 · ${base}`;
  else if (name === 'detail') document.title = `方案详情 · ${base}`;
  else if (name === 'method') document.title = `${extra === 'time' ? '时间口径' : '推荐分口径'} · ${base}`;
  else document.title = `${base} · 厦门环线规划`;
}

function showFatalError(err) {
  console.error('[citytrip] 页面渲染失败', err);
  if (viewEl) {
    viewEl.innerHTML = `
    <main class="page results-page">
      <div class="card empty-card error-card">
        <span class="empty-mark">${icon('refresh', 28)}</span>
        <h3>${L('页面加载出了点问题', 'Something went wrong while loading')}</h3>
        <p>${String((err && err.message) || err || L('未知错误', 'Unknown error')).replace(/</g, '&lt;')}</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" id="fatal-reload">${icon('refresh', 16)} ${L('重新加载', 'Reload')}</button>
          <a class="btn btn-ghost" href="#/">${L('回首页', 'Back to home')}</a>
        </div>
      </div>
    </main>`;
    const btn = document.getElementById('fatal-reload');
    if (btn) btn.addEventListener('click', () => location.reload());
  }
}

function onRoute() {
  if (cleanupCurrent) {
    try { cleanupCurrent(); } catch (e) { /* ignore */ }
    cleanupCurrent = null;
  }
  closeModal();
  const route = parseHash();
  currentRouteKey = route.key;
  setTitle(route.name, route.tab);

  const navMethod = document.querySelector('[data-nav-method]');
  if (navMethod) navMethod.classList.toggle('active', route.name === 'method');

  window.scrollTo(0, 0);

  try {
    if (route.name === 'results') {
      cleanupCurrent = renderResults(viewEl) || null;
    } else if (route.name === 'detail') {
      cleanupCurrent = renderDetail(viewEl, route.uid) || null;
    } else if (route.name === 'method') {
      cleanupCurrent = renderMethod(viewEl, route.tab) || null;
    } else {
      cleanupCurrent = renderHome(viewEl) || null;
    }
  } catch (err) {
    showFatalError(err);
  }
}

function watchProxyRecovery() {
  if (amap.hasAmapService()) return;
  let checking = false;
  const retry = async () => {
    if (checking || amap.hasAmapService()) return;
    checking = true;
    try {
      const next = await amap.initAmapRuntime(true);
      if (next && next.serviceEnabled) location.reload();
    } finally {
      checking = false;
    }
  };
  window.addEventListener('online', retry);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') retry();
  });
  setTimeout(retry, 15000);
}

async function boot() {
  applyHtmlLang();
  const bootText = document.getElementById('boot-text');
  if (bootText) bootText.textContent = L('正在准备这座城市的路线…', 'Preparing routes for this city…');
  // 并行探测所有公开代理入口（Pages 主入口 + Worker 备用入口）；全部失败时才进入演示模式
  try {
    await amap.initAmapRuntime();
  } catch (err) {
    console.warn('[citytrip] 初始化配置失败，使用演示模式', err);
  }
  if (!location.hash || location.hash === '#' || location.hash === '#/') {
    history.replaceState(null, '', location.pathname + location.search + '#/');
  }
  renderShell();
  window.addEventListener('hashchange', onRoute);
  onRoute();
  watchProxyRecovery();
}

boot();
