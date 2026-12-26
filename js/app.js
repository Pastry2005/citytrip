/** 应用入口：初始化高德代理配置、渲染顶部栏、哈希路由 */
import * as amap from './amap.js';
import {
  brandMark, icon, closeModal, modeInfo
} from './ui.js';
import { renderHome } from './pages/home.js';
import { renderResults } from './pages/results.js';
import { renderDetail } from './pages/detail.js';
import { renderMethod } from './pages/method.js';

const app = document.getElementById('app');
let viewEl = null;
let cleanupCurrent = null;
let currentRouteKey = '';

function renderShell() {
  app.innerHTML = `
  <header class="site-header">
    <div class="site-header-inner">
      <a class="brand" href="#/" aria-label="漫游志 CityTrip 首页">
        ${brandMark()}
        <span class="brand-text"><strong>漫游志</strong><small>CityTrip</small></span>
      </a>
      <nav class="site-nav" aria-label="主导航">
        <a class="nav-link" href="#/method/score" data-nav-method>口径说明</a>
        <span class="header-status" id="header-status"><i></i><span>演示模式</span></span>
      </nav>
    </div>
  </header>
  <div id="view"></div>`;
  viewEl = document.getElementById('view');
  updateHeaderStatus();
}

function updateHeaderStatus() {
  const el = document.getElementById('header-status');
  if (!el) return;
  const info = modeInfo();
  el.className = 'header-status ' + (info.live ? 'live' : 'demo');
  el.innerHTML = `<i></i><span>${info.live ? '高德算路' : '演示模式'}</span>`;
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
        <h3>页面加载出了点问题</h3>
        <p>${String((err && err.message) || err || '未知错误').replace(/</g, '&lt;')}</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" id="fatal-reload">${icon('refresh', 16)} 重新加载</button>
          <a class="btn btn-ghost" href="#/">回首页</a>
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

async function boot() {
  // 先读取 Worker 配置（不阻塞太久；失败自动演示模式），再渲染页面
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
}

boot();
