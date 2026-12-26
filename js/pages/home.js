/** 首页：起点、预算、偏好、交通偏好 + 起点选择弹层/地图选点 */
import {
  CITY, START_SUGGESTIONS, TAGS, TAG_COLORS, inServiceArea
} from '../data/anchors.js';
import {
  BUDGET_OPTIONS, PREF_OPTIONS
} from '../constants.js';
import { DATA_META } from '../config.js';
import * as store from '../store.js';
import * as view from '../view.js';
import * as engine from '../engine.js';
import * as amap from '../amap.js';
import * as mapLayer from '../map.js';
import {
  esc, icon, toast, openModal, closeModal, bindModalCloseButtons, modeInfo
} from '../ui.js';

export function renderHome(root) {
  let draft = store.getDraft();
  const catalog = view.startCatalogVM();
  const quickStarts = view.startOptionsVM();
  const mode = modeInfo();

  let suggestions = [];
  let suggestMode = 'hidden'; // hidden | default | search
  let activeIdx = -1;
  let searching = false;
  let searchError = '';
  let searchSeq = 0;
  let searchTimer = null;
  let geoLoading = false;
  let submitting = false;
  let sheetQuery = '';
  let destroyed = false;

  const defaultFeedback = `当前路线库覆盖${CITY.regionLabel}；起终点单程模式暂未开放，先只做回到起点的环线。`;
  let feedbackText = defaultFeedback;
  let feedbackTone = '';

  root.innerHTML = `
  <main class="page home-page">
    <section class="hero">
      <div class="hero-copy">
        <p class="hero-kicker"><span class="kicker-line"></span>${esc(CITY.eyebrow || CITY.name + ' · CITYTRIP')}</p>
        <h1>不去赶路，<br><em>去城里绕一圈。</em></h1>
        <p class="hero-lead">选一个起点，定好想走多久，再挑几个想逛的关键词。CityTrip 会把落脚点串成一条能回到原点的环线，告诉你纯走路要多久、哪些地方值得停，还能把全部途经点一次带去高德。</p>
        <div class="hero-meta">
          <span><strong>${CITY.anchorCount}</strong> 个精选落脚点</span>
          <span><strong>${CITY.startOptionCount}</strong> 个快捷出发点</span>
          <span><strong>${BUDGET_OPTIONS.length}</strong> 档时间预算</span>
          <span><strong>${TAGS.length}</strong> 类偏好标签</span>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <svg viewBox="0 0 420 300" class="hero-route-svg">
          <path d="M58 210 C38 128 125 54 218 78 C304 100 368 54 356 134 C344 212 250 254 166 232 C118 220 85 245 58 210Z" fill="none" stroke="#d8cebb" stroke-width="2.5" stroke-dasharray="2 10" stroke-linecap="round"/>
          <path d="M58 210 C95 160 160 142 214 164 C268 186 316 148 338 116" fill="none" stroke="#df603d" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="58" cy="210" r="15" fill="#2b3a35" stroke="#fffdf8" stroke-width="3"/>
          <text x="58" y="215" text-anchor="middle" fill="#fffdf8" font-size="12" font-weight="700">起</text>
          <circle cx="150" cy="152" r="13" fill="#df603d" stroke="#fffdf8" stroke-width="3"/>
          <text x="150" y="157" text-anchor="middle" fill="#fffdf8" font-size="12" font-weight="700">1</text>
          <circle cx="258" cy="175" r="13" fill="#2c8d87" stroke="#fffdf8" stroke-width="3"/>
          <text x="258" y="180" text-anchor="middle" fill="#fffdf8" font-size="12" font-weight="700">2</text>
          <circle cx="338" cy="116" r="13" fill="#6b63ab" stroke="#fffdf8" stroke-width="3"/>
          <text x="338" y="121" text-anchor="middle" fill="#fffdf8" font-size="12" font-weight="700">3</text>
          <g transform="translate(298 214)" opacity=".9">
            <rect width="88" height="28" rx="14" fill="#fffdf8" stroke="#e3d9c8"/>
            <circle cx="16" cy="14" r="4" fill="#df603d"/>
            <circle cx="36" cy="14" r="4" fill="#2c8d87"/>
            <circle cx="56" cy="14" r="4" fill="#6b63ab"/>
            <text x="67" y="18" font-size="10" fill="#6b776f" font-family="system-ui,sans-serif">分段可选</text>
          </g>
        </svg>
      </div>
    </section>

    <section class="status-banner status-${mode.kind}" aria-label="当前算路状态">
      <div class="status-main">
        <span class="status-dot"></span>
        <div>
          <strong>${esc(mode.label)}</strong>
          <p>${esc(mode.live
            ? '每段路线和用时来自高德路线规划；个别分段失败会回退估算并标注。地图密钥放在 Cloudflare 代理里，不出现在网页源码中。'
            : '还没配置高德路线服务：路线按均速公式估算，地图为示意形状。Worker 和高德 Key 配好后会自动切换为真实算路。')}</p>
        </div>
      </div>
      <a class="status-link" href="#/method/time">看口径 ${icon('arrowRight', 15)}</a>
    </section>

    <div class="plan-layout">
      <section class="card plan-card" aria-label="规划条件">
        <div class="plan-head">
          <div>
            <p class="section-kicker">01 · 定下这一圈</p>
            <h2>从哪里出发，想走多久？</h2>
          </div>
          <span class="mini-note">只算纯移动时间</span>
        </div>

        <div class="form-block start-field" id="start-field">
          <div class="field-head">
            <label for="start-input">起点</label>
            <span class="field-note">任意地址、当前位置或地图选点</span>
          </div>
          <div class="start-input-wrap">
            <span class="input-icon">${icon('pin', 18)}</span>
            <input id="start-input" class="text-input" type="text" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false"
              placeholder="${esc(CITY.placeholder)}" value="${esc(draft.startText)}" aria-expanded="false" aria-controls="suggest-panel" aria-autocomplete="list">
            <button type="button" class="icon-btn input-clear" id="btn-clear-start" aria-label="清空起点"${draft.startText ? '' : ' hidden'}>${icon('x', 16)}</button>
          </div>
          <div class="locate-actions">
            <button type="button" class="locate-btn" id="btn-geo">${icon('locate', 17)}<span>用当前位置</span></button>
            <button type="button" class="locate-btn" id="btn-map-pick">${icon('map', 17)}<span>在地图上选点</span></button>
          </div>
          <div class="suggest-panel" id="suggest-panel" role="listbox" hidden></div>
          <div class="quick-row">
            <span class="quick-label">常用</span>
            <div class="quick-chips" id="quick-chips">
              ${quickStarts.map(s => `<button type="button" class="quick-chip${isQuickSelected(s) ? ' active' : ''}" data-quick-id="${esc(s.id)}">${esc(s.label)}</button>`).join('')}
            </div>
            <button type="button" class="text-link" id="btn-open-catalog">全部 ${catalog.count} 个 ${icon('chevronRight', 14)}</button>
          </div>
          <p class="field-hint ${feedbackTone}" id="start-feedback" role="status">${esc(feedbackText)}</p>
        </div>

        <div class="divider"></div>

        <div class="form-block">
          <div class="field-head">
            <span class="label-text" id="budget-label">时间预算</span>
            <span class="field-note" id="budget-hint">${esc(budgetHint(draft.budget))}</span>
          </div>
          <div class="budget-grid" role="group" aria-labelledby="budget-label">
            ${BUDGET_OPTIONS.map(b => `
              <button type="button" class="budget-opt${draft.budget === b.value ? ' active' : ''}" data-budget="${b.value}" aria-pressed="${draft.budget === b.value}">
                <span class="budget-num">${b.label}</span><span class="budget-unit">${b.unit}</span>
              </button>`).join('')}
          </div>
          <p class="field-hint">预算只算纯移动时间，不含停留；剩下的时间全归你安排。</p>
        </div>

        <div class="divider"></div>

        <div class="form-block">
          <div class="field-head">
            <span class="label-text">想逛什么</span>
            <span class="field-note" id="tag-count">可多选，也可一个不选</span>
          </div>
          <div class="chip-grid" id="tag-grid" role="group" aria-label="偏好标签">
            ${view.tagOptionsVM(draft.tags).map(t => `
              <button type="button" class="tag-chip${t.selected ? ' active' : ''}" data-tag="${esc(t.name)}" aria-pressed="${t.selected}" style="${esc(t.style)}">
                ${t.selected ? icon('check', 14) : ''}<span>${esc(t.name)}</span>
              </button>`).join('')}
          </div>
          <p class="field-hint" id="tag-hint">${esc(tagHint(draft.tags))}</p>
        </div>

        <div class="divider"></div>

        <div class="form-block">
          <div class="field-head">
            <span class="label-text" id="pref-label">交通偏好</span>
            <span class="field-note">控制生成候选的侧重</span>
          </div>
          <div class="pref-list" role="radiogroup" aria-labelledby="pref-label">
            ${PREF_OPTIONS.map(p => `
              <button type="button" class="pref-opt${draft.pref === p.value ? ' active' : ''}" data-pref="${p.value}" role="radio" aria-checked="${draft.pref === p.value}">
                <span class="radio-dot"></span>
                <span class="pref-copy"><strong>${esc(p.label)}</strong><small>${esc(p.hint)}</small></span>
              </button>`).join('')}
          </div>
        </div>

        <div class="submit-wrap">
          <button type="button" class="btn btn-primary btn-submit" id="btn-submit">
            <span>生成环线方案</span>${icon('arrowRight', 18)}
          </button>
          <p class="submit-hint">生成 5 条首批方案，不满意可以继续加载；每条都会写明用时、距离和评分口径。</p>
        </div>
      </section>

      <aside class="side-stack">
        <section class="card side-card">
          <p class="section-kicker">这一版包含</p>
          <ul class="feature-list">
            <li><span class="feature-no">01</span><div><strong>任意起点环线</strong><p>当前位置、任意地址或地图选点，绕一圈再回来；起终点单程先不做。</p></div></li>
            <li><span class="feature-no">02</span><div><strong>5 档预算 · ${TAGS.length} 类偏好</strong><p>30–120 分钟；${esc(TAGS.join('、'))}。</p></div></li>
            <li><span class="feature-no">03</span><div><strong>分段交通与超预算补救</strong><p>每段都能改步行 / 骑行 / 公交；改慢了标红，并告诉你改哪段能省回来。</p></div></li>
            <li><span class="feature-no">04</span><div><strong>一键带途经点去高德</strong><p>起点、落脚点、闭环点带经纬度一次复制；高德网页版或 App 都能粘。</p></div></li>
          </ul>
        </section>

        <section class="card side-card method-card">
          <p class="section-kicker">先看明白再出发</p>
          <a class="method-link" href="#/method/score">
            <div><strong>推荐分怎么算</strong><small>5 个维度的公开权重与公式</small></div>${icon('arrowRight', 17)}
          </a>
          <a class="method-link" href="#/method/time">
            <div><strong>时间怎么算</strong><small>演示公式、高德用时与停留口径</small></div>${icon('arrowRight', 17)}
          </a>
          <p class="side-fineprint">${esc(DATA_META.edition)} · 更新于 ${esc(DATA_META.updatedAt)}。热度和精选指数是编辑维护的样本分，不是实时数据。</p>
        </section>
      </aside>
    </div>

    <footer class="page-foot">
      <span>漫游志 CityTrip · ${esc(DATA_META.edition)}</span>
      <span>位置只在你主动选择时获取并直接用于路线计算，不会上传到我们的服务器；算路请求会经 Cloudflare 代理发送给高德。</span>
    </footer>
  </main>`;

  const el = {
    startField: root.querySelector('#start-field'),
    input: root.querySelector('#start-input'),
    clear: root.querySelector('#btn-clear-start'),
    panel: root.querySelector('#suggest-panel'),
    quickChips: root.querySelector('#quick-chips'),
    feedback: root.querySelector('#start-feedback'),
    budgetHint: root.querySelector('#budget-hint'),
    tagCount: root.querySelector('#tag-count'),
    tagHint: root.querySelector('#tag-hint'),
    submit: root.querySelector('#btn-submit'),
    btnGeo: root.querySelector('#btn-geo')
  };

  function isQuickSelected(s) {
    return draft.start && Math.abs(Number(draft.start.lng) - s.lng) < 1e-5 && Math.abs(Number(draft.start.lat) - s.lat) < 1e-5;
  }

  function budgetHint(value) {
    const b = BUDGET_OPTIONS.find(o => o.value === Number(value));
    return b ? `${b.label} ${b.unit} · ${b.hint}` : '';
  }

  function tagHint(tags) {
    if (!tags.length) return '一个都没选：推荐分里「偏好匹配」记 75 分，不偏向任何主题。';
    return `已选 ${tags.length} 个；路线里命中越多、覆盖越全，「偏好匹配」分越高。`;
  }

  function setFeedback(text, tone = '') {
    feedbackText = text;
    feedbackTone = tone;
    if (!el.feedback) return;
    el.feedback.textContent = text;
    el.feedback.className = 'field-hint' + (tone ? ' ' + tone : '');
  }

  function resetFeedback() {
    setFeedback(defaultFeedback, '');
  }

  function syncDraftToStore() {
    store.saveDraft({
      start: draft.start,
      startText: draft.startText,
      budget: draft.budget,
      tags: draft.tags,
      pref: draft.pref
    });
  }

  function updateQuickActive() {
    el.quickChips.querySelectorAll('.quick-chip').forEach(btn => {
      const s = quickStarts.find(x => x.id === btn.dataset.quickId);
      btn.classList.toggle('active', !!s && isQuickSelected(s));
    });
  }

  /** 应用一个已经确定坐标的起点 */
  function applyStart(place, opts = {}) {
    if (!place || !isFinite(Number(place.lng)) || !isFinite(Number(place.lat))) return false;
    if (!inServiceArea(place)) {
      setFeedback(`「${place.name}」不在${CITY.serviceAreaName}当前路线库范围内，换个地点试试。`, 'warn');
      return false;
    }
    const start = {
      id: String(place.id || place.refId || 'custom'),
      name: String(place.name || '').trim(),
      lng: Number(place.lng),
      lat: Number(place.lat)
    };
    draft.start = start;
    draft.startText = opts.displayText !== undefined ? String(opts.displayText) : start.name;
    syncDraftToStore();
    el.input.value = draft.startText;
    el.clear.hidden = !draft.startText;
    updateQuickActive();
    el.feedback.textContent = '';
    el.feedback.className = 'field-hint';
    feedbackTone = '';
    if (opts.feedback) setFeedback(opts.feedback, opts.tone || '');
    return true;
  }

  /** 从输入框里的自由文本解析起点：先本地，再高德联想 */
  async function resolveInputText(text) {
    const local = engine.resolveStart(text);
    if (local && !local.fallback) return local.start;
    if (amap.hasAmapService()) {
      const tips = await amap.searchTips(text);
      if (tips.length) {
        setFeedback(`已按高德联想匹配到「${tips[0].name}」，如果不准可以在下方重新选。`, '');
        return { id: 'tip-' + Date.now(), name: tips[0].name, lng: tips[0].lng, lat: tips[0].lat };
      }
    }
    return null;
  }

  function quickSuggestionItems() {
    return quickStarts.map(s => ({
      name: s.name, display: s.label, sub: '常用起点', lng: s.lng, lat: s.lat, kind: 'start', id: s.id
    }));
  }

  function renderSuggestPanel() {
    if (suggestMode === 'hidden') {
      el.panel.hidden = true;
      el.panel.innerHTML = '';
      el.input.setAttribute('aria-expanded', 'false');
      return;
    }
    el.panel.hidden = false;
    el.input.setAttribute('aria-expanded', 'true');
    let head = '';
    if (suggestMode === 'default') head = '常用出发点';
    else if (searching) head = '<span class="mini-spinner" aria-hidden="true"></span> 正在联想…';
    else head = '匹配到的地点';

    let listHtml = '';
    if (suggestions.length) {
      listHtml = suggestions.map((s, i) => `
        <button type="button" class="suggest-item${i === activeIdx ? ' active' : ''}" role="option" aria-selected="${i === activeIdx}" data-suggest-index="${i}">
          <span class="suggest-icon">${icon(s.kind === 'tip' ? 'map' : s.kind === 'anchor' ? 'pin' : 'locate', 16)}</span>
          <span class="suggest-copy">
            <strong>${esc(s.display || s.name)}</strong>
            <small>${esc(s.sub || '')}</small>
          </span>
          ${s.kind === 'tip' ? '<span class="suggest-tag">高德联想</span>' : ''}
        </button>`).join('');
    } else if (!searching) {
      if (suggestMode === 'search' && searchError) {
        listHtml = `<div class="suggest-empty">${esc(searchError)}</div>`;
      } else if (suggestMode === 'search') {
        const hint = amap.hasAmapService()
          ? '没找到匹配地点，换个关键词，或直接点「在地图上选点」。'
          : CITY.searchEmptyHint;
        listHtml = `<div class="suggest-empty">${esc(hint)}</div>`;
      }
    }

    el.panel.innerHTML = `
      <div class="suggest-head"><span>${head}</span>${suggestMode === 'search' && !searching ? `<span class="suggest-count">${suggestions.length} 个结果</span>` : ''}</div>
      <div class="suggest-list">${listHtml}</div>
      <div class="suggest-foot">
        <button type="button" class="text-link" data-suggest-catalog>浏览全部 ${catalog.count} 个快捷地点 ${icon('chevronRight', 14)}</button>
      </div>`;
  }

  function openDefaultSuggest() {
    searchSeq += 1;
    clearTimeout(searchTimer);
    suggestions = quickSuggestionItems();
    suggestMode = 'default';
    activeIdx = -1;
    searching = false;
    searchError = '';
    renderSuggestPanel();
  }

  function closeSuggest() {
    suggestMode = 'hidden';
    activeIdx = -1;
    renderSuggestPanel();
  }

  function runSearch(q) {
    const seq = ++searchSeq;
    clearTimeout(searchTimer);
    activeIdx = -1;
    const query = q.trim();
    if (!query) {
      openDefaultSuggest();
      return;
    }
    const seen = new Set();
    const localItems = engine.searchLocalPlaces(query, 5).map(p => ({
      name: p.name, display: p.name, sub: p.kind === 'start' ? '常用起点' : '精选地点 · ' + p.full,
      lng: p.lng, lat: p.lat, kind: p.kind === 'start' ? 'start' : 'anchor', id: p.refId
    }));
    const add = item => {
      const k = item.display + '|' + Number(item.lng).toFixed(4) + '|' + Number(item.lat).toFixed(4);
      if (seen.has(k)) return;
      seen.add(k);
      suggestions.push(item);
    };
    suggestions = [];
    localItems.forEach(add);
    suggestMode = 'search';
    searchError = '';
    searching = amap.hasAmapService();
    renderSuggestPanel();
    if (!searching) return;

    searchTimer = setTimeout(async () => {
      try {
        const tips = await amap.searchTips(query);
        if (destroyed || seq !== searchSeq) return;
        tips.forEach(t => add({
          name: t.name, display: t.name, sub: t.sub || '高德联想地点',
          lng: t.lng, lat: t.lat, kind: 'tip', id: t.id
        }));
        searching = false;
        searchError = '';
        renderSuggestPanel();
      } catch (err) {
        if (destroyed || seq !== searchSeq) return;
        searching = false;
        searchError = err && err.message === 'AMAP_COOLDOWN'
          ? '高德地址联想暂时不可用，先用本地精选地点，或直接点「在地图上选点」。'
          : '地址联想暂时没有响应，可以换个关键词重试，或直接点「在地图上选点」。';
        renderSuggestPanel();
      }
    }, 280);
  }

  function selectSuggestion(idx) {
    const item = suggestions[idx];
    if (!item) return;
    const display = item.display || item.name;
    const ok = applyStart({
      id: item.id || 'suggest-' + Date.now(), name: item.name, lng: item.lng, lat: item.lat
    }, { displayText: display });
    if (!ok) return;
    closeSuggest();
    el.input.blur();
    if (item.kind === 'tip') toast(`起点已设为「${item.name}」`);
  }

  function updateControlsUI() {
    root.querySelectorAll('[data-budget]').forEach(btn => {
      const on = Number(btn.dataset.budget) === draft.budget;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (el.budgetHint) el.budgetHint.textContent = budgetHint(draft.budget);

    const tagVms = view.tagOptionsVM(draft.tags);
    root.querySelectorAll('[data-tag]').forEach(btn => {
      const vm = tagVms.find(t => t.name === btn.dataset.tag);
      if (!vm) return;
      btn.classList.toggle('active', vm.selected);
      btn.setAttribute('aria-pressed', String(vm.selected));
      btn.innerHTML = `${vm.selected ? icon('check', 14) : ''}<span>${esc(vm.name)}</span>`;
      if (vm.selected) {
        btn.style.background = vm.color;
        btn.style.borderColor = vm.color;
        btn.style.color = '#fffdf8';
      } else {
        btn.style.background = '';
        btn.style.borderColor = '';
        btn.style.color = '';
      }
    });
    el.tagCount.textContent = draft.tags.length ? `已选 ${draft.tags.length} 个` : '可多选，也可一个不选';
    el.tagHint.textContent = tagHint(draft.tags);

    root.querySelectorAll('[data-pref]').forEach(btn => {
      const on = btn.dataset.pref === draft.pref;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-checked', String(on));
    });
  }

  /* ---------- 全部出发点弹层 ---------- */
  function catalogFiltered(q) {
    const kw = q.trim();
    if (!kw) return catalog.all;
    return catalog.all.filter(item => {
      const hay = `${item.name} ${item.label} ${item.meta} ${(item.keys || []).join(' ')}`;
      return hay.includes(kw);
    });
  }

  function catalogListHtml(q) {
    const items = catalogFiltered(q);
    if (!items.length) {
      return `<div class="sheet-empty"><strong>没找到「${esc(q.trim())}」</strong><p>可以试试更短的关键词，或用首页的地址搜索 / 地图选点。</p></div>`;
    }
    return items.map(item => {
      const selected = draft.start && Math.abs(Number(draft.start.lng) - item.lng) < 1e-5 && Math.abs(Number(draft.start.lat) - item.lat) < 1e-5;
      return `<button type="button" class="catalog-item${selected ? ' active' : ''}" data-catalog-key="${esc(item.key)}">
        <span class="catalog-mark">${esc(item.source === 'start' ? '起' : (item.label || item.name).slice(0, 1))}</span>
        <span class="catalog-copy"><strong>${esc(item.name)}</strong><small>${esc(item.meta)}</small></span>
        ${selected ? `<span class="catalog-check">${icon('check', 16)}</span>` : icon('chevronRight', 16)}
      </button>`;
    }).join('');
  }

  function openCatalog() {
    sheetQuery = '';
    const modal = openModal(`
      <div class="modal-box sheet-box" role="dialog" aria-modal="true" aria-labelledby="catalog-title">
        <div class="sheet-head">
          <div>
            <p class="section-kicker">快捷地点</p>
            <h2 id="catalog-title">全部出发点 <span>${catalog.count} 个</span></h2>
          </div>
          <button type="button" class="icon-btn modal-close" data-close-modal aria-label="关闭">${icon('x', 20)}</button>
        </div>
        <div class="sheet-search-wrap">
          ${icon('search', 17)}
          <input type="text" id="catalog-search" class="sheet-search" placeholder="搜地点名或标签，比如 沙坡尾、公园" autocomplete="off">
        </div>
        <div class="sheet-list" id="catalog-list">${catalogListHtml('')}</div>
        <p class="sheet-footnote">常用起点和精选落脚点都能当起点；没列到的地址可以用首页的地址搜索或地图选点。</p>
      </div>`, { onClose: () => {} });
    if (!modal) return;
    closeSuggest();
    bindModalCloseButtons();
    const searchInput = document.querySelector('#catalog-search');
    const list = document.querySelector('#catalog-list');
    searchInput.addEventListener('input', () => {
      sheetQuery = searchInput.value;
      list.innerHTML = catalogListHtml(sheetQuery);
    });
    list.addEventListener('click', e => {
      const btn = e.target.closest('[data-catalog-key]');
      if (!btn) return;
      const item = catalog.all.find(x => x.key === btn.dataset.catalogKey);
      if (!item) return;
      const ok = applyStart({ id: item.refId, name: item.name, lng: item.lng, lat: item.lat });
      if (ok) {
        closeModal();
        toast(`起点已设为「${item.name}」`);
        el.input.blur();
      }
    });
    setTimeout(() => { if (searchInput) searchInput.focus(); }, 80);
  }

  /* ---------- 地图选点 ---------- */
  function openPicker() {
    if (!amap.hasAmapMap()) {
      if (amap.hasAmapService()) {
        setFeedback('高德地图底图还没配置好，地图选点暂不可用；可以先用地址搜索或从快捷地点里选。', 'warn');
      } else {
        setFeedback('演示模式没有地图底图：先搜索或从快捷地点里选。配置好高德 Key 后就能在地图上任意选点。', 'warn');
      }
      return;
    }
    closeSuggest();
    let pickerCtrl = null;
    let pickSeq = 0;
    let picked = null;
    let mapFailed = false;

    openModal(`
      <div class="modal-box picker-box" role="dialog" aria-modal="true" aria-labelledby="picker-title">
        <div class="modal-head">
          <div>
            <p class="section-kicker">任意起点</p>
            <h2 id="picker-title">在地图上选起点</h2>
          </div>
          <button type="button" class="icon-btn modal-close" data-close-modal aria-label="关闭">${icon('x', 20)}</button>
        </div>
        <div class="picker-map-wrap">
          <div id="picker-map" class="picker-map"></div>
          <div id="picker-loading" class="map-loading"><span class="spinner"></span>正在加载高德地图…</div>
        </div>
        <p class="picker-tip">${esc(icon('info', 15))} 点击${esc(CITY.serviceAreaName)}范围内任意位置设为起点；可以拖动地图后再点。</p>
        <div class="picker-selection" id="picker-selection">
          <span class="picker-selection-empty">还没有选点。点击地图任意位置。</span>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
          <button type="button" class="btn btn-primary" id="picker-confirm" disabled>设为起点</button>
        </div>
      </div>`, {
      onClose: () => {
        if (pickerCtrl) {
          try { pickerCtrl.destroy(); } catch (e) { /* ignore */ }
          pickerCtrl = null;
        }
      }
    });
    bindModalCloseButtons();
    const container = document.querySelector('#picker-map');
    const loading = document.querySelector('#picker-loading');
    const selection = document.querySelector('#picker-selection');
    const confirm = document.querySelector('#picker-confirm');

    function showPickerMessage(title, text, tone = 'warn') {
      selection.innerHTML = `<div class="picker-msg ${tone}"><strong>${esc(title)}</strong><p>${esc(text)}</p></div>`;
    }

    mapLayer.createPickerMap(container, draft.start).then(ctrl => {
      if (destroyed || !document.body.contains(container)) {
        try { ctrl.destroy(); } catch (e) { /* ignore */ }
        return;
      }
      pickerCtrl = ctrl;
      if (loading) loading.remove();
      ctrl.map.on('click', async e => {
        if (!e || !e.lnglat) return;
        const lng = Number(e.lnglat.getLng());
        const lat = Number(e.lnglat.getLat());
        const mySeq = ++pickSeq;
        picked = null;
        confirm.disabled = true;
        if (!inServiceArea({ lng, lat })) {
          showPickerMessage('超出当前路线库范围', `${CITY.serviceAreaName}内才能生成环线；这个点在海边或岛外，请换${CITY.serviceAreaName}内的位置。`);
          return;
        }
        showPickerMessage('正在识别位置…', `坐标 ${lng.toFixed(5)}, ${lat.toFixed(5)}`, 'muted');
        try {
          const rg = await amap.reverseGeocode(lng, lat);
          if (destroyed || mySeq !== pickSeq || !document.body.contains(container)) return;
          picked = { name: rg.name || '地图选点', lng, lat };
          const addr = rg.address && rg.address !== rg.name ? `<p>${esc(rg.address)}</p>` : '';
          selection.innerHTML = `<div class="picker-picked"><span class="picked-pin">${icon('pin', 18)}</span><div><strong>${esc(picked.name)}</strong>${addr}<small>${lng.toFixed(5)}, ${lat.toFixed(5)}</small></div></div>`;
          confirm.disabled = false;
        } catch (err) {
          if (destroyed || mySeq !== pickSeq || !document.body.contains(container)) return;
          // 逆地理失败不挡选点：用坐标命名，仍允许设为起点
          picked = { name: `地图选点 ${lng.toFixed(4)}, ${lat.toFixed(4)}`, lng, lat };
          selection.innerHTML = `<div class="picker-picked"><span class="picked-pin">${icon('pin', 18)}</span><div><strong>${esc(picked.name)}</strong><p>位置名称暂时没识别出来，已用坐标命名；可以照常设为起点。</p><small>${lng.toFixed(5)}, ${lat.toFixed(5)}</small></div></div>`;
          confirm.disabled = false;
        }
      });
    }).catch(err => {
      mapFailed = true;
      if (!document.body.contains(container)) return;
      if (loading) loading.remove();
      container.innerHTML = `<div class="picker-map-failed"><strong>高德底图没有加载出来</strong><p>可以关闭这个窗口，改用地址搜索或快捷地点。</p><small>${esc(err && err.message ? err.message : '地图加载失败')}</small></div>`;
      showPickerMessage('地图选点不可用', '底图加载失败，请关闭窗口后改用地址搜索或快捷地点。');
    });

    confirm.addEventListener('click', () => {
      if (!picked || !inServiceArea(picked)) return;
      const ok = applyStart({
        id: 'map-' + picked.lng.toFixed(5) + '-' + picked.lat.toFixed(5),
        name: picked.name, lng: picked.lng, lat: picked.lat
      }, { displayText: picked.name });
      if (ok) {
        closeModal();
        toast('起点已更新');
      }
    });
  }

  /* ---------- 当前位置 ---------- */
  function handleGeo() {
    if (geoLoading) return;
    if (!navigator.geolocation) {
      setFeedback('当前浏览器不支持定位，换个现代浏览器或直接搜索 / 地图选点。', 'warn');
      return;
    }
    geoLoading = true;
    const originalHtml = el.btnGeo.innerHTML;
    el.btnGeo.disabled = true;
    el.btnGeo.classList.add('loading');
    el.btnGeo.innerHTML = `<span class="mini-spinner"></span><span>正在定位…</span>`;
    setFeedback('正在向浏览器申请位置权限…', '');

    const finish = () => {
      geoLoading = false;
      el.btnGeo.disabled = false;
      el.btnGeo.classList.remove('loading');
      el.btnGeo.innerHTML = originalHtml;
    };

    navigator.geolocation.getCurrentPosition(async pos => {
      if (destroyed) { finish(); return; }
      const lng = Number(pos.coords.longitude);
      const lat = Number(pos.coords.latitude);
      if (!inServiceArea({ lng, lat })) {
        finish();
        setFeedback(`当前位置（${lng.toFixed(4)}, ${lat.toFixed(4)}）不在${CITY.serviceAreaName}路线库范围内。当前只覆盖岛内，可以先选一个岛内起点。`, 'warn');
        return;
      }
      let name = '我的当前位置';
      let note = '';
      if (amap.hasAmapService()) {
        try {
          const rg = await amap.reverseGeocode(lng, lat);
          if (rg && rg.name) name = rg.name;
        } catch (e) {
          note = '（高德没返回地点名，先用坐标定位）';
        }
      }
      if (destroyed) { finish(); return; }
      finish();
      const ok = applyStart({ id: 'current', name, lng, lat }, {
        displayText: name,
        feedback: `已用当前位置作为起点${note}。如果不准，可以重新选或换一个地点。`
      });
      if (ok) toast(note ? '已用当前位置作为起点' : `起点已设为「${name}」`);
    }, err => {
      if (destroyed) { finish(); return; }
      finish();
      const msg = err && err.code === 1
        ? '没有拿到定位权限：可以在浏览器地址栏允许位置权限，或直接搜索 / 地图选点。'
        : err && err.code === 2
          ? '定位失败：当前位置暂时不可用，试试搜索或地图选点。'
          : '定位超时：可以重试，或直接搜索 / 地图选点。';
      setFeedback(msg, 'warn');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  /* ---------- 提交 ---------- */
  async function handleSubmit() {
    if (submitting) return;
    const text = el.input.value.trim();
    if (!text) {
      setFeedback('先告诉我你从哪里出发，或点「用当前位置」。', 'warn');
      el.input.focus();
      return;
    }
    let start = null;
    if (draft.start && (text === draft.startText || text === draft.start.name)) {
      start = draft.start;
    } else {
      submitting = true;
      el.submit.disabled = true;
      el.submit.innerHTML = `<span class="mini-spinner"></span><span>正在匹配起点…</span>`;
      try {
        start = await resolveInputText(text);
      } catch (err) {
        start = null;
        setFeedback(err && err.message === 'AMAP_COOLDOWN'
          ? '高德地址联想暂时不可用：先换成常用起点，或稍后再试。'
          : '起点匹配暂时没有响应，请重试或先选一个快捷地点。', 'warn');
      }
      submitting = false;
      el.submit.disabled = false;
      el.submit.innerHTML = `<span>生成环线方案</span>${icon('arrowRight', 18)}`;
    }
    if (!start) {
      if (!amap.hasAmapService()) {
        setFeedback(CITY.searchEmptyHint, 'warn');
      } else if (!feedbackText.includes('暂时')) {
        setFeedback(`没找到「${text}」这个起点：可以换个更具体的说法，或点「在地图上选点」。`, 'warn');
      }
      openDefaultSuggest();
      el.input.focus();
      return;
    }
    if (!inServiceArea(start)) {
      setFeedback(`「${start.name}」不在${CITY.serviceAreaName}当前路线库范围内，换个起点试试。`, 'warn');
      return;
    }
    draft.start = { id: String(start.id || 'custom'), name: start.name, lng: Number(start.lng), lat: Number(start.lat) };
    draft.startText = text;
    syncDraftToStore();
    store.setPending({
      start: draft.start,
      startText: draft.startText,
      budget: draft.budget,
      tags: draft.tags.slice(),
      pref: draft.pref
    });
    window.location.hash = '#/results';
  }

  /* ---------- 事件绑定 ---------- */
  function bind() {
    el.input.addEventListener('focus', () => {
      if (suggestMode === 'hidden') {
        const q = el.input.value.trim();
        if (q && q !== draft.startText) runSearch(q);
        else openDefaultSuggest();
      }
    });
    el.input.addEventListener('input', () => {
      const q = el.input.value;
      el.clear.hidden = !q;
      runSearch(q);
    });
    el.input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') {
        if (suggestMode === 'hidden') openDefaultSuggest();
        if (suggestions.length) {
          e.preventDefault();
          activeIdx = (activeIdx + 1) % suggestions.length;
          renderSuggestPanel();
          const activeEl = el.panel.querySelector('.suggest-item.active');
          if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        if (suggestions.length) {
          e.preventDefault();
          activeIdx = activeIdx <= 0 ? suggestions.length - 1 : activeIdx - 1;
          renderSuggestPanel();
          const activeEl = el.panel.querySelector('.suggest-item.active');
          if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        if (suggestMode !== 'hidden' && suggestions.length) {
          e.preventDefault();
          selectSuggestion(activeIdx >= 0 ? activeIdx : 0);
        } else {
          e.preventDefault();
          handleSubmit();
        }
      } else if (e.key === 'Escape') {
        closeSuggest();
      } else if (e.key === 'Tab') {
        setTimeout(closeSuggest, 0);
      }
    });
    el.input.addEventListener('blur', () => {
      // 延迟判断，避免点到建议项时面板先消失
      setTimeout(() => {
        if (!el.startField.contains(document.activeElement)) closeSuggest();
      }, 120);
    });
    el.clear.addEventListener('click', () => {
      el.input.value = '';
      el.clear.hidden = true;
      draft.startText = '';
      draft.start = null;
      syncDraftToStore();
      resetFeedback();
      updateQuickActive();
      el.input.focus();
      openDefaultSuggest();
    });
    el.panel.addEventListener('mousedown', e => e.preventDefault());
    el.panel.addEventListener('click', e => {
      const item = e.target.closest('[data-suggest-index]');
      if (item) {
        selectSuggestion(Number(item.dataset.suggestIndex));
        return;
      }
      if (e.target.closest('[data-suggest-catalog]')) {
        closeSuggest();
        openCatalog();
      }
    });
    el.quickChips.addEventListener('click', e => {
      const btn = e.target.closest('[data-quick-id]');
      if (!btn) return;
      const s = START_SUGGESTIONS.find(x => x.id === btn.dataset.quickId);
      if (!s) return;
      const ok = applyStart({ id: s.id, name: s.name, lng: s.lng, lat: s.lat }, { displayText: s.label });
      if (ok) {
        closeSuggest();
        el.input.blur();
        toast(`起点已设为「${s.label}」`);
      }
    });
    root.querySelector('#btn-open-catalog').addEventListener('click', openCatalog);
    root.querySelector('#btn-map-pick').addEventListener('click', openPicker);
    el.btnGeo.addEventListener('click', handleGeo);

    root.querySelector('.budget-grid').addEventListener('click', e => {
      const btn = e.target.closest('[data-budget]');
      if (!btn) return;
      draft.budget = Number(btn.dataset.budget);
      syncDraftToStore();
      updateControlsUI();
    });
    root.querySelector('#tag-grid').addEventListener('click', e => {
      const btn = e.target.closest('[data-tag]');
      if (!btn) return;
      const name = btn.dataset.tag;
      if (draft.tags.includes(name)) draft.tags = draft.tags.filter(t => t !== name);
      else draft.tags = draft.tags.concat(name);
      syncDraftToStore();
      updateControlsUI();
    });
    root.querySelector('.pref-list').addEventListener('click', e => {
      const btn = e.target.closest('[data-pref]');
      if (!btn) return;
      draft.pref = btn.dataset.pref;
      syncDraftToStore();
      updateControlsUI();
    });
    el.submit.addEventListener('click', handleSubmit);

    document.addEventListener('click', onDocClick);
  }

  function onDocClick(e) {
    if (!el.startField) return;
    if (!el.startField.contains(e.target) && suggestMode !== 'hidden') closeSuggest();
  }

  bind();
  updateControlsUI();

  return function cleanup() {
    destroyed = true;
    clearTimeout(searchTimer);
    searchSeq += 1;
    document.removeEventListener('click', onDocClick);
    closeModal();
  };
}
