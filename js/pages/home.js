/** 首页：起点、预算、偏好、交通偏好 + 起点选择弹层/地图选点 */
import {
  CITY, START_SUGGESTIONS, TAGS, inServiceArea, startName, startLabel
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
import { L, isEn, plural } from '../i18n.js';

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

  const defaultFeedback = L(
    `当前路线库覆盖${CITY.regionLabel}；出发后会优先拉取你周边的真实地点，起终点单程模式暂未开放，先只做回到起点的环线。`,
    `The route library currently covers ${CITY.regionLabel}. After you start, nearby real places are fetched first. One-way trips are not open yet — for now every route loops back to your start.`
  );
  let feedbackText = defaultFeedback;
  let feedbackTone = '';

  const heroTitleHtml = L('不去赶路，<br><em>去城里绕一圈。</em>', 'Don\'t rush the trip.<br><em>Loop around the city.</em>');
  const submitText = L('生成环线方案', 'Generate loop routes');
  const submitHintText = L(
    '生成 5 条首批方案，不满意可以继续加载；每条都会写明用时、距离和评分口径。',
    'Generates 5 routes to start; load more if none click. Each route shows its time, distance and how it was scored.'
  );

  root.innerHTML = `
  <main class="page home-page">
    <section class="hero">
      <div class="hero-copy">
        <p class="hero-kicker"><span class="kicker-line"></span>${esc(CITY.eyebrow || CITY.name + ' · CITYTRIP')}</p>
        <h1>${heroTitleHtml}</h1>
        <p class="hero-lead">${L(
          '选一个起点，定好想走多久，再挑几个想逛的关键词。CityTrip 会优先拉取你周边的真实地点，再串成一条能回到原点的环线，告诉你纯走路要多久、哪些地方值得停，还能把全部途经点一次带去高德。',
          'Pick a start, set how long you want to be out, and choose a few things you feel like seeing. CityTrip first pulls real places near you, then strings them into a loop that returns to where you started. It tells you how long the pure travel takes, which stops are worth lingering at, and can hand every waypoint to AMap in one go.'
        )}</p>
        <div class="hero-meta">
          <span><strong>${CITY.anchorCount}</strong> ${L('个内置保底候选点', 'built-in fallback stops')}</span>
          <span><strong>${CITY.startOptionCount}</strong> ${L('个快捷出发点', 'quick starting points')}</span>
          <span><strong>${BUDGET_OPTIONS.length}</strong> ${L('档时间预算', 'time budgets')}</span>
          <span><strong>${TAGS.length}</strong> ${L('类偏好标签', 'preference tags')}</span>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <svg viewBox="0 0 420 300" class="hero-route-svg">
          <path d="M58 210 C38 128 125 54 218 78 C304 100 368 54 356 134 C344 212 250 254 166 232 C118 220 85 245 58 210Z" fill="none" stroke="#d8cebb" stroke-width="2.5" stroke-dasharray="2 10" stroke-linecap="round"/>
          <path d="M58 210 C95 160 160 142 214 164 C268 186 316 148 338 116" fill="none" stroke="#df603d" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="58" cy="210" r="15" fill="#2b3a35" stroke="#fffdf8" stroke-width="3"/>
          <text x="58" y="215" text-anchor="middle" fill="#fffdf8" font-size="12" font-weight="700">${L('起', 'S')}</text>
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
            <text x="67" y="18" font-size="10" fill="#6b776f" font-family="system-ui,sans-serif">${L('分段可选', 'Modes')}</text>
          </g>
        </svg>
      </div>
    </section>

    <section class="status-banner status-${mode.kind}" aria-label="${L('当前算路状态', 'Current routing status')}">
      <div class="status-main">
        <span class="status-dot"></span>
        <div>
          <strong>${esc(mode.label)}</strong>
          <p>${esc(mode.live
            ? L('候选点优先取你周边的真实地点，每段路线和用时来自高德路线规划；个别分段失败会回退估算并标注。', 'Stops are taken from real places near you first, and each leg\'s path and time come from AMap route planning. Any leg that fails falls back to an estimate and is marked.')
            : L('还没连上高德服务：候选点先用覆盖厦门全市的内置保底点，路线按均速公式估算，地图为示意形状。', 'AMap is not connected yet: stops come from built-in fallback points across Xiamen, routes use the average-speed formula, and the map is illustrative.'))}</p>
        </div>
      </div>
      <a class="status-link" href="#/method/time">${L('看口径', 'How it works')} ${icon('arrowRight', 15)}</a>
    </section>

    <div class="plan-layout">
      <section class="card plan-card" aria-label="${L('规划条件', 'Trip settings')}">
        <div class="plan-head">
          <div>
            <p class="section-kicker">${L('01 · 定下这一圈', '01 · Set up your loop')}</p>
            <h2>${L('从哪里出发，想走多久？', 'Where from, and how long?')}</h2>
          </div>
          <span class="mini-note">${L('只算纯移动时间', 'Pure travel time only')}</span>
        </div>

        <div class="form-block start-field" id="start-field">
          <div class="field-head">
            <label for="start-input">${L('起点', 'Start')}</label>
            <span class="field-note">${L('任意地址、当前位置或地图选点', 'Any address, current location or map pin')}</span>
          </div>
          <div class="start-input-wrap">
            <span class="input-icon">${icon('pin', 18)}</span>
            <input id="start-input" class="text-input" type="text" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false"
              placeholder="${esc(CITY.placeholder)}" value="${esc(draft.startText)}" aria-expanded="false" aria-controls="suggest-panel" aria-autocomplete="list">
            <button type="button" class="icon-btn input-clear" id="btn-clear-start" aria-label="${L('清空起点', 'Clear start')}"${draft.startText ? '' : ' hidden'}>${icon('x', 16)}</button>
          </div>
          <div class="locate-actions">
            <button type="button" class="locate-btn" id="btn-geo">${icon('locate', 17)}<span>${L('用当前位置', 'Use my location')}</span></button>
            <button type="button" class="locate-btn" id="btn-map-pick">${icon('map', 17)}<span>${L('在地图上选点', 'Pick on map')}</span></button>
          </div>
          <div class="suggest-panel" id="suggest-panel" role="listbox" hidden></div>
          <div class="quick-row">
            <span class="quick-label">${L('常用', 'Quick')}</span>
            <div class="quick-chips" id="quick-chips">
              ${quickStarts.map(s => `<button type="button" class="quick-chip${isQuickSelected(s) ? ' active' : ''}" data-quick-id="${esc(s.id)}">${esc(s.label)}</button>`).join('')}
            </div>
            <button type="button" class="text-link" id="btn-open-catalog">${L(`全部 ${catalog.count} 个`, `All ${catalog.count}`)} ${icon('chevronRight', 14)}</button>
          </div>
          <p class="field-hint ${feedbackTone}" id="start-feedback" role="status">${esc(feedbackText)}</p>
        </div>

        <div class="divider"></div>

        <div class="form-block">
          <div class="field-head">
            <span class="label-text" id="budget-label">${L('时间预算', 'Time budget')}</span>
            <span class="field-note" id="budget-hint">${esc(budgetHint(draft.budget))}</span>
          </div>
          <div class="budget-grid" role="group" aria-labelledby="budget-label">
            ${BUDGET_OPTIONS.map(b => `
              <button type="button" class="budget-opt${draft.budget === b.value ? ' active' : ''}" data-budget="${b.value}" aria-pressed="${draft.budget === b.value}">
                <span class="budget-num">${b.label}</span><span class="budget-unit">${b.unit}</span>
              </button>`).join('')}
          </div>
          <p class="field-hint">${L('预算只算纯移动时间，不含停留；剩下的时间全归你安排。', 'The budget covers pure travel time only, not stops — the rest of the time is yours to spend.')}</p>
        </div>

        <div class="divider"></div>

        <div class="form-block">
          <div class="field-head">
            <span class="label-text">${L('想逛什么', 'What do you feel like seeing?')}</span>
            <span class="field-note" id="tag-count">${L('可多选，也可一个不选', 'Pick any number, or none')}</span>
          </div>
          <div class="chip-grid" id="tag-grid" role="group" aria-label="${L('偏好标签', 'Preference tags')}">
            ${view.tagOptionsVM(draft.tags).map(t => `
              <button type="button" class="tag-chip${t.selected ? ' active' : ''}" data-tag="${esc(t.name)}" aria-pressed="${t.selected}" style="${esc(t.style)}">
                ${t.selected ? icon('check', 14) : ''}<span>${esc(t.label)}</span>
              </button>`).join('')}
          </div>
          <p class="field-hint" id="tag-hint">${esc(tagHint(draft.tags))}</p>
        </div>

        <div class="divider"></div>

        <div class="form-block">
          <div class="field-head">
            <span class="label-text" id="pref-label">${L('交通偏好', 'Transport preference')}</span>
            <span class="field-note">${L('控制生成候选的侧重', 'Shapes the mix of route candidates')}</span>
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
            <span>${submitText}</span>${icon('arrowRight', 18)}
          </button>
          <p class="submit-hint">${esc(submitHintText)}</p>
        </div>
      </section>

      <aside class="side-stack">
        <section class="card side-card">
          <p class="section-kicker">${L('这一版包含', 'What\'s in this build')}</p>
          <ul class="feature-list">
            <li><span class="feature-no">01</span><div><strong>${L('任意起点环线', 'Loop from any start')}</strong><p>${L('当前位置、任意地址或地图选点，绕一圈再回来；起终点单程先不做。', 'Start from your location, any address or a map pin and loop back. One-way trips are not included yet.')}</p></div></li>
            <li><span class="feature-no">02</span><div><strong>${L(`5 档预算 · ${TAGS.length} 类偏好`, `5 budgets · ${TAGS.length} preferences`)}</strong><p>${L(`30–120 分钟；${TAGS.join('、')}。`, `30–120 minutes; ${view.tagOptionsVM([]).map(t => t.label).join(', ')}.`)}</p></div></li>
            <li><span class="feature-no">03</span><div><strong>${L('分段交通与超预算补救', 'Per-leg transport & fixes')}</strong><p>${L('每段都能改步行 / 骑行 / 公交；改慢了标红，并告诉你改哪段能省回来。', 'Change any leg to walking, cycling or transit. Go slower and it turns red, then tells you which leg to change to win the time back.')}</p></div></li>
            <li><span class="feature-no">04</span><div><strong>${L('一键带途经点去高德', 'One-tap AMap handoff')}</strong><p>${L('起点、候选点、闭环点带经纬度一次复制；高德网页版或 App 都能粘。', 'Start, stops and the closing point copied in one go with coordinates — paste into AMap web or app.')}</p></div></li>
          </ul>
        </section>

        <section class="card side-card method-card">
          <p class="section-kicker">${L('先看明白再出发', 'Know the rules first')}</p>
          <a class="method-link" href="#/method/score">
            <div><strong>${L('推荐分怎么算', 'How routes are scored')}</strong><small>${L('5 个维度的公开权重与公式', 'Weights and formulas for all 5 dimensions')}</small></div>${icon('arrowRight', 17)}
          </a>
          <a class="method-link" href="#/method/time">
            <div><strong>${L('时间怎么算', 'How time is estimated')}</strong><small>${L('演示公式、高德用时与停留口径', 'Demo formula, AMap times and dwell time')}</small></div>${icon('arrowRight', 17)}
          </a>
          <p class="side-fineprint">${L(
            `${DATA_META.edition} · 更新于 ${DATA_META.updatedAt}。内置点的热度和精选指数是编辑维护的样本分，高德周边点使用高德评分；都不是实时数据。`,
            `${DATA_META.edition} · Updated ${DATA_META.updatedAt}. Popularity and the Picks Index for built-in stops are editorially maintained sample scores; nearby AMap POIs use AMap ratings. Neither is live data.`
          )}</p>
        </section>
      </aside>
    </div>

    <footer class="page-foot">
      <span>${isEn() ? `CityTrip · ${esc(DATA_META.edition)}` : `漫游志 CityTrip · ${esc(DATA_META.edition)}`}</span>
      <span>${L('位置只在你主动选择时获取并直接用于路线计算，不会上传到我们的服务器；周边搜索与算路请求会经 Cloudflare 代理发送给高德。', 'Your location is only requested when you choose to use it and is used directly for route planning — it is not uploaded to our servers. Nearby search and routing requests are sent to AMap through a Cloudflare proxy.')}</span>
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
    if (!tags.length) {
      return L('一个都没选：推荐分里「偏好匹配」记 75 分，不偏向任何主题。', 'None selected: the preference-match score is fixed at 75 so no theme is favoured.');
    }
    return L(
      `已选 ${tags.length} 个；路线里命中越多、覆盖越全，「偏好匹配」分越高。`,
      `${plural(tags.length, 'tag', 'tags')} selected. More matches and fuller coverage across the route raise the preference-match score.`
    );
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

  /** 应用一个已经确定坐标的起点（保留中英文名称，切换语言时仍能正确显示） */
  function applyStart(place, opts = {}) {
    if (!place || !isFinite(Number(place.lng)) || !isFinite(Number(place.lat))) return false;
    if (!inServiceArea(place)) {
      const shown = startName(place);
      setFeedback(L(
        `「${shown}」不在${CITY.serviceAreaName}当前路线库范围内，换个地点试试。`,
        `“${shown}” is outside the current route library (${CITY.serviceAreaName}). Try another place.`
      ), 'warn');
      return false;
    }
    const start = {
      id: String(place.id || place.refId || 'custom'),
      name: String(place.name || '').trim(),
      nameEn: String(place.nameEn || place.name || '').trim(),
      lng: Number(place.lng),
      lat: Number(place.lat)
    };
    if (place.label) start.label = String(place.label).trim();
    if (place.labelEn) start.labelEn = String(place.labelEn).trim();
    draft.start = start;
    draft.startText = opts.displayText !== undefined ? String(opts.displayText) : startName(start);
    syncDraftToStore();
    el.input.value = draft.startText;
    el.clear.hidden = !draft.startText;
    updateQuickActive();
    resetFeedback();
    if (opts.feedback) setFeedback(opts.feedback, opts.tone || '');
    return true;
  }

  /** 从输入框里的自由文本解析起点：先本地（中英文都认），再高德联想 */
  async function resolveInputText(text) {
    const local = engine.resolveStart(text);
    if (local && !local.fallback) return local.start;
    if (amap.hasAmapService()) {
      const tips = await amap.searchTips(text);
      if (tips.length) {
        setFeedback(L(
          `已按高德联想匹配到「${tips[0].name}」，如果不准可以在下方重新选。`,
          `Matched “${tips[0].name}” via AMap suggestions — pick another below if it is not the right spot.`
        ), '');
        return { id: 'tip-' + Date.now(), name: tips[0].name, nameEn: tips[0].name, lng: tips[0].lng, lat: tips[0].lat };
      }
    }
    return null;
  }

  function quickSuggestionItems() {
    return quickStarts.map(s => ({
      name: s.nameZh, nameEn: s.nameEn, label: s.labelZh, labelEn: s.labelEn,
      display: s.label, sub: L('常用起点', 'Quick start'), lng: s.lng, lat: s.lat, kind: 'start', id: s.id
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
    if (suggestMode === 'default') head = L('常用出发点', 'Quick starting points');
    else if (searching) head = `<span class="mini-spinner" aria-hidden="true"></span> ${L('正在联想…', 'Searching…')}`;
    else head = L('匹配到的地点', 'Matching places');

    let listHtml = '';
    if (suggestions.length) {
      listHtml = suggestions.map((s, i) => `
        <button type="button" class="suggest-item${i === activeIdx ? ' active' : ''}" role="option" aria-selected="${i === activeIdx}" data-suggest-index="${i}">
          <span class="suggest-icon">${icon(s.kind === 'tip' ? 'map' : s.kind === 'anchor' ? 'pin' : 'locate', 16)}</span>
          <span class="suggest-copy">
            <strong>${esc(s.display || s.name)}</strong>
            <small>${esc(s.sub || '')}</small>
          </span>
          ${s.kind === 'tip' ? `<span class="suggest-tag">${L('高德联想', 'AMap')}</span>` : ''}
        </button>`).join('');
    } else if (!searching) {
      if (suggestMode === 'search' && searchError) {
        listHtml = `<div class="suggest-empty">${esc(searchError)}</div>`;
      } else if (suggestMode === 'search') {
        const hint = amap.hasAmapService()
          ? L('没找到匹配地点，换个关键词，或直接点「在地图上选点」。', 'No matching place found. Try another keyword or tap "Pick on map".')
          : CITY.searchEmptyHint;
        listHtml = `<div class="suggest-empty">${esc(hint)}</div>`;
      }
    }

    el.panel.innerHTML = `
      <div class="suggest-head"><span>${head}</span>${suggestMode === 'search' && !searching ? `<span class="suggest-count">${plural(suggestions.length, 'result', 'results')}</span>` : ''}</div>
      <div class="suggest-list">${listHtml}</div>
      <div class="suggest-foot">
        <button type="button" class="text-link" data-suggest-catalog>${L(`浏览全部 ${catalog.count} 个快捷地点`, `Browse all ${catalog.count} quick places`)} ${icon('chevronRight', 14)}</button>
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
      name: p.name,
      nameEn: p.nameEn,
      label: p.name,
      labelEn: p.nameEn,
      display: L(p.name, p.nameEn || p.name),
      sub: p.kind === 'start'
        ? L('常用起点', 'Quick start')
        : L('内置候选点 · ' + p.full, 'Built-in stop · ' + (p.fullEn || p.full)),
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
          name: t.name, nameEn: t.name, display: t.name,
          sub: t.sub ? (isEn() ? `${t.sub}` : t.sub) : L('高德联想地点', 'AMap suggested place'),
          lng: t.lng, lat: t.lat, kind: 'tip', id: t.id
        }));
        searching = false;
        searchError = '';
        renderSuggestPanel();
      } catch (err) {
        if (destroyed || seq !== searchSeq) return;
        searching = false;
        searchError = err && err.message === 'AMAP_COOLDOWN'
          ? L('高德地址联想暂时不可用，先用本地候选点，或直接点「在地图上选点」。', 'AMap address suggestions are unavailable right now — use the local suggestions or tap "Pick on map".')
          : L('地址联想暂时没有响应，可以换个关键词重试，或直接点「在地图上选点」。', 'Address suggestions did not respond. Try another keyword or tap "Pick on map".');
        renderSuggestPanel();
      }
    }, 280);
  }

  function selectSuggestion(idx) {
    const item = suggestions[idx];
    if (!item) return;
    const display = item.display || item.name;
    const ok = applyStart({
      id: item.id || 'suggest-' + Date.now(), name: item.name, nameEn: item.nameEn,
      label: item.label, labelEn: item.labelEn, lng: item.lng, lat: item.lat
    }, { displayText: display });
    if (!ok) return;
    closeSuggest();
    el.input.blur();
    if (item.kind === 'tip') toast(L(`起点已设为「${item.name}」`, `Start set to “${item.name}”`));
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
      btn.innerHTML = `${vm.selected ? icon('check', 14) : ''}<span>${esc(vm.label)}</span>`;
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
    el.tagCount.textContent = draft.tags.length
      ? L(`已选 ${draft.tags.length} 个`, `${plural(draft.tags.length, 'tag', 'tags')} selected`)
      : L('可多选，也可一个不选', 'Pick any number, or none');
    el.tagHint.textContent = tagHint(draft.tags);

    root.querySelectorAll('[data-pref]').forEach(btn => {
      const on = btn.dataset.pref === draft.pref;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-checked', String(on));
    });
  }

  /* ---------- 全部出发点弹层 ---------- */
  function catalogFiltered(q) {
    const kw = q.trim().toLowerCase();
    if (!kw) return catalog.all;
    return catalog.all.filter(item => {
      const hay = `${item.name} ${item.label} ${item.meta} ${(item.keys || []).join(' ')}`.toLowerCase();
      return hay.includes(kw);
    });
  }

  function catalogListHtml(q) {
    const items = catalogFiltered(q);
    if (!items.length) {
      return `<div class="sheet-empty"><strong>${L(`没找到「${esc(q.trim())}」`, `No match for “${esc(q.trim())}”`)}</strong><p>${L('可以试试更短的关键词，或用首页的地址搜索 / 地图选点。', 'Try a shorter keyword, or use the address search / map picker on the home page.')}</p></div>`;
    }
    return items.map(item => {
      const selected = draft.start && Math.abs(Number(draft.start.lng) - item.lng) < 1e-5 && Math.abs(Number(draft.start.lat) - item.lat) < 1e-5;
      return `<button type="button" class="catalog-item${selected ? ' active' : ''}" data-catalog-key="${esc(item.key)}">
        <span class="catalog-mark">${esc(item.source === 'start' ? L('起', 'S') : (item.label || item.name).slice(0, 1))}</span>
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
            <p class="section-kicker">${L('快捷地点', 'Quick places')}</p>
            <h2 id="catalog-title">${L('全部出发点', 'All starting points')} <span>${L(`${catalog.count} 个`, `${catalog.count}`)}</span></h2>
          </div>
          <button type="button" class="icon-btn modal-close" data-close-modal aria-label="${L('关闭', 'Close')}">${icon('x', 20)}</button>
        </div>
        <div class="sheet-search-wrap">
          ${icon('search', 17)}
          <input type="text" id="catalog-search" class="sheet-search" placeholder="${L('搜地点名或标签，比如 沙坡尾、公园', 'Search a place or tag, e.g. Shapowei, Park')}" autocomplete="off">
        </div>
        <div class="sheet-list" id="catalog-list">${catalogListHtml('')}</div>
        <p class="sheet-footnote">${L('常用起点和内置保底候选点都能当起点；没列到的地址可以用首页的地址搜索或地图选点，出发后会优先拉取你周边的真实地点。', 'Quick starts and built-in fallback stops can all be used as a start. For anything else, use the address search or map picker on the home page — nearby real places are fetched first after you start.')}</p>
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
      const ok = applyStart({
        id: item.refId, name: item.nameZh, nameEn: item.nameEn,
        label: item.labelZh, labelEn: item.labelEn, lng: item.lng, lat: item.lat
      });
      if (ok) {
        closeModal();
        toast(L(`起点已设为「${item.name}」`, `Start set to “${item.name}”`));
        el.input.blur();
      }
    });
    setTimeout(() => { if (searchInput) searchInput.focus(); }, 80);
  }

  /* ---------- 地图选点 ---------- */
  function openPicker() {
    if (!amap.hasAmapMap()) {
      if (amap.hasAmapService()) {
        setFeedback(L('高德地图底图还没配置好，地图选点暂不可用；可以先用地址搜索或从快捷地点里选。', 'The AMap map layer is not configured yet, so the map picker is unavailable. Use address search or a quick place for now.'), 'warn');
      } else {
        setFeedback(L('演示模式没有地图底图：先搜索或从快捷地点里选。配置好高德 Key 后就能在地图上任意选点。', 'Demo mode has no map layer: search or pick a quick place for now. Once the AMap key is configured you can pick any point on the map.'), 'warn');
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
            <p class="section-kicker">${L('任意起点', 'Any start')}</p>
            <h2 id="picker-title">${L('在地图上选起点', 'Pick a start on the map')}</h2>
          </div>
          <button type="button" class="icon-btn modal-close" data-close-modal aria-label="${L('关闭', 'Close')}">${icon('x', 20)}</button>
        </div>
        <div class="picker-map-wrap">
          <div id="picker-map" class="picker-map"></div>
          <div id="picker-loading" class="map-loading"><span class="spinner"></span>${L('正在加载高德地图…', 'Loading AMap…')}</div>
        </div>
        <p class="picker-tip">${esc(icon('info', 15))} ${L(`点击${CITY.serviceAreaName}范围内任意位置设为起点；可以拖动地图后再点。`, `Tap anywhere within ${CITY.serviceAreaName} to set the start; drag the map first if you like.`)}</p>
        <div class="picker-selection" id="picker-selection">
          <span class="picker-selection-empty">${L('还没有选点。点击地图任意位置。', 'Nothing picked yet. Tap anywhere on the map.')}</span>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-close-modal>${L('取消', 'Cancel')}</button>
          <button type="button" class="btn btn-primary" id="picker-confirm" disabled>${L('设为起点', 'Use as start')}</button>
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
          showPickerMessage(
            L('超出当前路线库范围', 'Outside the current route library'),
            L(`${CITY.serviceAreaName}内才能生成环线；这个点不在${CITY.name}范围内，请换一个市内的位置。`, `Loops can only be generated within ${CITY.serviceAreaName}. This point is outside ${CITY.name} — pick a spot within the city.`)
          );
          return;
        }
        showPickerMessage(L('正在识别位置…', 'Looking up this spot…'), `坐标 ${lng.toFixed(5)}, ${lat.toFixed(5)}`, 'muted');
        try {
          const rg = await amap.reverseGeocode(lng, lat);
          if (destroyed || mySeq !== pickSeq || !document.body.contains(container)) return;
          picked = { name: rg.name || L('地图选点', 'Map pin'), nameEn: rg.name || L('地图选点', 'Map pin'), lng, lat };
          const addr = rg.address && rg.address !== rg.name ? `<p>${esc(rg.address)}</p>` : '';
          selection.innerHTML = `<div class="picker-picked"><span class="picked-pin">${icon('pin', 18)}</span><div><strong>${esc(picked.name)}</strong>${addr}<small>${lng.toFixed(5)}, ${lat.toFixed(5)}</small></div></div>`;
          confirm.disabled = false;
        } catch (err) {
          if (destroyed || mySeq !== pickSeq || !document.body.contains(container)) return;
          // 逆地理失败不挡选点：用坐标命名，仍允许设为起点
          const fallbackName = L(`地图选点 ${lng.toFixed(4)}, ${lat.toFixed(4)}`, `Map pin ${lng.toFixed(4)}, ${lat.toFixed(4)}`);
          picked = { name: fallbackName, nameEn: fallbackName, lng, lat };
          selection.innerHTML = `<div class="picker-picked"><span class="picked-pin">${icon('pin', 18)}</span><div><strong>${esc(picked.name)}</strong><p>${L('位置名称暂时没识别出来，已用坐标命名；可以照常设为起点。', 'We could not identify a name for this spot, so it is named by its coordinates. You can still use it as the start.')}</p><small>${lng.toFixed(5)}, ${lat.toFixed(5)}</small></div></div>`;
          confirm.disabled = false;
        }
      });
    }).catch(err => {
      mapFailed = true;
      if (!document.body.contains(container)) return;
      if (loading) loading.remove();
      container.innerHTML = `<div class="picker-map-failed"><strong>${L('高德底图没有加载出来', 'The AMap map layer did not load')}</strong><p>${L('可以关闭这个窗口，改用地址搜索或快捷地点。', 'Close this window and use address search or a quick place instead.')}</p><small>${esc(err && err.message ? err.message : L('地图加载失败', 'Map failed to load'))}</small></div>`;
      showPickerMessage(L('地图选点不可用', 'Map picker unavailable'), L('底图加载失败，请关闭窗口后改用地址搜索或快捷地点。', 'The map layer failed to load. Close this window and use address search or a quick place.'));
    });

    confirm.addEventListener('click', () => {
      if (!picked || !inServiceArea(picked)) return;
      const ok = applyStart({
        id: 'map-' + picked.lng.toFixed(5) + '-' + picked.lat.toFixed(5),
        name: picked.name, nameEn: picked.nameEn || picked.name, lng: picked.lng, lat: picked.lat
      }, { displayText: startName(picked) });
      if (ok) {
        closeModal();
        toast(L('起点已更新', 'Start updated'));
      }
    });
  }

  /* ---------- 当前位置 ---------- */
  function handleGeo() {
    if (geoLoading) return;
    if (!navigator.geolocation) {
      setFeedback(L('当前浏览器不支持定位，换个现代浏览器或直接搜索 / 地图选点。', 'This browser does not support location. Try a modern browser, or use search / the map picker.'), 'warn');
      return;
    }
    geoLoading = true;
    const originalHtml = el.btnGeo.innerHTML;
    el.btnGeo.disabled = true;
    el.btnGeo.classList.add('loading');
    el.btnGeo.innerHTML = `<span class="mini-spinner"></span><span>${L('正在定位…', 'Locating…')}</span>`;
    setFeedback(L('正在向浏览器申请位置权限…', 'Asking the browser for location permission…'), '');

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
        setFeedback(L(
          `当前位置（${lng.toFixed(4)}, ${lat.toFixed(4)}）不在${CITY.serviceAreaName}范围内。请换一个${CITY.name}市内的起点。`,
          `Your current location (${lng.toFixed(4)}, ${lat.toFixed(4)}) is outside ${CITY.serviceAreaName}. Please choose a start within ${CITY.name}.`
        ), 'warn');
        return;
      }
      let nameZh = '我的当前位置';
      let nameEn = 'My current location';
      let note = '';
      if (amap.hasAmapService()) {
        try {
          const rg = await amap.reverseGeocode(lng, lat);
          if (rg && rg.name) { nameZh = rg.name; nameEn = rg.name; }
        } catch (e) {
          note = L('（高德没返回地点名，先用坐标定位）', '(AMap did not return a place name, so the coordinates are used)');
        }
      }
      if (destroyed) { finish(); return; }
      finish();
      const display = isEn() ? nameEn : nameZh;
      const ok = applyStart({ id: 'current', name: nameZh, nameEn, lng, lat }, {
        displayText: display,
        feedback: L(
          `已用当前位置作为起点${note}。如果不准，可以重新选或换一个地点。`,
          `Using your current location as the start${note ? ' ' + note : ''}. If it is not quite right, pick again or choose another place.`
        )
      });
      if (ok) toast(note
        ? L('已用当前位置作为起点', 'Using your current location as the start')
        : L(`起点已设为「${display}」`, `Start set to “${display}”`));
    }, err => {
      if (destroyed) { finish(); return; }
      finish();
      const msg = err && err.code === 1
        ? L('没有拿到定位权限：可以在浏览器地址栏允许位置权限，或直接搜索 / 地图选点。', 'Location permission was not granted: allow it in the browser address bar, or simply use search / the map picker.')
        : err && err.code === 2
          ? L('定位失败：当前位置暂时不可用，试试搜索或地图选点。', 'Location failed: your current location is unavailable. Try search or the map picker.')
          : L('定位超时：可以重试，或直接搜索 / 地图选点。', 'Location timed out: try again, or use search / the map picker.');
      setFeedback(msg, 'warn');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  /* ---------- 提交 ---------- */
  async function handleSubmit() {
    if (submitting) return;
    const text = el.input.value.trim();
    if (!text) {
      setFeedback(L('先告诉我你从哪里出发，或点「用当前位置」。', 'Tell me where you are starting from, or tap "Use my location".'), 'warn');
      el.input.focus();
      return;
    }
    let start = null;
    if (draft.start && (text === draft.startText || text === draft.start.name || text === draft.start.nameEn)) {
      start = draft.start;
    } else {
      submitting = true;
      el.submit.disabled = true;
      el.submit.innerHTML = `<span class="mini-spinner"></span><span>${L('正在匹配起点…', 'Matching start…')}</span>`;
      try {
        start = await resolveInputText(text);
      } catch (err) {
        start = null;
        setFeedback(err && err.message === 'AMAP_COOLDOWN'
          ? L('高德地址联想暂时不可用：先换成常用起点，或稍后再试。', 'AMap address suggestions are temporarily unavailable: pick a quick start or try again later.')
          : L('起点匹配暂时没有响应，请重试或先选一个快捷地点。', 'Start matching did not respond. Try again or pick a quick place first.'), 'warn');
      }
      submitting = false;
      el.submit.disabled = false;
      el.submit.innerHTML = `<span>${submitText}</span>${icon('arrowRight', 18)}`;
    }
    if (!start) {
      if (!amap.hasAmapService()) {
        setFeedback(CITY.searchEmptyHint, 'warn');
      } else if (!feedbackText.includes(L('暂时', 'temporarily'))) {
        setFeedback(L(`没找到「${text}」这个起点：可以换个更具体的说法，或点「在地图上选点」。`, `No start found for “${text}”: try a more specific name, or tap "Pick on map".`), 'warn');
      }
      openDefaultSuggest();
      el.input.focus();
      return;
    }
    if (!inServiceArea(start)) {
      setFeedback(L(
        `「${startName(start)}」不在${CITY.serviceAreaName}当前路线库范围内，换个起点试试。`,
        `“${startName(start)}” is outside the current route library (${CITY.serviceAreaName}). Try another start.`
      ), 'warn');
      return;
    }
    const nextStart = {
      id: String(start.id || 'custom'),
      name: start.name,
      nameEn: start.nameEn || start.name,
      lng: Number(start.lng),
      lat: Number(start.lat)
    };
    if (start.label) nextStart.label = start.label;
    if (start.labelEn) nextStart.labelEn = start.labelEn;
    draft.start = nextStart;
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
      const ok = applyStart(s, { displayText: startLabel(s) });
      if (ok) {
        closeSuggest();
        el.input.blur();
        toast(L(`起点已设为「${startLabel(s)}」`, `Start set to “${startLabel(s)}”`));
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