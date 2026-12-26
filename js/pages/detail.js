/** 详情页：地图、时间账本、分段交通切换、补救建议、推荐分、途经点导出 */
import {
  MODE_LABEL, inServiceArea, CITY
} from '../data/anchors.js';
import * as geo from '../geo.js';
import * as store from '../store.js';
import * as view from '../view.js';
import * as planner from '../planner.js';
import * as mapLayer from '../map.js';
import {
  esc, icon, toast, openModal, closeModal, bindModalCloseButtons, copyText
} from '../ui.js';

export function renderDetail(root, uid) {
  let destroyed = false;
  const snap = store.loadPlanSnapshot();
  let session = snap ? planner.restorePlanSession(snap) : null;
  let route = session ? session.routes.find(r => r.uid === uid) : null;

  if (!session || !route) {
    root.innerHTML = `
      <main class="page results-page">
        <div class="card empty-card notfound-card">
          <span class="empty-mark">${icon('route', 30)}</span>
          <h1>没有找到这条方案</h1>
          <p>可能是浏览记录被清理了，或者这份方案来自上一次规划。回到起点重新生成一组就行了。</p>
          <div class="empty-actions">
            <a class="btn btn-primary" href="#/">${icon('arrowLeft', 17)} 重新规划</a>
            <a class="btn btn-ghost" href="#/results">回方案列表</a>
          </div>
        </div>
      </main>`;
    return function cleanup() {};
  }

  const ui = { expandedIdx: -1, switchingIdx: -1, activeMarkerId: -1 };
  let mapCtrl = null;
  let mapReady = false;
  let copyResetTimer = null;

  function markersData() {
    return view.markersOf(route);
  }

  function exportPoints() {
    const pts = [
      { name: route.params.start.name, lng: route.params.start.lng, lat: route.params.start.lat, tag: '起点' },
      ...route.anchors.map((a, i) => ({
        name: a.full || a.name, lng: a.lng, lat: a.lat, tag: `第 ${i + 1} 站`
      })),
      { name: route.params.start.name, lng: route.params.start.lng, lat: route.params.start.lat, tag: '回到起点' }
    ];
    return pts;
  }

  const initialVm = view.detailVM(route, ui);
  root.innerHTML = `
  <main class="page detail-page">
    <nav class="crumbs" aria-label="面包屑">
      <a href="#/results" class="crumb-back">${icon('arrowLeft', 16)} 返回方案列表</a>
      <span class="crumb-sep">/</span>
      <span>${esc(route.title)}</span>
    </nav>

    <div id="detail-top"></div>

    <div class="detail-layout">
      <aside class="detail-side">
        <section class="card map-card">
          <div class="map-card-head">
            <div>
              <p class="section-kicker">路线地图</p>
              <h2>${route.anchors.length} 个候选点，绕回「${esc(shortName(route.params.start.name))}」</h2>
            </div>
            <span class="map-mode-chip" id="map-mode-chip">加载中</span>
          </div>
          <div class="route-map-wrap">
            <div id="route-map" class="route-map" aria-label="路线地图">
              <div class="map-loading"><span class="spinner"></span>正在准备地图…</div>
            </div>
          </div>
          <div id="marker-banner" class="marker-banner" hidden></div>
          <div class="map-legend" aria-hidden="true">
            <span><i class="legend-pin start">起</i>起点 / 终点</span>
            <span><i class="legend-dot walk"></i>步行</span>
            <span><i class="legend-dot bike"></i>骑行</span>
            <span><i class="legend-dot transit"></i>公交</span>
          </div>
          <p class="map-note" id="map-note">${esc(initialVm.mapNote)}</p>
        </section>

        <section class="card export-card">
          <p class="section-kicker">带去高德</p>
          <h2>把这一圈搬到高德地图</h2>
          <p class="export-copy">高德打开后会按最快路线重新算一遍，顺序和用时会和这里略有差异；这里把全部途经点带经纬度给你，不用在高德一个个搜。</p>
          <button type="button" class="btn btn-primary btn-block" id="btn-copy-export">${icon('copy', 17)} <span>复制全部途经点</span></button>
          <button type="button" class="text-link text-left" id="btn-open-export">查看全部途经点与说明 ${icon('arrowRight', 14)}</button>
        </section>
      </aside>

      <div class="detail-main">
        <div id="ledger-slot"></div>
        <div id="remedy-slot"></div>

        <section class="card legs-card">
          <div class="card-head-row">
            <div>
              <p class="section-kicker">分段交通</p>
              <h2>每一段都能单独改</h2>
            </div>
            <button type="button" class="text-link" id="btn-restore-rec" hidden>恢复原推荐 ${icon('refresh', 14)}</button>
          </div>
          <p class="card-lead">推荐方式是生成时算好的；改成步行 / 骑行 / 公交后会重新取路线和用时，并重算推荐分。短到不适合骑行或公交的分段会置灰并写明原因。</p>
          <div id="legs-list"></div>
        </section>

        <div id="score-slot"></div>

        <section class="card stops-card" id="stops-card"></section>

        <div class="detail-foot-actions">
          <a class="btn btn-ghost" href="#/results">${icon('arrowLeft', 16)} 返回方案列表</a>
          <a class="btn btn-ghost" href="#/">换一组条件</a>
        </div>
      </div>
    </div>
  </main>`;

  function shortName(name) {
    const s = String(name || '起点');
    const idx = s.indexOf('（');
    return idx > 0 ? s.slice(0, idx) : s;
  }

  function renderTop(vm) {
    const slot = root.querySelector('#detail-top');
    if (!slot) return;
    slot.innerHTML = `
    <header class="detail-head">
      <div class="detail-head-main">
        <div class="detail-badges">
          <span class="rank-badge">${vm.rank === 1 ? 'NO.1' : 'NO.' + vm.rank}</span>
          ${vm.adjusted ? '<span class="adjust-flag">已改交通</span>' : ''}
          <span class="card-source source-${vm.sourceKind}"><i></i>${esc(vm.sourceBadge)}</span>
        </div>
        <h1>${esc(vm.title)}</h1>
        <p class="page-sub">${esc(vm.desc)}</p>
        ${vm.hasTags ? `<div class="tag-row">${vm.tags.map(t => `<span class="tag-pill" style="background:${esc(t.color)}1c;color:${esc(t.color)}">${esc(t.name)}</span>`).join('')}</div>` : ''}
      </div>
      <div class="detail-score-badge" aria-label="推荐分 ${vm.score}">
        <span class="score-num">${vm.score}</span>
        <span class="score-label">推荐分 / 100</span>
      </div>
    </header>`;
  }

  function renderLedger(vm) {
    const slot = root.querySelector('#ledger-slot');
    if (!slot) return;
    const L = vm.ledger;
    const pct = Math.max(4, Math.min(100, Math.round(L.travelMin / Math.max(1, vm.budget) * 100)));
    slot.innerHTML = `
    <section class="card ledger-card">
      <div class="card-head-row">
        <div>
          <p class="section-kicker">时间账本</p>
          <h2>纯移动 ${L.travelMin} 分钟</h2>
        </div>
        <span class="budget-state ${L.over ? 'over' : 'ok'}">${esc(L.over ? `超预算 ${-L.slack} 分钟` : `预算内 · 余 ${L.slack} 分钟`)}</span>
      </div>
      <div class="ledger-bar-row">
        <span>0</span>
        <div class="ledger-bar${L.over ? ' over' : ''}"><i style="width:${pct}%"></i></div>
        <span>预算 ${vm.budget} 分钟</span>
      </div>
      <p class="ledger-hint${L.over ? ' over' : ''}">${esc(L.slackHint)}</p>

      <div class="ledger-rows">
        ${L.rows.map(r => `
          <div class="ledger-row">
            <span class="ledger-dot ${r.mode}"></span>
            <span class="ledger-label">${esc(r.label)}</span>
            <strong>${esc(r.durationText)}</strong>
            <small>${esc(r.kmText)}</small>
          </div>`).join('')}
        <div class="ledger-row total">
          <span class="ledger-label">合计纯移动</span>
          <strong>${L.travelMin} 分钟</strong>
          <small>${esc(L.totalKmText)}</small>
        </div>
      </div>

      <div class="source-box source-${L.sourceKind}">
        <strong>${esc(L.sourceLabel)}</strong>
        <p>${esc(L.sourceNote)}</p>
      </div>
    </section>`;
  }

  function renderRemedy(vm) {
    const slot = root.querySelector('#remedy-slot');
    if (!slot) return;
    if (!vm.hasRemedies) {
      slot.innerHTML = '';
      return;
    }
    slot.innerHTML = `
    <section class="card remedy-card">
      <div class="card-head-row">
        <div>
          <p class="section-kicker">超预算补救</p>
          <h2>改哪一段最省？</h2>
        </div>
        <span class="budget-state over">超 ${-vm.ledger.slack} 分钟</span>
      </div>
      <p class="card-lead">现在的纯移动时间超出预算；下面几种改法按预计节省排序，点一下就会重新算路与用时（实际以切换后的结果为准）：</p>
      <div class="remedy-list">
        ${vm.remedies.map(r => `
          <button type="button" class="remedy-item" data-remedy-i="${r.i}" data-remedy-mode="${esc(r.mode)}"${ui.switchingIdx >= 0 ? ' disabled' : ''}>
            <span class="remedy-main"><strong>${esc(r.label)}</strong><small>${esc(r.saveText)}</small></span>
            <span class="remedy-go">${ui.switchingIdx >= 0 ? '<span class="mini-spinner"></span>' : icon('arrowRight', 17)}</span>
          </button>`).join('')}
      </div>
    </section>`;
  }

  function renderLegs(vm) {
    const slot = root.querySelector('#legs-list');
    if (!slot) return;
    slot.innerHTML = `<div class="leg-list">${vm.legs.map(leg => `
      <div class="leg-item${leg.expanded ? ' expanded' : ''}">
        <button type="button" class="leg-summary" data-leg-toggle="${leg.i}" aria-expanded="${leg.expanded}">
          <span class="leg-index">${leg.n}</span>
          <span class="leg-main">
            <span class="leg-route">${esc(shortName(leg.fromName))} <i>→</i> ${esc(shortName(leg.toName))}</span>
            <span class="leg-meta">
              <span class="mode-pill mode-${leg.mode}">${esc(leg.modeLabel)}</span>
              <span>${esc(leg.durationText)}</span>
              <span>${esc(leg.kmText)}</span>
              ${!leg.isRec ? `<span class="rec-hint">推荐${esc(leg.recModeLabel)}</span>` : ''}
            </span>
          </span>
          <span class="leg-chevron">${icon('chevronDown', 18)}</span>
        </button>
        ${leg.expanded ? `
        <div class="leg-expand">
          ${leg.transitText ? `<p class="transit-line">${esc(leg.transitText)}</p>` : ''}
          <p class="leg-expand-label">这一段改成：${leg.switching ? '<span class="mini-spinner"></span> 正在重新算路…' : ''}</p>
          <div class="mode-options" role="group" aria-label="第 ${leg.n} 段交通方式">
            ${leg.options.map(o => `
              <button type="button" class="mode-opt${o.active ? ' active' : ''}" data-leg-mode="${o.mode}" data-leg-index="${leg.i}"
                ${o.disabled || ui.switchingIdx >= 0 ? 'disabled' : ''} ${o.active ? 'aria-pressed="true"' : ''} title="${esc(o.reason || '')}">
                <span class="mode-opt-top"><span class="mode-dot" style="background:${o.color}"></span><span>${o.label}</span></span>
                ${o.disabled ? `<small>${esc(o.reason)}</small>` : ''}
              </button>`).join('')}
          </div>
          <p class="leg-source">本段用时：${esc(leg.sourceLabel)} · ${leg.isRec ? '和原推荐方式一致' : '已改过，可以改回原推荐'}</p>
        </div>` : ''}
      </div>`).join('')}</div>`;
  }

  function renderScore(vm) {
    const slot = root.querySelector('#score-slot');
    if (!slot) return;
    slot.innerHTML = `
    <section class="card score-card">
      <div class="card-head-row">
        <div>
          <p class="section-kicker">推荐分</p>
          <h2>${vm.score} 分是怎么来的</h2>
        </div>
        <a class="text-link" href="#/method/score">完整口径 ${icon('arrowRight', 14)}</a>
      </div>
      <div class="score-parts">
        ${vm.scoreParts.map(p => `
          <details class="score-part">
            <summary>
              <span class="score-part-name">${esc(p.label)}<small>权重 ${esc(p.weightText)}</small></span>
              <span class="score-part-bar"><i style="width:${p.barWidth}%"></i></span>
              <strong>${p.value}</strong>
            </summary>
            <p>${esc(p.desc)} · 加权贡献 = ${p.value} × ${esc(p.weightText)}</p>
          </details>`).join('')}
      </div>
    </section>`;
  }

  function renderStops(vm) {
    const slot = root.querySelector('#stops-card');
    if (!slot) return;
    slot.innerHTML = `
    <div class="card-head-row">
      <div>
        <p class="section-kicker">候选点清单</p>
        <h2>这一圈会经过</h2>
      </div>
      <span class="mini-note">${esc(vm.stopCountText)}</span>
    </div>
    <ol class="stops-list">
      ${vm.stops.map(s => `
        <li>
          <span class="stop-n">${s.n}</span>
          <div class="stop-copy">
            <strong>${esc(s.name)}</strong>
            <p>${esc(s.desc)}</p>
            <div class="tag-row">${s.tags.map(t => `<span class="tag-pill" style="background:${esc(t.color)}1c;color:${esc(t.color)}">${esc(t.name)}</span>`).join('')}</div>
          </div>
        </li>`).join('')}
    </ol>
    <p class="stops-note">纯移动之外剩下的时间都可以拿来停留：CityTrip 不替你决定每个点停多久，只负责把顺序和路上时间算清楚。</p>`;
  }

  function renderMarkerBanner(vm) {
    const slot = root.querySelector('#marker-banner');
    if (!slot) return;
    const m = vm.activeMarker;
    if (!m) {
      slot.hidden = true;
      slot.innerHTML = '';
      return;
    }
    slot.hidden = false;
    slot.innerHTML = `
      <span class="marker-badge${m.id === 0 ? ' start' : ''}">${esc(m.label)}</span>
      <div class="marker-banner-copy">
        <strong>${esc(m.title)} · ${esc(m.name)}</strong>
        <small>${esc(m.desc || '')}</small>
      </div>
      <button type="button" class="icon-btn" id="btn-close-marker" aria-label="关闭地点提示">${icon('x', 16)}</button>`;
  }

  function updateMapMeta() {
    const chip = root.querySelector('#map-mode-chip');
    if (!chip) return;
    if (!mapReady) {
      chip.textContent = '加载中';
      chip.className = 'map-mode-chip loading';
    } else if (mapCtrl && mapCtrl.mode === 'live') {
      chip.textContent = '高德底图';
      chip.className = 'map-mode-chip live';
    } else {
      chip.textContent = '示意地图';
      chip.className = 'map-mode-chip fallback';
    }
  }

  function refresh(opts = {}) {
    const vm = view.detailVM(route, ui);
    renderTop(vm);
    renderLedger(vm);
    renderRemedy(vm);
    renderLegs(vm);
    renderScore(vm);
    renderStops(vm);
    renderMarkerBanner(vm);
    const note = root.querySelector('#map-note');
    if (note) note.textContent = vm.mapNote;
    const restoreBtn = root.querySelector('#btn-restore-rec');
    if (restoreBtn) restoreBtn.hidden = !route.adjusted;
    if (mapCtrl) {
      try {
        mapCtrl.render(route, vm, {
          fit: !!opts.fit,
          expandedIdx: ui.expandedIdx,
          activeMarkerId: ui.activeMarkerId
        });
      } catch (err) {
        console.warn('[citytrip] 地图更新失败', err);
      }
    }
  }

  async function initMap() {
    const container = root.querySelector('#route-map');
    if (!container) return;
    try {
      const ctrl = await mapLayer.createRouteMap(container, {
        onMarkerClick: id => {
          ui.activeMarkerId = ui.activeMarkerId === id ? -1 : id;
          refresh({ fit: false });
        }
      });
      if (destroyed) {
        try { ctrl.destroy(); } catch (e) { /* ignore */ }
        return;
      }
      mapCtrl = ctrl;
      mapReady = true;
      updateMapMeta();
      const vm = view.detailVM(route, ui);
      ctrl.render(route, vm, { fit: true, expandedIdx: ui.expandedIdx, activeMarkerId: ui.activeMarkerId });
    } catch (err) {
      if (destroyed) return;
      console.warn('[citytrip] 地图创建失败，使用示意地图：', err);
      updateMapMeta();
    }
  }

  async function switchMode(i, mode, opts = {}) {
    if (ui.switchingIdx >= 0) return;
    const leg = route.legs[i];
    if (!leg) return;
    if (leg.mode === mode) {
      ui.expandedIdx = opts.keepOpen ? i : -1;
      refresh({ fit: false });
      return;
    }
    if (!geo.modeAllowed(leg.straightKm, mode)) {
      toast('这一段太短，不适合这个交通方式');
      return;
    }
    ui.switchingIdx = i;
    ui.expandedIdx = i;
    ui.activeMarkerId = -1;
    refresh({ fit: false });
    try {
      await planner.switchLegMode(route, i, mode);
      if (destroyed) return;
      store.savePlanSnapshot(session.toJSON());
      ui.switchingIdx = -1;
      if (!opts.keepOpen) ui.expandedIdx = -1;
      refresh({ fit: false });
      if (route.legs[i].source === 'estimate') {
        toast('高德这次没返回用时，这一段已回退为均速估算');
      } else if (mode === route.legs[i].recMode) {
        toast(`第 ${i + 1} 段已改回推荐${MODE_LABEL[mode]}`);
      } else {
        toast(`第 ${i + 1} 段已改为${MODE_LABEL[mode]}`);
      }
    } catch (err) {
      if (destroyed) return;
      console.warn('[citytrip] 切换分段交通失败', err);
      ui.switchingIdx = -1;
      refresh({ fit: false });
      toast('切换没有成功，请再试一次');
    }
  }

  function restoreRecommendedAll() {
    if (ui.switchingIdx >= 0) return;
    planner.restoreRecommended(route);
    store.savePlanSnapshot(session.toJSON());
    ui.expandedIdx = -1;
    ui.activeMarkerId = -1;
    refresh({ fit: true });
    toast('已恢复原来的推荐交通方式');
  }

  async function copyAllPoints(buttonEl) {
    const text = planner.buildWaypointText(route, route.params.start.name);
    const ok = await copyText(text);
    if (!ok) {
      toast('复制没有成功，请从「查看全部途经点」里手动选择复制');
      return;
    }
    toast('已复制全部途经点，去高德粘贴路线吧');
    if (buttonEl) {
      const original = buttonEl.innerHTML;
      buttonEl.innerHTML = `${icon('check', 17)} <span>已复制到剪贴板</span>`;
      if (copyResetTimer) clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        if (!destroyed && document.body.contains(buttonEl)) buttonEl.innerHTML = original;
      }, 2200);
    }
  }

  function openExportModal() {
    const pts = exportPoints();
    const count = pts.length;
    openModal(`
      <div class="modal-box export-box" role="dialog" aria-modal="true" aria-labelledby="export-title">
        <div class="modal-head">
          <div>
            <p class="section-kicker">带去高德</p>
            <h2 id="export-title">全部途经点与说明</h2>
          </div>
          <button type="button" class="icon-btn modal-close" data-close-modal aria-label="关闭">${icon('x', 20)}</button>
        </div>
        <div class="export-warning">
          ${icon('info', 18)}
          <p>高德打开后会按最快路线重新规划，顺序和用时会和这里略有不同；高德对步行 / 骑行的途经点数量有限制，如果一次导不进去，可以按顺序分段导航。复制下面全部 ${count} 个点，粘贴到高德地图的途经点即可。</p>
        </div>
        <ol class="export-points">
          ${pts.map((p, idx) => `
            <li>
              <span class="export-n">${idx + 1}</span>
              <div><strong>${esc(p.name)}</strong><small>${esc(p.tag)} · ${Number(p.lng).toFixed(6)}, ${Number(p.lat).toFixed(6)}</small></div>
            </li>`).join('')}
        </ol>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-close-modal>关闭</button>
          <button type="button" class="btn btn-primary" id="export-modal-copy">${icon('copy', 16)} 复制全部 ${count} 个点</button>
        </div>
      </div>`, { onClose: () => {} });
    bindModalCloseButtons();
    const btn = document.querySelector('#export-modal-copy');
    if (btn) {
      btn.addEventListener('click', async () => {
        const ok = await copyText(planner.buildWaypointText(route, route.params.start.name));
        if (ok) {
          toast('已复制全部途经点');
          btn.innerHTML = `${icon('check', 16)} 已复制`;
          setTimeout(() => { if (btn && document.body.contains(btn)) btn.innerHTML = `${icon('copy', 16)} 复制全部 ${count} 个点`; }, 2000);
        } else {
          toast('复制没有成功，请长按下面的文字手动复制');
        }
      });
    }
  }

  /* ---------- 事件绑定（容器级委托；重绘内部 HTML 不会丢） ---------- */
  root.querySelector('#legs-list').addEventListener('click', e => {
    if (ui.switchingIdx >= 0) return;
    const toggle = e.target.closest('[data-leg-toggle]');
    if (toggle) {
      const i = Number(toggle.dataset.legToggle);
      ui.expandedIdx = ui.expandedIdx === i ? -1 : i;
      refresh({ fit: false });
      return;
    }
    const modeBtn = e.target.closest('[data-leg-mode]');
    if (modeBtn && !modeBtn.disabled) {
      const i = Number(modeBtn.dataset.legIndex);
      const mode = modeBtn.dataset.legMode;
      switchMode(i, mode, { keepOpen: false });
    }
  });

  root.querySelector('#legs-list').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const modeBtn = e.target.closest('[data-leg-mode]');
    if (modeBtn && !modeBtn.disabled) {
      e.preventDefault();
      modeBtn.click();
    }
  });

  root.querySelector('#remedy-slot').addEventListener('click', e => {
    const btn = e.target.closest('[data-remedy-i]');
    if (!btn || btn.disabled) return;
    switchMode(Number(btn.dataset.remedyI), btn.dataset.remedyMode, { keepOpen: false });
  });

  root.querySelector('#marker-banner').addEventListener('click', e => {
    if (e.target.closest('#btn-close-marker')) {
      ui.activeMarkerId = -1;
      refresh({ fit: false });
    }
  });

  const restoreBtnEl = root.querySelector('#btn-restore-rec');
  if (restoreBtnEl) restoreBtnEl.addEventListener('click', restoreRecommendedAll);

  const copyBtn = root.querySelector('#btn-copy-export');
  if (copyBtn) copyBtn.addEventListener('click', () => copyAllPoints(copyBtn));
  const openExportBtn = root.querySelector('#btn-open-export');
  if (openExportBtn) openExportBtn.addEventListener('click', openExportModal);

  // 首次渲染
  refresh({ fit: false });
  initMap();

  return function cleanup() {
    destroyed = true;
    if (copyResetTimer) clearTimeout(copyResetTimer);
    if (mapCtrl) {
      try { mapCtrl.destroy(); } catch (e) { /* ignore */ }
      mapCtrl = null;
    }
    closeModal();
  };
}
