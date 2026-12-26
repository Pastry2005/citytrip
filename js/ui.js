/** 共享 UI 小工具：转义、图标、toast、modal、复制、状态胶囊 */
import { CITY } from './data/anchors.js';
import * as amap from './amap.js';
import { L } from './i18n.js';

export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ICONS = {
  pin: '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/>',
  arrowLeft: '<path d="m15 18-6-6 6-6"/>',
  arrowRight: '<path d="m9 18 6-6-6-6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H14a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h5.5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-1.6 5.4"/><path d="M20 4v7h-7"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="m10 21 2.5-6-2-2 1-5 3 1.5 2 2.5"/><path d="m8.5 12 2-2.5"/>',
  bike: '<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17 9 9h5l4 8M9 9l2.5 8M14 9l-2-3h-2"/>',
  bus: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18v2M16 18v2"/><circle cx="8.5" cy="14.5" r=".8"/><circle cx="15.5" cy="14.5" r=".8"/>'
};

export function icon(name, size = 18, extraClass = '') {
  const body = ICONS[name] || '';
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function brandMark(extraClass = '') {
  return `<span class="brand-mark ${extraClass}" aria-hidden="true">${esc(CITY.pinChar || '漫')}</span>`;
}

/* ---------- toast ---------- */
let toastTimer = null;
export function toast(message, duration = 2200) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  if (toastTimer) clearTimeout(toastTimer);
  root.innerHTML = `<div class="toast" role="status">${esc(message)}</div>`;
  requestAnimationFrame(() => {
    const el = root.querySelector('.toast');
    if (el) el.classList.add('show');
  });
  toastTimer = setTimeout(() => {
    const el = root.querySelector('.toast');
    if (el) el.classList.remove('show');
    setTimeout(() => { if (root.querySelector('.toast') === el) root.innerHTML = ''; }, 260);
  }, duration);
}

/* ---------- modal ---------- */
let activeModal = null;

export function closeModal() {
  if (!activeModal) return;
  const m = activeModal;
  activeModal = null;
  document.removeEventListener('keydown', m.onKey);
  document.body.classList.remove('modal-open');
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  if (m.onClose) {
    try { m.onClose(); } catch (e) { /* ignore */ }
  }
}

export function openModal(innerHtml, options = {}) {
  if (activeModal) closeModal();
  const root = document.getElementById('modal-root');
  if (!root) return null;
  root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>${innerHtml}</div>`;
  document.body.classList.add('modal-open');
  const box = root.querySelector('.modal-box');
  const onKey = e => { if (e.key === 'Escape') closeModal(); };
  document.addEventListener('keydown', onKey);
  const backdrop = root.querySelector('[data-modal-backdrop]');
  const onClick = e => {
    if (e.target === backdrop) closeModal();
  };
  backdrop.addEventListener('click', onClick);
  activeModal = {
    root, box,
    onKey,
    onClose: options.onClose || null
  };
  if (box) {
    box.setAttribute('tabindex', '-1');
    requestAnimationFrame(() => { try { box.focus({ preventScroll: true }); } catch (e) { /* ignore */ } });
  }
  return { close: closeModal, box };
}

export function bindModalCloseButtons() {
  document.querySelectorAll('#modal-root [data-close-modal]').forEach(btn => {
    btn.addEventListener('click', closeModal);
  });
}

/* ---------- 复制 ---------- */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* 继续尝试兼容方案 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.left = '-1000px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

/* ---------- 状态 ---------- */
export function modeInfo() {
  const rt = amap.getRuntime();
  if (amap.hasAmapService()) {
    return {
      live: true,
      kind: 'live',
      short: L('高德算路', 'AMap routing'),
      label: L('高德算路已开启', 'AMap routing is on'),
      noticeTitle: L('高德算路已开启', 'AMap routing is on'),
      noticeText: L(
        '每段路线和用时由高德路线规划提供（骑行另含 15% 城市通行缓冲和 1.5 分钟取还车）；个别分段未成功时会回退到均速估算，并在路线和账本里标注。地图底图由高德 JS API 提供，密钥只保存在 Cloudflare 代理中。',
        'Each leg\'s path and time come from AMap route planning (cycling adds a 15% urban buffer and 1.5 min to unlock and dock). If a leg fails, it falls back to the average-speed estimate and is marked in both the route and the ledger. The map tiles come from the AMap JS API; keys are kept only in the Cloudflare proxy.'
      )
    };
  }
  const mapLive = amap.hasAmapMap();
  const unreachable = !!(rt && rt.error === 'ALL_PROXIES_UNREACHABLE');
  return {
    live: false,
    mapLive,
    kind: 'demo',
    short: L('演示模式', 'Demo mode'),
    label: L('演示模式', 'Demo mode'),
    noticeTitle: L('演示模式', 'Demo mode'),
    noticeText: mapLive
      ? L(
        '高德地图底图已连接，但路线服务尚未配置：分段用时仍按「直线距离 × 绕行系数 ÷ 均速」估算，路线形状是示意曲线。配置好高德 Web 服务 Key 后会切换为真实算路。',
        'AMap map tiles are connected, but the routing service is not configured yet: leg times are still estimated as straight-line distance × detour factor ÷ average speed, and route shapes are illustrative curves. Once the AMap Web Service key is configured, real routing takes over.'
      )
      : unreachable
        ? L(
          '当前网络无法连接任一高德代理入口（Pages 与 Worker 已自动尝试）：路线按均速公式估算，地图曲线仅为示意。网络恢复或切换网络后会自动重试，连上即切回真实路线。',
          'This network cannot reach any AMap proxy entry (Pages and Worker were both tried): routes are estimated with the average-speed formula and map curves are illustrative. The app retries automatically after the network changes or recovers.'
        )
        : L(
          '还没有配置高德路线服务：路线按均速公式估算，地图上的曲线是示意形状。配置好 Cloudflare 代理和高德 Key 后，这里会自动切换为真实路线规划。',
          'The AMap routing service is not configured yet: routes are estimated with the average-speed formula and the curves on the map are illustrative. Once the Cloudflare proxy and AMap keys are set up, real route planning switches on automatically.'
        )
  };
}

export function sourceChipHtml(kind, text) {
  return `<span class="source-chip source-${esc(kind)}"><i></i>${esc(text)}</span>`;
}
